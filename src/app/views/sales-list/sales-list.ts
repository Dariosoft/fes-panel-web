import { Component, OnInit, inject } from '@angular/core';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import { Session } from '../../core/services/session/session';
import { SalesStore } from '../../core/services/sales/sales-store';
import { CatalogPagination } from '../catalog-list/components/catalog-pagination/catalog-pagination';
import { SaleSummaryCard } from './components/sale-summary-card/sale-summary-card';

@Component({
  selector: 'app-sales-list-view',
  standalone: true,
  imports: [PageLayout, CatalogPagination, SaleSummaryCard],
  templateUrl: './sales-list.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class SalesListView implements OnInit {
  readonly session = inject(Session);
  readonly store = inject(SalesStore);

  readonly authenticated = this.session.authenticated;
  readonly sales = this.store.sales;
  readonly page = this.store.page;
  readonly totalPages = this.store.totalPages;
  readonly loading = this.store.loading;
  readonly error = this.store.error;

  ngOnInit(): void {
    if (this.authenticated()) {
      this.store.load(1);
    }
  }

  retry(): void {
    this.store.retry();
  }

  selectPage(page: number): void {
    this.store.selectPage(page);
  }
}
