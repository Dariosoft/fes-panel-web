import { Component, computed, input } from '@angular/core';
import {
  SALE_STATUS_LABELS,
  SALE_STATUS_ORDER,
  SaleStatus,
} from '../../../../core/constants/sale-status';
import { SaleTimelineEvent } from '../../../../core/models/sale';
import { formatSaleDate } from '../../../../core/utils/sale-format';

export interface SaleTimelineMilestone {
  status: SaleStatus;
  label: string;
  reached: boolean;
  dateLabel: string | null;
  actorRole: string | null;
}

@Component({
  selector: 'app-sale-timeline',
  standalone: true,
  templateUrl: './sale-timeline.html',
  host: { class: 'block min-w-0' },
})
export class SaleTimeline {
  readonly timeline = input.required<SaleTimelineEvent[]>();

  readonly milestones = computed<SaleTimelineMilestone[]>(() =>
    SALE_STATUS_ORDER.map((status) => {
      const event = this.timeline().find(
        (candidate) => candidate.eventType.trim().toUpperCase() === status,
      );
      return {
        status,
        label: SALE_STATUS_LABELS[status],
        reached: event !== undefined,
        dateLabel: event ? formatSaleDate(event.occurredAt) : null,
        actorRole: event ? event.actorRole : null,
      };
    }),
  );
}
