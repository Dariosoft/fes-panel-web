import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, finalize, tap, throwError } from 'rxjs';
import { Category, CategoryOrderItem } from '../../models/category';
import { PendingCategoryOperation } from '../../models/pending-category-operation';
import {
  categoryNamesEqual,
  normalizeCategoryName,
  sortCategoriesByName,
  sortCategoriesByOrder,
} from '../../utils/category-name';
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
  private readonly creatingSignal = signal(false);
  private readonly updatingIdSignal = signal<string | null>(null);
  private readonly savingSignal = signal(false);
  private readonly deletingIdSignal = signal<string | null>(null);

  readonly categories = this.categoriesSignal.asReadonly();
  readonly sortedCategories = computed(() => sortCategoriesByName(this.categoriesSignal()));
  readonly orderedCategories = computed(() => sortCategoriesByOrder(this.categoriesSignal()));
  readonly loading = this.loadingSignal.asReadonly();
  readonly loadError = this.loadErrorSignal.asReadonly();
  readonly creating = this.creatingSignal.asReadonly();
  readonly updatingId = this.updatingIdSignal.asReadonly();
  readonly saving = this.savingSignal.asReadonly();
  readonly deletingId = this.deletingIdSignal.asReadonly();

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
      error: () => {
        this.loadingSignal.set(false);
        this.loadErrorSignal.set(CATEGORIES_LOAD_ERROR_MESSAGE);
      },
    });
  }

  retry(): void {
    this.load();
  }

  create(name: string): Observable<Category> {
    if (this.creatingSignal()) {
      return EMPTY;
    }

    const normalizedName = normalizeCategoryName(name);
    this.creatingSignal.set(true);

    return this.panelCategories.create(normalizedName).pipe(
      tap((category) => this.upsert(category)),
      catchError((error: unknown) =>
        this.fail(error, { kind: 'create', name: normalizedName }),
      ),
      finalize(() => this.creatingSignal.set(false)),
    );
  }

  rename(id: string, name: string): Observable<Category> {
    if (this.updatingIdSignal() !== null) {
      return EMPTY;
    }

    const normalizedName = normalizeCategoryName(name);
    this.updatingIdSignal.set(id);

    return this.panelCategories.rename(id, normalizedName).pipe(
      tap((category) => this.replaceById(id, category)),
      catchError((error: unknown) =>
        this.fail(error, { kind: 'update', categoryId: id, name: normalizedName }),
      ),
      finalize(() => this.updatingIdSignal.set(null)),
    );
  }

  saveOrder(
    categories: readonly CategoryOrderItem[],
  ): Observable<Category[]> {
    if (this.savingSignal()) {
      return EMPTY;
    }

    const payload = categories.map((category) => ({
      id: category.id ?? null,
      name: normalizeCategoryName(category.name),
      order: category.order,
      backgroundColor: category.backgroundColor,
      borderColor: category.borderColor,
      backgroundColorEnabled: category.backgroundColorEnabled,
      borderColorEnabled: category.borderColorEnabled,
    }));
    this.savingSignal.set(true);

    return this.panelCategories.saveOrder(payload).pipe(
      tap((saved) => this.categoriesSignal.set(saved)),
      catchError((error: unknown) =>
        this.fail(error, { kind: 'saveOrder', categories: payload }),
      ),
      finalize(() => this.savingSignal.set(false)),
    );
  }

  remove(id: string): Observable<void> {
    if (this.deletingIdSignal() !== null) {
      return EMPTY;
    }

    this.deletingIdSignal.set(id);

    return this.panelCategories.remove(id).pipe(
      tap(() => this.removeById(id)),
      catchError((error: unknown) => this.fail(error, { kind: 'delete', categoryId: id })),
      finalize(() => this.deletingIdSignal.set(null)),
    );
  }

  upsert(category: Category): void {
    this.categoriesSignal.update((categories) => [
      ...categories.filter(
        (candidate) =>
          candidate.id !== category.id &&
          !categoryNamesEqual(candidate.name, category.name),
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
    switch (operation.kind) {
      case 'create':
        return operation.name
          ? this.panelCategories.create(operation.name)
          : throwError(() => new Error('La operación pendiente no tiene nombre.'));
      case 'update':
        return operation.categoryId && operation.name
          ? this.panelCategories.rename(operation.categoryId, operation.name)
          : throwError(() => new Error('La operación pendiente no tiene categoría.'));
      case 'saveOrder':
        return operation.categories
          ? this.panelCategories.saveOrder(operation.categories)
          : throwError(() => new Error('La operación pendiente no tiene categorías.'));
      case 'delete':
        return operation.categoryId
          ? this.panelCategories.remove(operation.categoryId)
          : throwError(() => new Error('La operación pendiente no tiene categoría.'));
    }
  }

  private fail(error: unknown, operation: PendingCategoryOperation): Observable<never> {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.recovery.remember(operation);
      this.session.enterWithGoogle();
    }
    return throwError(() => error);
  }

  private replaceById(id: string, category: Category): void {
    this.categoriesSignal.update((categories) =>
      categories.map((candidate) => (candidate.id === id ? category : candidate)),
    );
  }

  private removeById(id: string): void {
    this.categoriesSignal.update((categories) =>
      categories.filter((candidate) => candidate.id !== id),
    );
  }
}
