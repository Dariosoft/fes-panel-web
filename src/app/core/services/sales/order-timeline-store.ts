import { Injectable, computed, inject, signal } from '@angular/core';
import { OrderTimelineEntry } from '../../models/order-timeline-entry';
import { PanelAnalytics } from './panel-analytics';

export const TIMELINE_LOAD_ERROR_MESSAGE = 'No pudimos cargar el historial del pedido.';

@Injectable({ providedIn: 'root' })
export class OrderTimelineStore {
  private readonly panelAnalytics = inject(PanelAnalytics);

  private readonly orderIdSignal = signal<string | null>(null);
  private readonly entriesSignal = signal<readonly OrderTimelineEntry[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly orderId = this.orderIdSignal.asReadonly();
  readonly entries = this.entriesSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly open = computed(() => this.orderIdSignal() !== null);

  load(orderId: string): void {
    this.orderIdSignal.set(orderId);
    this.entriesSignal.set([]);
    this.errorSignal.set(null);
    this.loadingSignal.set(true);

    this.panelAnalytics.timeline(orderId).subscribe({
      next: (entries) => {
        this.entriesSignal.set(entries);
        this.loadingSignal.set(false);
      },
      error: () => {
        this.loadingSignal.set(false);
        this.errorSignal.set(TIMELINE_LOAD_ERROR_MESSAGE);
      },
    });
  }

  reload(): void {
    const orderId = this.orderIdSignal();
    if (orderId) {
      this.load(orderId);
    }
  }

  close(): void {
    this.orderIdSignal.set(null);
    this.entriesSignal.set([]);
    this.errorSignal.set(null);
    this.loadingSignal.set(false);
  }
}
