import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, finalize, tap, throwError } from 'rxjs';
import { PendingSaleOperation } from '../../models/pending-sale-operation';
import { SaleDetail, SaleItemsUpdateRequest } from '../../models/sale';
import { resolveBackendErrorMessage } from '../../utils/backend-error-message';
import { Session } from '../session/session';
import { PanelSales } from './panel-sales';
import { SalesRecovery } from './sales-recovery';

const SALE_LOAD_ERROR_MESSAGE = 'No pudimos cargar la venta. Intentá de nuevo.';
const SALE_NOT_FOUND_MESSAGE = 'No encontramos la venta solicitada.';
const SALE_FORBIDDEN_MESSAGE = 'No tenés permiso para consultar esta venta.';

@Injectable({ providedIn: 'root' })
export class SaleDetailStore {
  private readonly panelSales = inject(PanelSales);
  private readonly recovery = inject(SalesRecovery);
  private readonly session = inject(Session);

  private readonly detailSignal = signal<SaleDetail | null>(null);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);
  private readonly acceptingSignal = signal(false);
  private readonly savingItemsSignal = signal(false);
  private readonly shippingSignal = signal(false);
  private readonly orderIdSignal = signal<string | null>(null);

  readonly detail = this.detailSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();
  readonly accepting = this.acceptingSignal.asReadonly();
  readonly savingItems = this.savingItemsSignal.asReadonly();
  readonly shipping = this.shippingSignal.asReadonly();
  readonly orderId = this.orderIdSignal.asReadonly();

  constructor() {
    effect(() => {
      if (this.session.authenticated()) {
        this.resumePending();
      }
    });
  }

  load(orderId: string): void {
    this.orderIdSignal.set(orderId);
    this.detailSignal.set(null);
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.panelSales.get(orderId).subscribe({
      next: (detail) => {
        this.detailSignal.set(detail);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        this.loadingSignal.set(false);
        this.errorSignal.set(this.loadErrorMessage(error));
        if (error instanceof HttpErrorResponse && error.status === 401) {
          this.session.openAuthentication();
        }
      },
    });
  }

  retry(): void {
    const orderId = this.orderIdSignal();
    if (orderId) {
      this.load(orderId);
    }
  }

  accept(): Observable<SaleDetail> {
    if (this.acceptingSignal()) {
      return EMPTY;
    }
    const orderId = this.orderIdSignal();
    if (!orderId) {
      return throwError(() => new Error('No hay una venta cargada.'));
    }

    this.acceptingSignal.set(true);
    return this.panelSales.accept(orderId).pipe(
      tap((updated) => this.detailSignal.set(updated)),
      catchError((error: unknown) => this.fail(error, { kind: 'accept', orderId })),
      finalize(() => this.acceptingSignal.set(false)),
    );
  }

  saveItems(input: SaleItemsUpdateRequest): Observable<SaleDetail> {
    if (this.savingItemsSignal()) {
      return EMPTY;
    }
    const orderId = this.orderIdSignal();
    if (!orderId) {
      return throwError(() => new Error('No hay una venta cargada.'));
    }

    this.savingItemsSignal.set(true);
    return this.panelSales.updateItems(orderId, input).pipe(
      tap((updated) => this.detailSignal.set(updated)),
      catchError((error: unknown) =>
        this.fail(error, { kind: 'updateItems', orderId, input }),
      ),
      finalize(() => this.savingItemsSignal.set(false)),
    );
  }

  ship(): Observable<SaleDetail> {
    if (this.shippingSignal()) {
      return EMPTY;
    }
    const orderId = this.orderIdSignal();
    if (!orderId) {
      return throwError(() => new Error('No hay una venta cargada.'));
    }

    this.shippingSignal.set(true);
    return this.panelSales.ship(orderId).pipe(
      tap((updated) => this.detailSignal.set(updated)),
      catchError((error: unknown) => this.fail(error, { kind: 'ship', orderId })),
      finalize(() => this.shippingSignal.set(false)),
    );
  }

  reset(): void {
    this.detailSignal.set(null);
    this.loadingSignal.set(false);
    this.errorSignal.set(null);
    this.acceptingSignal.set(false);
    this.savingItemsSignal.set(false);
    this.shippingSignal.set(false);
    this.orderIdSignal.set(null);
  }

  private resumePending(): void {
    this.recovery.resumeIfPending((operation) =>
      this.replay(operation).pipe(
        tap((updated) => {
          if (this.orderIdSignal() === operation.orderId) {
            this.detailSignal.set(updated);
            this.load(operation.orderId);
          }
        }),
      ),
    );
  }

  private replay(operation: PendingSaleOperation): Observable<SaleDetail> {
    switch (operation.kind) {
      case 'accept':
        return this.panelSales.accept(operation.orderId);
      case 'ship':
        return this.panelSales.ship(operation.orderId);
      case 'updateItems':
        return operation.input
          ? this.panelSales.updateItems(operation.orderId, operation.input)
          : throwError(() => new Error('La operación pendiente no tiene cambios de ítems.'));
    }
  }

  private fail(error: unknown, operation: PendingSaleOperation): Observable<never> {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.recovery.remember(operation);
      this.session.openAuthentication();
    }
    return throwError(() => error);
  }

  private loadErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 404) {
      return resolveBackendErrorMessage(error, SALE_NOT_FOUND_MESSAGE);
    }
    if (error instanceof HttpErrorResponse && error.status === 403) {
      return resolveBackendErrorMessage(error, SALE_FORBIDDEN_MESSAGE);
    }
    return resolveBackendErrorMessage(error, SALE_LOAD_ERROR_MESSAGE);
  }
}
