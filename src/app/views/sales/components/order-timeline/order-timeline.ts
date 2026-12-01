import { Component, inject } from '@angular/core';
import { LucideAngularModule, RefreshCw, X, type LucideIconData } from 'lucide-angular';
import { saleEventLabel } from '../../../../core/constants/sale-event';
import {
  saleEventPresentation,
  SaleEventTone,
} from '../../../../core/formatting/sale-event-presentation';
import {
  formatAmount,
  formatDateTime,
  shortId,
} from '../../../../core/formatting/sales-format';
import { OrderTimelineEntry } from '../../../../core/models/order-timeline-entry';
import { OrderTimelineStore } from '../../../../core/services/sales/order-timeline-store';

@Component({
  selector: 'app-order-timeline',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './order-timeline.html',
  host: {
    '(document:keydown.escape)': 'close()',
  },
})
export class OrderTimeline {
  protected readonly store = inject(OrderTimelineStore);

  protected readonly shortId = shortId;
  protected readonly closeIcon = X;
  protected readonly retryIcon = RefreshCw;

  protected close(): void {
    this.store.close();
  }

  protected entryIcon(eventType: string): LucideIconData {
    return saleEventPresentation(eventType).icon;
  }

  protected entryTitle(eventType: string): string {
    return saleEventLabel(eventType);
  }

  protected entryTone(eventType: string): SaleEventTone {
    return saleEventPresentation(eventType).tone;
  }

  protected entryAmount(entry: OrderTimelineEntry): string {
    return formatAmount(entry.total, entry.currency);
  }

  protected entryTime(entry: OrderTimelineEntry): string {
    return formatDateTime(entry.occurredAt);
  }
}
