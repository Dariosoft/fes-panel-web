import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { SALES_DEFAULT_PAGE, SALES_PAGE_SIZE } from '../../constants/sales-pagination';
import { SalePage, SaleSummary } from '../../models/sale';
import { Session } from '../session/session';
import { PanelSales } from './panel-sales';
import { SALES_LOAD_ERROR_MESSAGE, SalesStore } from './sales-store';

describe('SalesStore', () => {
  let store: SalesStore;
  let panelSales: { list: ReturnType<typeof vi.fn> };
  let session: { openAuthentication: ReturnType<typeof vi.fn> };

  const summary = (overrides: Partial<SaleSummary> = {}): SaleSummary => ({
    orderId: 'order-1',
    number: '000123',
    createdAt: '2026-03-15T14:30:00.000Z',
    status: 'PLACED',
    totalsByCurrency: [{ currency: 'ARS', total: 1500 }],
    itemCount: 1,
    buyerName: 'Ada Lovelace',
    ...overrides,
  });

  const pageOf = (items: SaleSummary[], overrides: Partial<SalePage> = {}): SalePage => ({
    items,
    page: 1,
    size: SALES_PAGE_SIZE,
    totalItems: items.length,
    totalPages: items.length > 0 ? 1 : 0,
    ...overrides,
  });

  beforeEach(() => {
    panelSales = { list: vi.fn() };
    session = { openAuthentication: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: PanelSales, useValue: panelSales },
        { provide: Session, useValue: session },
      ],
    });
    store = TestBed.inject(SalesStore);
  });

  it('loads page 1 with size 20 and sorts by createdAt descending', () => {
    const response = new Subject<SalePage>();
    panelSales.list.mockReturnValue(response.asObservable());

    store.load();
    expect(store.loading()).toBe(true);
    expect(panelSales.list).toHaveBeenCalledWith({ page: 1, size: 20 });
    expect(store.page()).toBe(SALES_DEFAULT_PAGE);
    expect(store.size()).toBe(SALES_PAGE_SIZE);

    response.next(
      pageOf([
        summary({ orderId: 'old', createdAt: '2026-03-14T10:00:00.000Z' }),
        summary({ orderId: 'new', createdAt: '2026-03-15T10:00:00.000Z' }),
        summary({ orderId: 'mid', createdAt: '2026-03-14T12:00:00.000Z' }),
      ]),
    );
    response.complete();

    expect(store.loading()).toBe(false);
    expect(store.sales().map((sale) => sale.orderId)).toEqual(['new', 'mid', 'old']);
    expect(store.error()).toBeNull();
  });

  it('keeps the original order for equal createdAt values', () => {
    panelSales.list.mockReturnValue(
      of(
        pageOf([
          summary({ orderId: 'first', createdAt: '2026-03-15T10:00:00.000Z' }),
          summary({ orderId: 'second', createdAt: '2026-03-15T10:00:00.000Z' }),
        ]),
      ),
    );

    store.load();

    expect(store.sales().map((sale) => sale.orderId)).toEqual(['first', 'second']);
  });

  it('updates pagination metadata from the response', () => {
    panelSales.list.mockReturnValue(
      of(
        pageOf([summary()], {
          page: 2,
          size: 20,
          totalItems: 45,
          totalPages: 3,
        }),
      ),
    );

    store.load(2);

    expect(store.page()).toBe(2);
    expect(store.totalItems()).toBe(45);
    expect(store.totalPages()).toBe(3);
  });

  it('exposes an empty page without error', () => {
    panelSales.list.mockReturnValue(of(pageOf([], { totalPages: 0 })));

    store.load();

    expect(store.sales()).toEqual([]);
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
  });

  it('changes pages when a valid page is selected', () => {
    panelSales.list.mockReturnValue(of(pageOf([summary()], { page: 3, totalPages: 3 })));

    store.selectPage(3);

    expect(panelSales.list).toHaveBeenCalledWith({ page: 3, size: SALES_PAGE_SIZE });
    expect(store.page()).toBe(3);
  });

  it('ignores invalid page selections', () => {
    store.selectPage(0);
    store.selectPage(-1);
    store.selectPage(1.5);

    expect(panelSales.list).not.toHaveBeenCalled();
  });

  it('reports errors and retries the current page', () => {
    panelSales.list.mockReturnValueOnce(throwError(() => new Error('boom')));

    store.load(2);

    expect(store.error()).toBe(SALES_LOAD_ERROR_MESSAGE);
    expect(store.loading()).toBe(false);
    expect(store.sales()).toEqual([]);
    expect(store.totalPages()).toBe(0);

    panelSales.list.mockReturnValueOnce(of(pageOf([summary()], { page: 2 })));
    store.retry();

    expect(panelSales.list).toHaveBeenLastCalledWith({ page: 2, size: SALES_PAGE_SIZE });
    expect(store.error()).toBeNull();
    expect(store.sales()).toHaveLength(1);
  });

  it('opens authentication and reports an error on 401', () => {
    panelSales.list.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 401,
            error: { message: 'Sesión vencida.' },
          }),
      ),
    );

    store.load();

    expect(session.openAuthentication).toHaveBeenCalledTimes(1);
    expect(store.error()).toBe('Sesión vencida.');
    expect(store.loading()).toBe(false);
  });

  it('resets the listing state', () => {
    panelSales.list.mockReturnValue(of(pageOf([summary()], { page: 2, totalPages: 2 })));
    store.load(2);

    store.reset();

    expect(store.sales()).toEqual([]);
    expect(store.page()).toBe(1);
    expect(store.size()).toBe(20);
    expect(store.totalItems()).toBe(0);
    expect(store.totalPages()).toBe(0);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
  });
});
