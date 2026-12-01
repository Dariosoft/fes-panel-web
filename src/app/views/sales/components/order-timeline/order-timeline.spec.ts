import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SALE_EVENT } from '../../../../core/constants/sale-event';
import { OrderTimelineEntry } from '../../../../core/models/order-timeline-entry';
import { OrderTimelineStore } from '../../../../core/services/sales/order-timeline-store';
import { OrderTimeline } from './order-timeline';

describe('OrderTimeline', () => {
  let fixture: ComponentFixture<OrderTimeline>;

  const store = {
    orderId: signal<string | null>(null),
    entries: signal<readonly OrderTimelineEntry[]>([]),
    loading: signal(false),
    error: signal<string | null>(null),
    reload: vi.fn(),
    close: vi.fn(),
  };

  const entry = (overrides: Partial<OrderTimelineEntry> = {}): OrderTimelineEntry => ({
    eventId: 'event-1',
    orderId: 'order-1',
    tenantId: 'tenant-1',
    eventType: SALE_EVENT.placed,
    occurredAt: '2026-12-01T12:00:00.000Z',
    total: 1500,
    currency: 'ARS',
    createdAt: '2026-12-01T12:00:01.000Z',
    ...overrides,
  });

  beforeEach(() => {
    store.orderId.set(null);
    store.entries.set([]);
    store.loading.set(false);
    store.error.set(null);
    store.reload.mockClear();
    store.close.mockClear();

    TestBed.configureTestingModule({
      providers: [{ provide: OrderTimelineStore, useValue: store }],
    });
    fixture = TestBed.createComponent(OrderTimeline);
  });

  const render = async (): Promise<void> => {
    await fixture.whenStable();
  };

  it('renders nothing without a selected order', async () => {
    await render();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows a loading state for the selected order', async () => {
    store.orderId.set('order-1');
    store.loading.set(true);

    await render();

    expect(fixture.nativeElement.textContent).toContain('Cargando historial');
  });

  it('shows an error state and retries', async () => {
    store.orderId.set('order-1');
    store.error.set('No pudimos cargar el historial del pedido.');

    await render();

    expect(fixture.nativeElement.textContent).toContain('No pudimos cargar el historial');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    buttons.find((button) => button.textContent?.includes('Reintentar'))?.click();

    expect(store.reload).toHaveBeenCalled();
  });

  it('shows an empty state when there are no events', async () => {
    store.orderId.set('order-1');

    await render();

    expect(fixture.nativeElement.textContent).toContain('Todavía no hay eventos');
  });

  it('renders every event kind with its amount and time', async () => {
    store.orderId.set('order-1');
    store.entries.set([
      entry({ eventId: 'e1', eventType: SALE_EVENT.placed }),
      entry({ eventId: 'e2', eventType: SALE_EVENT.paid, total: 2000 }),
      entry({ eventId: 'e3', eventType: SALE_EVENT.cancelled, total: null }),
      entry({ eventId: 'e4', eventType: 'order.unknown' }),
    ]);

    await render();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Pedido creado');
    expect(text).toContain('Pago aprobado');
    expect(text).toContain('Pedido cancelado');
    expect(text).toContain('order.unknown');
    expect(text).toContain('ARS');
    expect(fixture.nativeElement.querySelectorAll('ol li')).toHaveLength(4);
  });

  it('closes through the header button', async () => {
    store.orderId.set('order-1');

    await render();

    const close = fixture.nativeElement.querySelector(
      'button[aria-label="Cerrar historial"]',
    ) as HTMLButtonElement;
    close.click();

    expect(store.close).toHaveBeenCalled();
  });

  it('closes on Escape', async () => {
    store.orderId.set('order-1');

    await render();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(store.close).toHaveBeenCalled();
  });
});
