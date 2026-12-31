import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ConfirmDialog } from '../../core/components/confirm-dialog/confirm-dialog';
import { StatusPill } from '../../core/components/status-pill/status-pill';
import {
  SALE_ACTIONS,
  SALE_STATUS,
  SALE_STATUS_LABELS,
  SALE_STATUS_TONES,
  SaleStatusTone,
} from '../../core/constants/sale-status';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import { SaleDraftItem } from '../../core/models/sale';
import { SaleDetailStore } from '../../core/services/sales/sale-detail-store';
import { Session } from '../../core/services/session/session';
import { ToastService } from '../../core/services/toast/toast.service';
import { resolveBackendErrorMessage } from '../../core/utils/backend-error-message';
import {
  buildSaleItemsUpdateRequest,
  draftFromSaleItems,
  hasUnsavedChanges as draftHasUnsavedChanges,
  validateDraft,
} from '../../core/utils/sale-items';
import {
  formatSaleDate,
  formatSaleMoney,
  formatSaleTotals,
  saleDisplayNumber,
} from '../../core/utils/sale-format';
import { ExclusivityBanner } from './components/exclusivity-banner/exclusivity-banner';
import { SaleItemsEditor } from './components/sale-items-editor/sale-items-editor';
import { SaleTimeline } from './components/sale-timeline/sale-timeline';

@Component({
  selector: 'app-sale-detail-view',
  standalone: true,
  imports: [
    PageLayout,
    StatusPill,
    SaleTimeline,
    ExclusivityBanner,
    SaleItemsEditor,
    ConfirmDialog,
  ],
  templateUrl: './sale-detail.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class SaleDetailView implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  readonly session = inject(Session);
  readonly store = inject(SaleDetailStore);

  readonly authenticated = this.session.authenticated;
  readonly detail = this.store.detail;
  readonly loading = this.store.loading;
  readonly error = this.store.error;
  readonly accepting = this.store.accepting;
  readonly savingItems = this.store.savingItems;
  readonly shipping = this.store.shipping;

  private readonly draftSignal = signal<SaleDraftItem[]>([]);
  readonly draft = this.draftSignal.asReadonly();
  readonly shipConfirmOpen = signal(false);

  readonly displayNumber = computed(() => {
    const detail = this.detail();
    return detail ? saleDisplayNumber(detail) : '';
  });
  readonly formattedDate = computed(() => {
    const detail = this.detail();
    return detail ? formatSaleDate(detail.createdAt) : '';
  });
  readonly statusLabel = computed(() => {
    const detail = this.detail();
    return detail ? (SALE_STATUS_LABELS[detail.status] ?? detail.status) : '';
  });
  readonly statusTone = computed<SaleStatusTone>(() => {
    const detail = this.detail();
    return detail ? (SALE_STATUS_TONES[detail.status] ?? 'sky') : 'sky';
  });
  readonly totalLines = computed(() => {
    const detail = this.detail();
    return detail ? formatSaleTotals(detail.totalsByCurrency) : [];
  });

  readonly canAccept = computed(() => {
    const detail = this.detail();
    return (
      detail !== null &&
      detail.status === SALE_STATUS.placed &&
      detail.permissions.includes(SALE_ACTIONS.accept)
    );
  });
  readonly canEdit = computed(() => {
    const detail = this.detail();
    return (
      detail !== null &&
      detail.status === SALE_STATUS.preparing &&
      detail.permissions.includes(SALE_ACTIONS.edit)
    );
  });
  readonly canShip = computed(() => {
    const detail = this.detail();
    return (
      detail !== null &&
      detail.status === SALE_STATUS.preparing &&
      detail.permissions.includes(SALE_ACTIONS.ship)
    );
  });
  readonly hasActions = computed(
    () => this.canAccept() || this.canEdit() || this.canShip(),
  );

  readonly validation = computed(() => validateDraft(this.draft()));
  readonly draftValid = computed(() => this.validation().valid);
  readonly hasUnsavedChanges = computed(() => {
    const detail = this.detail();
    return detail !== null && draftHasUnsavedChanges(this.draft(), detail);
  });

  constructor() {
    effect(() => {
      const detail = this.detail();
      this.draftSignal.set(detail ? draftFromSaleItems(detail.items) : []);
    });
  }

  ngOnInit(): void {
    const orderId = this.route.snapshot.paramMap.get('orderId');
    if (this.authenticated() && orderId) {
      this.store.load(orderId);
    }
  }

  formatMoney(total: number, currency: string): string {
    return formatSaleMoney(total, currency);
  }

  retry(): void {
    this.store.retry();
  }

  onDraftChange(draft: SaleDraftItem[]): void {
    this.draftSignal.set(draft);
  }

  accept(): void {
    if (!this.canAccept() || this.accepting()) {
      return;
    }
    this.store.accept().subscribe({
      next: () => this.toast.success('Pedido aceptado.'),
      error: (error: unknown) =>
        this.toast.error(
          resolveBackendErrorMessage(
            error,
            'No pudimos aceptar el pedido. Intentá de nuevo.',
          ),
        ),
    });
  }

  saveItems(): void {
    const detail = this.detail();
    if (!this.canEdit() || !detail || !this.draftValid() || this.savingItems()) {
      return;
    }
    const input = buildSaleItemsUpdateRequest(this.draft(), detail);
    this.store.saveItems(input).subscribe({
      next: () => this.toast.success('Cambios guardados.'),
      error: (error: unknown) =>
        this.toast.error(
          resolveBackendErrorMessage(
            error,
            'No pudimos guardar los cambios. Intentá de nuevo.',
          ),
        ),
    });
  }

  requestShip(): void {
    if (!this.canShip() || this.hasUnsavedChanges() || this.shipping()) {
      return;
    }
    this.shipConfirmOpen.set(true);
  }

  cancelShip(): void {
    this.shipConfirmOpen.set(false);
  }

  confirmShip(): void {
    this.shipConfirmOpen.set(false);
    if (!this.canShip() || this.hasUnsavedChanges() || this.shipping()) {
      return;
    }
    this.store.ship().subscribe({
      next: () => this.toast.success('Pedido enviado.'),
      error: (error: unknown) =>
        this.toast.error(
          resolveBackendErrorMessage(
            error,
            'No pudimos enviar el pedido. Intentá de nuevo.',
          ),
        ),
    });
  }
}
