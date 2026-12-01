import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OrderTimelineEntry } from '../../models/order-timeline-entry';
import { SalesMetric } from '../../models/sales-metric';

@Injectable({ providedIn: 'root' })
export class PanelAnalytics {
  private readonly http = inject(HttpClient);
  private readonly analyticsBaseUrl = `${environment.apiBaseUrl}/panel/analytics`;

  metrics(): Observable<SalesMetric[]> {
    return this.http.get<SalesMetric[]>(`${this.analyticsBaseUrl}/metrics`, {
      withCredentials: true,
    });
  }

  timeline(orderId: string): Observable<OrderTimelineEntry[]> {
    const params = new HttpParams().set('orderId', orderId);
    return this.http.get<OrderTimelineEntry[]>(`${this.analyticsBaseUrl}/timeline`, {
      withCredentials: true,
      params,
    });
  }
}
