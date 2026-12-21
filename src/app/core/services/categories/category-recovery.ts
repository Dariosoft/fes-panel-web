import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CATEGORY_STORAGE_KEYS } from '../../constants/category-storage-keys';
import { PendingCategoryOperation } from '../../models/pending-category-operation';
import { resolveBackendErrorMessage } from '../../utils/backend-error-message';
import { Session } from '../session/session';
import { ToastService } from '../toast/toast.service';

export type ReplayCategoryOperation = (operation: PendingCategoryOperation) => Observable<unknown>;

@Injectable({ providedIn: 'root' })
export class CategoryRecovery {
  private readonly session = inject(Session);
  private readonly toast = inject(ToastService);

  remember(operation: PendingCategoryOperation): void {
    sessionStorage.setItem(CATEGORY_STORAGE_KEYS.pendingOperation, JSON.stringify(operation));
  }

  resumeIfPending(replay: ReplayCategoryOperation): void {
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
    sessionStorage.removeItem(CATEGORY_STORAGE_KEYS.pendingOperation);
  }

  private read(): PendingCategoryOperation | null {
    const stored = sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation);
    if (!stored) {
      return null;
    }

    try {
      const operation = JSON.parse(stored) as Partial<PendingCategoryOperation>;
      return typeof operation.kind === 'string' ? (operation as PendingCategoryOperation) : null;
    } catch {
      this.clear();
      return null;
    }
  }
}
