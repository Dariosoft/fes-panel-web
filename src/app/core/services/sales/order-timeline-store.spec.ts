import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { OrderTimelineEntry } from '../../models/order-timeline-entry';
import { OrderTimelineStore, TIMELINE_LOAD_ERROR_MESSAGE } from './order-timeline-store';
import { PanelAnalytics } from './panel-analytics';

describe('OrderTimelineStore', () => {
  let store: OrderTimelineStore;
  let timeline: ReturnType<typeof vi.fn>;

  const entry: OrderTimelineEntry = {
    eventId: 'event-1',
    orderId: 'order-1',
    tenantId: 'tenant-1',
    eventType: 'order.placed',
    occurredAt: '2026-12-01T12:00:00.000Z',
    total: 1500,
    currency: 'ARS',
    createdAt: '2026-12-01T12:00:01.000Z',
  };

  beforeEach(() => {
    timeline = vi.fn(() => of([entry]));
    TestBed.configureTestingModule({
      providers: [{ provide: PanelAnalytics, useValue: { timeline } }],
    });
    store = TestBed.inject(OrderTimelineStore);
  });

  it('opens the timeline for an order and loads its entries', () => {
    store.load('order-1');

    expect(timeline).toHaveBeenCalledWith('order-1');
    expect(store.orderId()).toBe('order-1');
    expect(store.open()).toBe(true);
    expect(store.entries()).toEqual([entry]);
    expect(store.loading()).toBe(false);
  });

  it('shows a loading state until the request resolves', () => {
    const subject = new Subject<OrderTimelineEntry[]>();
    timeline.mockReturnValue(subject.asObservable());

    store.load('order-1');

    expect(store.loading()).toBe(true);
    subject.next([entry]);
    subject.complete();
    expect(store.loading()).toBe(false);
  });

  it('sets an error message when the timeline fails', () => {
    timeline.mockReturnValue(throwError(() => new Error('boom')));

    store.load('order-1');

    expect(store.loading()).toBe(false);
    expect(store.error()).toBe(TIMELINE_LOAD_ERROR_MESSAGE);
  });

  it('reloads the current order', () => {
    store.load('order-1');
    store.reload();

    expect(timeline).toHaveBeenCalledTimes(2);
    expect(timeline).toHaveBeenLastCalledWith('order-1');
  });

  it('does nothing when reloading without a selected order', () => {
    store.reload();

    expect(timeline).not.toHaveBeenCalled();
  });

  it('closes and clears the timeline', () => {
    store.load('order-1');
    store.close();

    expect(store.orderId()).toBeNull();
    expect(store.open()).toBe(false);
    expect(store.entries()).toEqual([]);
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
  });
});
