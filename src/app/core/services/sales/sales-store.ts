import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { SALES_DEFAULT_PAGE, SALES_PAGE_SIZE } from '../../constants/sales-pagination';
import { SaleSummary } from '../../models/sale';
import { resolveBackendErrorMessage } from '../../utils/backend-error-message';
import { Session } from '../session/session';
import { PanelSales } from './panel-sales';

export const SALES_LOAD_ERROR_MESSAGE = 'No pudimos cargar las ventas. Intentá de nuevo.';

@Injectable({ providedIn: 'root' })
export class SalesStore {
  private readonly panelSales = inject(PanelSales);
  private readonly session = inject(Session);
  private subscription?: Subscription;

  private readonly salesSignal = signal<SaleSummary[]>([]);
  private readonly pageSignal = signal(SALES_DEFAULT_PAGE);
  private readonly sizeSignal = signal(SALES_PAGE_SIZE);
  private readonly totalItemsSignal = signal(0);
  private readonly totalPagesSignal = signal(0);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly sales = this.salesSignal.asReadonly();
  readonly page = this.pageSignal.asReadonly();
  readonly size = this.sizeSignal.asReadonly();
  readonly totalItems = this.totalItemsSignal.asReadonly();
  readonly totalPages = this.totalPagesSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  load(page = SALES_DEFAULT_PAGE): void {
    this.subscription?.unsubscribe();
    this.pageSignal.set(page);
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.subscription = this.panelSales
      .list({ page, size: SALES_PAGE_SIZE })
      .subscribe({
        next: (result) => {
          this.salesSignal.set(this.sortByCreatedAtDesc(result.items));
          this.pageSignal.set(result.page);
          this.sizeSignal.set(result.size);
          this.totalItemsSignal.set(result.totalItems);
          this.totalPagesSignal.set(result.totalPages);
          this.loadingSignal.set(false);
        },
        error: (error: unknown) => {
          this.salesSignal.set([]);
          this.totalItemsSignal.set(0);
          this.totalPagesSignal.set(0);
          this.loadingSignal.set(false);
          this.errorSignal.set(resolveBackendErrorMessage(error, SALES_LOAD_ERROR_MESSAGE));
          if (error instanceof HttpErrorResponse && error.status === 401) {
            this.session.openAuthentication();
          }
        },
      });
  }

  retry(): void {
    this.load(this.pageSignal());
  }

  selectPage(page: number): void {
    if (!Number.isInteger(page) || page < 1) {
      return;
    }
    this.load(page);
  }

  reset(): void {
    this.subscription?.unsubscribe();
    this.salesSignal.set([]);
    this.pageSignal.set(SALES_DEFAULT_PAGE);
    this.sizeSignal.set(SALES_PAGE_SIZE);
    this.totalItemsSignal.set(0);
    this.totalPagesSignal.set(0);
    this.loadingSignal.set(false);
    this.errorSignal.set(null);
  }

  private sortByCreatedAtDesc(items: readonly SaleSummary[]): SaleSummary[] {
    return items
      .map((item, index) => ({ item, index }))
      .sort((left, right) => {
        const comparison = right.item.createdAt.localeCompare(left.item.createdAt);
        return comparison !== 0 ? comparison : left.index - right.index;
      })
      .map(({ item }) => item);
  }
}
