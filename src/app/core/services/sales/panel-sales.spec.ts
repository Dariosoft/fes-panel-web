import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { SaleDetail, SaleItemsUpdateRequest, SalePage } from '../../models/sale';
import { PanelSales } from './panel-sales';

describe('PanelSales', () => {
  let panelSales: PanelSales;
  let httpTesting: HttpTestingController;

  const baseUrl = `${environment.apiBaseUrl}/panel/sales`;

  const detailPayload = (overrides: Record<string, unknown> = {}) => ({
    orderId: 'order-1',
    number: '000123',
    createdAt: '2026-03-15T14:30:00.000Z',
    status: 'PREPARING',
    items: [
      {
        id: 'item-1',
        productId: 'product-1',
        name: 'Mate',
        unitPrice: 1500,
        currency: 'ARS',
        quantity: 2,
        subtotal: 3000,
      },
      {
        id: 'item-2',
        productId: 'product-2',
        name: 'Termo',
        unitPrice: 25,
        currency: 'USD',
        quantity: 1,
        subtotal: 25,
      },
    ],
    totalsByCurrency: [
      { currency: 'ARS', total: 3000 },
      { currency: 'USD', total: 25 },
    ],
    deliveryAddress: 'Calle 123, CABA',
    deliveryNotes: 'Tocar el timbre',
    permissions: ['accept', 'edit'],
    timeline: [
      { eventType: 'PLACED', occurredAt: '2026-03-15T14:30:00.000Z', actorRole: 'BUYER' },
    ],
    ...overrides,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    panelSales = TestBed.inject(PanelSales);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('lists sales with page and size query params under the panel sales boundary', () => {
    let page: SalePage | undefined;
    panelSales.list({ page: 2, size: 20 }).subscribe((result) => (page = result));

    const request = httpTesting.expectOne(`${baseUrl}?page=2&size=20`);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({
      items: [
        {
          orderId: 'order-1',
          number: '000123',
          createdAt: '2026-03-15T14:30:00.000Z',
          status: 'PLACED',
          totalsByCurrency: [{ currency: 'ARS', total: 3000 }],
          itemCount: 2,
          buyerName: 'Ada Lovelace',
        },
      ],
      page: 2,
      size: 20,
      totalItems: 21,
      totalPages: 2,
    });

    expect(page).toEqual({
      items: [
        {
          orderId: 'order-1',
          number: '000123',
          createdAt: '2026-03-15T14:30:00.000Z',
          status: 'PLACED',
          totalsByCurrency: [{ currency: 'ARS', total: 3000 }],
          itemCount: 2,
          buyerName: 'Ada Lovelace',
        },
      ],
      page: 2,
      size: 20,
      totalItems: 21,
      totalPages: 2,
    });
  });

  it('normalizes a sale detail with permissions, timeline and multi-currency totals', () => {
    let detail: SaleDetail | undefined;
    panelSales.get('order-1').subscribe((result) => (detail = result));

    const request = httpTesting.expectOne(`${baseUrl}/order-1`);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush(detailPayload({ permissions: ['accept', { action: 'ship' }, 'unknown'] }));

    expect(detail?.permissions).toEqual(['accept', 'ship']);
    expect(detail?.timeline).toEqual([
      { eventType: 'PLACED', occurredAt: '2026-03-15T14:30:00.000Z', actorRole: 'BUYER' },
    ]);
    expect(detail?.totalsByCurrency).toEqual([
      { currency: 'ARS', total: 3000 },
      { currency: 'USD', total: 25 },
    ]);
    expect(detail?.items).toHaveLength(2);
  });

  it('accepts a sale with POST and credentials', () => {
    let detail: SaleDetail | undefined;
    panelSales.accept('order-1').subscribe((result) => (detail = result));

    const request = httpTesting.expectOne(`${baseUrl}/order-1/accept`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toBeNull();
    request.flush(detailPayload({ status: 'PREPARING' }));

    expect(detail?.status).toBe('PREPARING');
  });

  it('updates items with PUT, JSON body and credentials', () => {
    const input: SaleItemsUpdateRequest = {
      quantities: [{ itemId: 'item-1', quantity: 4 }],
      removedItemIds: ['item-2'],
      addedItems: [{ productId: 'product-3', quantity: 2 }],
    };
    panelSales.updateItems('order-1', input).subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/order-1/items`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual(input);
    request.flush(detailPayload());
  });

  it('ships a sale with POST and credentials', () => {
    let detail: SaleDetail | undefined;
    panelSales.ship('order-1').subscribe((result) => (detail = result));

    const request = httpTesting.expectOne(`${baseUrl}/order-1/ship`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toBeNull();
    request.flush(detailPayload({ status: 'SHIPPED', permissions: [] }));

    expect(detail?.status).toBe('SHIPPED');
    expect(detail?.permissions).toEqual([]);
  });

  it('encodes the order id in the URL', () => {
    panelSales.get('order/1').subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/order%2F1`);
    request.flush(detailPayload());
  });

  it('falls back to safe defaults for missing detail fields', () => {
    let detail: SaleDetail | undefined;
    panelSales.get('order-2').subscribe((result) => (detail = result));

    const request = httpTesting.expectOne(`${baseUrl}/order-2`);
    request.flush({ status: 'UNKNOWN', permissions: null, timeline: null });

    expect(detail?.orderId).toBe('order-2');
    expect(detail?.status).toBe('PLACED');
    expect(detail?.items).toEqual([]);
    expect(detail?.totalsByCurrency).toEqual([]);
    expect(detail?.deliveryAddress).toBe('');
    expect(detail?.deliveryNotes).toBeNull();
    expect(detail?.permissions).toEqual([]);
    expect(detail?.timeline).toEqual([]);
  });
});
