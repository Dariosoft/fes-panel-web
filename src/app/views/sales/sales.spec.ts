import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SALE_EVENT } from '../../core/constants/sale-event';
import { SalesMetric } from '../../core/models/sales-metric';
import { SellerFeedEvent } from '../../core/models/seller-feed-event';
import {
  FeedConnection,
  SellerFeedStore,
} from '../../core/services/notifications/seller-feed-store';
import { OrderTimelineStore } from '../../core/services/sales/order-timeline-store';
import { SalesStore } from '../../core/services/sales/sales-store';
import { Session } from '../../core/services/session/session';
import { SalesView } from './sales';

describe('SalesView', () => {
  let fixture: ComponentFixture<SalesView>;
  let authenticated: boolean;

  const salesStore = {
    metrics: signal<SalesMetric[]>([]),
    loading: signal(false),
    error: signal<string | null>(null),
    lastUpdated: signal<string | null>(null),
    totals: signal({ orders: 0, paidOrders: 0, atRisk: 0, conversion: 0 }),
    load: vi.fn(),
    retry: vi.fn(),
  };

  const feed = {
    events: signal<readonly SellerFeedEvent[]>([]),
    connection: signal<FeedConnection>('idle'),
    unread: signal(0),
    markRead: vi.fn(),
    reconnect: vi.fn(),
    toast: signal<SellerFeedEvent | null>(null),
  };

  const timeline = {
    orderId: signal<string | null>(null),
    entries: signal([]),
    loading: signal(false),
    error: signal<string | null>(null),
    load: vi.fn(),
    reload: vi.fn(),
    close: vi.fn(),
  };

  const session = {
    authenticated: (): boolean => authenticated,
    enterWithGoogle: vi.fn(),
  };

  const metric = (overrides: Partial<SalesMetric> = {}): SalesMetric => ({
    tenantId: 'tenant-1',
    currency: 'ARS',
    ordersCount: 4,
    totalAmount: 6000,
    paidOrdersCount: 3,
    paidTotalAmount: 4500,
    updatedAt: '2026-12-01T12:00:00.000Z',
    ...overrides,
  });

  const feedEvent = (overrides: Partial<SellerFeedEvent> = {}): SellerFeedEvent => ({
    eventId: 'event-1',
    orderId: 'order-1',
    tenantId: 'tenant-1',
    eventType: SALE_EVENT.placed,
    occurredAt: '2026-12-01T12:00:00.000Z',
    total: 1500,
    currency: 'ARS',
    ...overrides,
  });

  const findButton = (label: string): HTMLButtonElement => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const found = buttons.find((button) => button.textContent?.includes(label));
    if (!found) {
      throw new Error(`No se encontró el botón ${label}`);
    }
    return found;
  };

  beforeEach(() => {
    authenticated = false;

    salesStore.metrics.set([]);
    salesStore.loading.set(false);
    salesStore.error.set(null);
    salesStore.lastUpdated.set(null);
    salesStore.totals.set({ orders: 0, paidOrders: 0, atRisk: 0, conversion: 0 });
    salesStore.load.mockClear();
    salesStore.retry.mockClear();

    feed.events.set([]);
    feed.connection.set('idle');
    feed.unread.set(0);
    feed.markRead.mockClear();
    feed.reconnect.mockClear();

    timeline.orderId.set(null);
    timeline.entries.set([]);
    timeline.loading.set(false);
    timeline.error.set(null);
    timeline.load.mockClear();
    timeline.reload.mockClear();
    timeline.close.mockClear();

    session.enterWithGoogle.mockClear();

    TestBed.configureTestingModule({
      providers: [
        { provide: Session, useValue: session },
        { provide: SalesStore, useValue: salesStore },
        { provide: SellerFeedStore, useValue: feed },
        { provide: OrderTimelineStore, useValue: timeline },
      ],
    });
  });

  const createView = async (): Promise<void> => {
    fixture = TestBed.createComponent(SalesView);
    await fixture.whenStable();
  };

  it('invites anonymous visitors to sign in without loading metrics', async () => {
    await createView();

    expect(fixture.nativeElement.textContent).toContain('Iniciá sesión para ver tus ventas');
    expect(salesStore.load).not.toHaveBeenCalled();

    findButton('Entrar con Google').click();

    expect(session.enterWithGoogle).toHaveBeenCalled();
  });

  it('loads metrics for an authenticated seller', async () => {
    authenticated = true;

    await createView();

    expect(salesStore.load).toHaveBeenCalledTimes(1);
  });

  it('renders the KPIs, revenue per currency and last update time', async () => {
    authenticated = true;
    salesStore.loading.set(false);
    salesStore.lastUpdated.set('2026-12-01T12:00:00.000Z');
    salesStore.totals.set({ orders: 4, paidOrders: 3, atRisk: 1, conversion: 75 });
    salesStore.metrics.set([metric()]);
    feed.connection.set('live');

    await createView();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Pedidos');
    expect(text).toContain('75%');
    expect(text).toContain('En riesgo');
    expect(text).toContain('Cobrado en ARS');
    expect(text).toContain('ARS');
    expect(text).toContain('Métricas actualizadas');
    expect(text).toContain('Feed En vivo');
  });

  it('handles metrics without orders and without updates', async () => {
    authenticated = true;
    salesStore.metrics.set([metric({ ordersCount: 0, paidOrdersCount: 0 })]);

    await createView();

    expect(fixture.nativeElement.textContent).toContain('0%');
  });

  it('shows the empty metrics state', async () => {
    authenticated = true;

    await createView();

    expect(fixture.nativeElement.textContent).toContain('Todavía no hay ventas registradas');
  });

  it('shows a load error and retries', async () => {
    authenticated = true;
    salesStore.error.set('No pudimos cargar las métricas de ventas.');

    await createView();

    expect(fixture.nativeElement.textContent).toContain('No pudimos cargar las métricas');

    findButton('Reintentar').click();

    expect(salesStore.retry).toHaveBeenCalled();
  });

  it('shows the loading state for metrics', async () => {
    authenticated = true;
    salesStore.loading.set(true);

    await createView();

    expect(fixture.nativeElement.textContent).toContain('Cargando…');
  });

  it('shows the empty feed state', async () => {
    authenticated = true;

    await createView();

    expect(fixture.nativeElement.textContent).toContain('Todavía no hay actividad');
  });

  it('renders feed events and opens the timeline of the selected order', async () => {
    authenticated = true;
    feed.unread.set(3);
    feed.events.set([
      feedEvent({ eventId: 'e1', eventType: SALE_EVENT.placed, orderId: 'order-1' }),
      feedEvent({
        eventId: 'e2',
        eventType: SALE_EVENT.paid,
        orderId: 'order-2',
        total: 2000,
      }),
      feedEvent({
        eventId: 'e3',
        eventType: SALE_EVENT.cancelled,
        orderId: 'order-3',
        total: null,
      }),
      feedEvent({ eventId: 'e4', eventType: 'order.unknown', orderId: 'order-4' }),
    ]);

    await createView();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Pedido creado');
    expect(text).toContain('Pago aprobado');
    expect(text).toContain('Pedido cancelado');
    expect(text).toContain('order.unknown');
    expect(text).toContain('Marcar leídos (3)');

    const eventButtons = Array.from(
      fixture.nativeElement.querySelectorAll('ul[aria-live="polite"] button'),
    ) as HTMLButtonElement[];
    eventButtons[0].click();

    expect(feed.markRead).toHaveBeenCalled();
    expect(timeline.load).toHaveBeenCalledWith('order-1');
  });

  it('filters the feed by event type and marks all as read', async () => {
    authenticated = true;
    feed.unread.set(1);
    feed.events.set([
      feedEvent({ eventId: 'e1', eventType: SALE_EVENT.placed }),
      feedEvent({ eventId: 'e2', eventType: SALE_EVENT.paid }),
    ]);

    await createView();

    findButton('Pagados').click();
    await fixture.whenStable();

    const listItems = fixture.nativeElement.querySelectorAll('ul[aria-live="polite"] li');
    expect(listItems).toHaveLength(1);

    findButton('Marcar leídos').click();

    expect(feed.markRead).toHaveBeenCalled();
  });

  it('shows a message when the selected filter has no events', async () => {
    authenticated = true;
    feed.events.set([feedEvent({ eventType: SALE_EVENT.placed })]);

    await createView();

    findButton('Cancelados').click();
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('No hay eventos de este tipo');
  });

  it('reflects reconnecting and unavailable feed states', async () => {
    authenticated = true;
    feed.connection.set('reconnecting');

    await createView();
    expect(fixture.nativeElement.textContent).toContain('Reconectando…');

    feed.connection.set('unavailable');
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Sin conexión en vivo');
  });

  it('refreshes the metrics through the header action', async () => {
    authenticated = true;

    await createView();

    findButton('Actualizar').click();

    expect(salesStore.retry).toHaveBeenCalled();
  });

  it('reconnects the feed when it is not live', async () => {
    authenticated = true;
    feed.connection.set('reconnecting');

    await createView();

    findButton('Actualizar').click();

    expect(salesStore.retry).toHaveBeenCalled();
    expect(feed.reconnect).toHaveBeenCalled();
  });
});
