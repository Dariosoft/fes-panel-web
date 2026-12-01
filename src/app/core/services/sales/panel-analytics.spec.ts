import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { OrderTimelineEntry } from '../../models/order-timeline-entry';
import { SalesMetric } from '../../models/sales-metric';
import { PanelAnalytics } from './panel-analytics';

describe('PanelAnalytics', () => {
  let panelAnalytics: PanelAnalytics;
  let httpTesting: HttpTestingController;

  const baseUrl = `${environment.apiBaseUrl}/panel/analytics`;
  const metric: SalesMetric = {
    tenantId: 'tenant-1',
    currency: 'ARS',
    ordersCount: 4,
    totalAmount: 6000,
    paidOrdersCount: 3,
    paidTotalAmount: 4500,
    updatedAt: '2026-12-01T12:00:00.000Z',
  };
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
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    panelAnalytics = TestBed.inject(PanelAnalytics);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('gets the sales metrics under the panel analytics boundary with credentials', () => {
    let result: SalesMetric[] | undefined;
    panelAnalytics.metrics().subscribe((value) => (result = value));

    const request = httpTesting.expectOne(`${baseUrl}/metrics`);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush([metric]);

    expect(result).toEqual([metric]);
  });

  it('gets the timeline filtered by order with credentials', () => {
    let result: OrderTimelineEntry[] | undefined;
    panelAnalytics.timeline('order-1').subscribe((value) => (result = value));

    const request = httpTesting.expectOne(`${baseUrl}/timeline?orderId=order-1`);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush([entry]);

    expect(result).toEqual([entry]);
  });
});
