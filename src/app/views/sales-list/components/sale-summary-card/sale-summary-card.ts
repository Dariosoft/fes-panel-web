import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StatusPill } from '../../../../core/components/status-pill/status-pill';
import {
  SALE_STATUS_LABELS,
  SALE_STATUS_TONES,
  SaleStatusTone,
} from '../../../../core/constants/sale-status';
import { SaleSummary } from '../../../../core/models/sale';
import { formatSaleDate, formatSaleTotals, saleDisplayNumber } from '../../../../core/utils/sale-format';

@Component({
  selector: 'app-sale-summary-card',
  standalone: true,
  imports: [RouterLink, StatusPill],
  templateUrl: './sale-summary-card.html',
  host: { class: 'block min-w-0' },
})
export class SaleSummaryCard {
  readonly sale = input.required<SaleSummary>();

  readonly displayNumber = computed(() => saleDisplayNumber(this.sale()));
  readonly formattedDate = computed(() => formatSaleDate(this.sale().createdAt));
  readonly statusLabel = computed(
    () => SALE_STATUS_LABELS[this.sale().status] ?? this.sale().status,
  );
  readonly statusTone = computed<SaleStatusTone>(
    () => SALE_STATUS_TONES[this.sale().status] ?? 'sky',
  );
  readonly totalLines = computed(() => formatSaleTotals(this.sale().totalsByCurrency));
  readonly itemsLabel = computed(() => {
    const count = this.sale().itemCount;
    return count === 1 ? '1 ítem' : `${count} ítems`;
  });
}
