import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, finalize, tap, throwError } from 'rxjs';
import { Category, CategoryOrderItem } from '../../models/category';
import { PendingCategoryOperation } from '../../models/pending-category-operation';
import { resolveBackendErrorMessage } from '../../utils/backend-error-message';
import {
  namesEqual,
  normalizeName,
  sortByName,
  sortByOrder,
} from '../../utils/string-names';
import { Session } from '../session/session';
import { CategoryRecovery } from './category-recovery';
import { PanelCategories } from './panel-categories';

export const CATEGORIES_LOAD_ERROR_MESSAGE =
  'No pudimos cargar tus categorías. Intentá de nuevo.';

@Injectable({ providedIn: 'root' })
export class CategoriesStore {
  private readonly panelCategories = inject(PanelCategories);
  private readonly recovery = inject(CategoryRecovery);
  private readonly session = inject(Session);

  private readonly categoriesSignal = signal<Category[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly loadErrorSignal = signal<string | null>(null);
  private readonly savingSignal = signal(false);

  readonly categories = this.categoriesSignal.asReadonly();
  readonly sortedCategories = computed(() => sortByName(this.categoriesSignal()));
  readonly orderedCategories = computed(() => sortByOrder(this.categoriesSignal()));
  readonly loading = this.loadingSignal.asReadonly();
  readonly loadError = this.loadErrorSignal.asReadonly();
  readonly saving = this.savingSignal.asReadonly();

  constructor() {
    effect(() => {
      if (this.session.authenticated()) {
        this.resumePending();
      }
    });
  }

  load(): void {
    this.loadingSignal.set(true);
    this.loadErrorSignal.set(null);
    this.panelCategories.list().subscribe({
      next: (categories) => {
        this.categoriesSignal.set(categories);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        this.loadingSignal.set(false);
        this.loadErrorSignal.set(
          resolveBackendErrorMessage(error, CATEGORIES_LOAD_ERROR_MESSAGE),
        );
      },
    });
  }

  retry(): void {
    this.load();
  }

  persist(categories: readonly CategoryOrderItem[]): Observable<Category[]> {
    if (this.savingSignal()) {
      return EMPTY;
    }

    const payload = categories.map((category) => ({
      id: category.id ?? null,
      name: normalizeName(category.name),
      order: category.order,
      backgroundColor: category.backgroundColor,
      borderColor: category.borderColor,
      backgroundColorEnabled: category.backgroundColorEnabled,
      borderColorEnabled: category.borderColorEnabled,
    }));
    this.savingSignal.set(true);

    return this.panelCategories.persist(payload).pipe(
      tap((saved) => this.categoriesSignal.set(saved)),
      catchError((error: unknown) =>
        this.fail(error, { kind: 'persist', categories: payload }),
      ),
      finalize(() => this.savingSignal.set(false)),
    );
  }

  upsert(category: Category): void {
    this.categoriesSignal.update((categories) => [
      ...categories.filter(
        (candidate) =>
          candidate.id !== category.id &&
          !namesEqual(candidate.name, category.name),
      ),
      category,
    ]);
  }

  private resumePending(): void {
    this.recovery.resumeIfPending((operation) =>
      this.replay(operation).pipe(tap(() => this.load())),
    );
  }

  private replay(operation: PendingCategoryOperation): Observable<unknown> {
    return operation.categories
      ? this.panelCategories.persist(operation.categories)
      : throwError(() => new Error('La operación pendiente no tiene categorías.'));
  }

  private fail(error: unknown, operation: PendingCategoryOperation): Observable<never> {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.recovery.remember(operation);
      this.session.openAuthentication();
    }
    return throwError(() => error);
  }
}
