import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SALES_STORAGE_KEYS } from '../../constants/sales-storage-keys';
import { PendingSaleOperation } from '../../models/pending-sale-operation';
import { resolveBackendErrorMessage } from '../../utils/backend-error-message';
import { Session } from '../session/session';
import { ToastService } from '../toast/toast.service';

export type ReplaySaleOperation = (
  operation: PendingSaleOperation,
) => Observable<unknown>;

const PENDING_SALE_KINDS: readonly string[] = ['accept', 'updateItems', 'ship'];

@Injectable({ providedIn: 'root' })
export class SalesRecovery {
  private readonly session = inject(Session);
  private readonly toast = inject(ToastService);

  remember(operation: PendingSaleOperation): void {
    sessionStorage.setItem(SALES_STORAGE_KEYS.pendingOperation, JSON.stringify(operation));
  }

  resumeIfPending(replay: ReplaySaleOperation): void {
    if (!this.session.authenticated()) {
      return;
    }

    const operation = this.read();
    if (!operation) {
      return;
    }

    replay(operation).subscribe({
      next: () => this.clear(),
      error: (error: unknown) => {
        this.clear();
        this.toast.error(
          resolveBackendErrorMessage(
            error,
            'No pudimos completar la operación pendiente. Intentá de nuevo.',
          ),
        );
      },
    });
  }

  clear(): void {
    sessionStorage.removeItem(SALES_STORAGE_KEYS.pendingOperation);
  }

  private read(): PendingSaleOperation | null {
    const stored = sessionStorage.getItem(SALES_STORAGE_KEYS.pendingOperation);
    if (!stored) {
      return null;
    }

    try {
      const operation = JSON.parse(stored) as Partial<PendingSaleOperation>;
      const validKind =
        typeof operation.kind === 'string' && PENDING_SALE_KINDS.includes(operation.kind);
      if (validKind && typeof operation.orderId === 'string' && operation.orderId !== '') {
        return operation as PendingSaleOperation;
      }
      this.clear();
      return null;
    } catch (error) {
      if (error instanceof SyntaxError) {
        this.clear();
        return null;
      }
      throw error;
    }
  }
}
