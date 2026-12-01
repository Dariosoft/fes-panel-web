import { Injectable, computed, inject, signal } from '@angular/core';
import { SalesMetric } from '../../models/sales-metric';
import { PanelAnalytics } from './panel-analytics';

export const SALES_LOAD_ERROR_MESSAGE = 'No pudimos cargar las métricas de ventas.';

export interface SalesTotals {
  orders: number;
  paidOrders: number;
  atRisk: number;
  conversion: number;
}

@Injectable({ providedIn: 'root' })
export class SalesStore {
  private readonly panelAnalytics = inject(PanelAnalytics);

  private readonly metricsSignal = signal<readonly SalesMetric[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly metrics = this.metricsSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  readonly totals = computed<SalesTotals>(() => {
    const orders = this.metricsSignal().reduce((sum, metric) => sum + metric.ordersCount, 0);
    const paidOrders = this.metricsSignal().reduce((sum, metric) => sum + metric.paidOrdersCount, 0);
    const conversion = orders === 0 ? 0 : Math.round((paidOrders / orders) * 1000) / 10;
    return {
      orders,
      paidOrders,
      atRisk: Math.max(orders - paidOrders, 0),
      conversion,
    };
  });

  readonly lastUpdated = computed(() => {
    const timestamps = this.metricsSignal()
      .map((metric) => metric.updatedAt)
      .filter((value) => value.length > 0)
      .sort();
    return timestamps.length > 0 ? timestamps[timestamps.length - 1] : null;
  });

  load(): void {
    if (this.loadingSignal()) {
      return;
    }
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.panelAnalytics.metrics().subscribe({
      next: (metrics) => {
        this.metricsSignal.set(metrics);
        this.loadingSignal.set(false);
      },
      error: () => {
        this.loadingSignal.set(false);
        this.errorSignal.set(SALES_LOAD_ERROR_MESSAGE);
      },
    });
  }

  retry(): void {
    this.load();
  }
}
