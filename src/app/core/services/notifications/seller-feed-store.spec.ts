import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { parseFeedEvent, SellerFeedStore } from './seller-feed-store';
import { EVENT_SOURCE_FACTORY } from './event-source-factory';

class FakeEventSource {
  static instances: FakeEventSource[] = [];

  readonly listeners = new Map<string, Set<(event: Event) => void>>();
  closed = false;

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (event: Event) => void): void {
    const listeners = this.listeners.get(type) ?? new Set<(event: Event) => void>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  close(): void {
    this.closed = true;
  }

  emit(type: string, event: Event): void {
    this.listeners.get(type)?.forEach((listener) => listener(event));
  }

  emitMessage(type: string, data: string, lastEventId = ''): void {
    this.emit(type, new MessageEvent(type, { data, lastEventId }));
  }
}

const feedUrl = `${environment.apiBaseUrl}/panel/notifications/feed`;

describe('SellerFeedStore', () => {
  let store: SellerFeedStore;
  let factory: ReturnType<typeof vi.fn>;
  let originalEventSource: unknown;

  const lastSource = (): FakeEventSource =>
    FakeEventSource.instances[FakeEventSource.instances.length - 1];

  const eventPayload = (overrides: Record<string, unknown> = {}): string =>
    JSON.stringify({
      eventId: 'event-1',
      orderId: 'order-1',
      tenantId: 'tenant-1',
      eventType: 'order.placed',
      occurredAt: '2026-12-01T12:00:00.000Z',
      total: 1500,
      currency: 'ARS',
      ...overrides,
    });

  beforeEach(() => {
    vi.useFakeTimers();
    FakeEventSource.instances = [];
    originalEventSource = Reflect.get(globalThis, 'EventSource');
    Reflect.set(globalThis, 'EventSource', FakeEventSource);
    factory = vi.fn((url: string) => new FakeEventSource(url) as unknown as EventSource);

    TestBed.configureTestingModule({
      providers: [{ provide: EVENT_SOURCE_FACTORY, useValue: factory }],
    });
    store = TestBed.inject(SellerFeedStore);
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalEventSource === undefined) {
      Reflect.deleteProperty(globalThis, 'EventSource');
    } else {
      Reflect.set(globalThis, 'EventSource', originalEventSource);
    }
  });

  it('connects to the panel feed and reports the live state', () => {
    store.connect();

    expect(factory).toHaveBeenCalledWith(feedUrl);
    expect(store.connection()).toBe('connecting');

    lastSource().emit('open', new Event('open'));

    expect(store.connection()).toBe('live');
  });

  it('does not create a second connection while one is active', () => {
    store.connect();
    store.connect();

    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('prepends new events, counts them as unread and shows a toast', () => {
    store.connect();
    lastSource().emitMessage('order.placed', eventPayload(), 'event-1');

    expect(store.events()).toHaveLength(1);
    expect(store.events()[0]).toMatchObject({
      eventId: 'event-1',
      orderId: 'order-1',
      eventType: 'order.placed',
      total: 1500,
      currency: 'ARS',
    });
    expect(store.unread()).toBe(1);
    expect(store.toast()?.eventId).toBe('event-1');
  });

  it('ignores duplicated events replayed after reconnecting', () => {
    store.connect();
    lastSource().emitMessage('order.placed', eventPayload(), 'event-1');
    lastSource().emitMessage('order.placed', eventPayload(), 'event-1');

    expect(store.events()).toHaveLength(1);
    expect(store.unread()).toBe(1);
  });

  it('ignores invalid, incomplete and malformed events', () => {
    store.connect();
    lastSource().emitMessage('order.placed', 'not-json');
    lastSource().emitMessage('order.placed', 'null');
    lastSource().emitMessage('order.placed', '[]');
    lastSource().emitMessage('order.placed', JSON.stringify({ orderId: 'order-1' }));
    lastSource().emitMessage(
      'order.placed',
      JSON.stringify({ orderId: 42, occurredAt: '2026-12-01T12:00:00.000Z' }),
    );

    expect(store.events()).toHaveLength(0);
    expect(store.unread()).toBe(0);
  });

  it('parses string amounts and falls back to the event name', () => {
    store.connect();
    lastSource().emitMessage(
      'order.paid',
      eventPayload({ eventId: undefined, eventType: undefined, total: '99.5', currency: null }),
      'event-2',
    );

    expect(store.events()[0]).toMatchObject({
      eventId: 'event-2',
      eventType: 'order.paid',
      total: 99.5,
      currency: null,
    });
  });

  it('treats blank and non-numeric amounts as missing', () => {
    store.connect();
    lastSource().emitMessage('order.placed', eventPayload({ total: '' }), 'event-3');
    lastSource().emitMessage('order.placed', eventPayload({ total: 'abc' }), 'event-4');

    expect(store.events()[0].total).toBeNull();
    expect(store.events()[1].total).toBeNull();
  });

  it('reports a reconnecting state when the stream fails', () => {
    store.connect();
    lastSource().emit('error', new Event('error'));

    expect(store.connection()).toBe('reconnecting');
  });

  it('closes the stream and clears seller state on disconnect', () => {
    store.connect();
    const source = lastSource();
    source.emitMessage('order.placed', eventPayload(), 'event-1');

    store.disconnect();

    expect(source.closed).toBe(true);
    expect(store.connection()).toBe('idle');
    expect(store.events()).toEqual([]);
    expect(store.unread()).toBe(0);
    expect(store.toast()).toBeNull();
  });

  it('replaces the stream on reconnect', () => {
    store.connect();
    const firstSource = lastSource();

    store.reconnect();

    expect(firstSource.closed).toBe(true);
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(store.connection()).toBe('connecting');
  });

  it('marks the feed as unavailable when the factory fails', () => {
    factory.mockImplementation(() => {
      throw new Error('unsupported');
    });

    store.connect();

    expect(store.connection()).toBe('unavailable');
  });

  it('marks the feed as unavailable without EventSource support', () => {
    Reflect.deleteProperty(globalThis, 'EventSource');

    store.connect();

    expect(store.connection()).toBe('unavailable');
    expect(factory).not.toHaveBeenCalled();
  });

  it('clears unread events and dismisses the toast', () => {
    store.connect();
    lastSource().emitMessage('order.placed', eventPayload(), 'event-1');

    store.markRead();
    store.dismissToast();

    expect(store.unread()).toBe(0);
    expect(store.toast()).toBeNull();
  });

  it('auto-dismisses the toast after the timeout', () => {
    store.connect();
    lastSource().emitMessage('order.placed', eventPayload(), 'event-1');

    vi.advanceTimersByTime(7000);

    expect(store.toast()).toBeNull();
  });

  it('closes the stream when the injector is destroyed', () => {
    store.connect();
    const source = lastSource();

    TestBed.resetTestingModule();

    expect(source.closed).toBe(true);
  });

  it('parses a message event directly', () => {
    const parsed = parseFeedEvent(
      new MessageEvent('order.placed', {
        data: eventPayload({ eventId: undefined }),
        lastEventId: 'event-9',
      }),
      'order.placed',
    );

    expect(parsed?.eventId).toBe('event-9');
    expect(parseFeedEvent(new MessageEvent('x', { data: '{' }), 'order.placed')).toBeNull();
  });
});
