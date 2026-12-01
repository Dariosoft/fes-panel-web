import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { SalesMetric } from '../../models/sales-metric';
import { PanelAnalytics } from './panel-analytics';
import { SALES_LOAD_ERROR_MESSAGE, SalesStore } from './sales-store';

describe('SalesStore', () => {
  let store: SalesStore;
  let metrics$: ReturnType<typeof vi.fn>;

  const metric = (overrides: Partial<SalesMetric>): SalesMetric => ({
    tenantId: 'tenant-1',
    currency: 'ARS',
    ordersCount: 4,
    totalAmount: 6000,
    paidOrdersCount: 3,
    paidTotalAmount: 4500,
    updatedAt: '2026-12-01T12:00:00.000Z',
    ...overrides,
  });

  beforeEach(() => {
    metrics$ = vi.fn(() => of([metric({})]));
    TestBed.configureTestingModule({
      providers: [{ provide: PanelAnalytics, useValue: { metrics: metrics$ } }],
    });
    store = TestBed.inject(SalesStore);
  });

  it('loads metrics and derives totals and the last update time', () => {
    store.load();

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.metrics()).toHaveLength(1);
    expect(store.totals()).toEqual({
      orders: 4,
      paidOrders: 3,
      atRisk: 1,
      conversion: 75,
    });
    expect(store.lastUpdated()).toBe('2026-12-01T12:00:00.000Z');
  });

  it('combines several currencies into currency-agnostic totals', () => {
    metrics$.mockReturnValue(
      of([
        metric({ currency: 'ARS', ordersCount: 2, paidOrdersCount: 1 }),
        metric({ currency: 'USD', ordersCount: 2, paidOrdersCount: 2 }),
      ]),
    );

    store.load();

    expect(store.totals().orders).toBe(4);
    expect(store.totals().paidOrders).toBe(3);
    expect(store.totals().conversion).toBe(75);
  });

  it('reports zero conversion and last update when there is no data', () => {
    metrics$.mockReturnValue(of([]));

    store.load();

    expect(store.totals()).toEqual({ orders: 0, paidOrders: 0, atRisk: 0, conversion: 0 });
    expect(store.lastUpdated()).toBeNull();
  });

  it('ignores empty update timestamps', () => {
    metrics$.mockReturnValue(of([metric({ updatedAt: '' })]));

    store.load();

    expect(store.lastUpdated()).toBeNull();
  });

  it('sets an error message when the request fails', () => {
    metrics$.mockReturnValue(throwError(() => new Error('boom')));

    store.load();

    expect(store.loading()).toBe(false);
    expect(store.error()).toBe(SALES_LOAD_ERROR_MESSAGE);
  });

  it('does not start a second request while loading', () => {
    const subject = new Subject<SalesMetric[]>();
    metrics$.mockReturnValue(subject.asObservable());

    store.load();
    store.load();

    expect(metrics$).toHaveBeenCalledTimes(1);
    expect(store.loading()).toBe(true);

    subject.next([metric({})]);
    subject.complete();

    expect(store.loading()).toBe(false);
  });

  it('retries through load', () => {
    store.retry();

    expect(metrics$).toHaveBeenCalledTimes(1);
  });
});
