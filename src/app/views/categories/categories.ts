import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import {
  ChevronDown,
  ChevronUp,
  LucideAngularModule,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-angular';
import { ConfirmDialog } from '../../core/components/confirm-dialog/confirm-dialog';
import { FloatingMenu, FloatingMenuItem } from '../../core/components/floating-menu/floating-menu';
import { CATEGORY_NAME_MAX_LENGTH } from '../../core/constants/category-limits';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import { Category } from '../../core/models/category';
import { CategoriesStore } from '../../core/services/categories/categories-store';
import { Session } from '../../core/services/session/session';
import {
  categoryNamesEqual,
  isBlankCategoryName,
  isCategoryNameTooLong,
  normalizeCategoryName,
} from '../../core/utils/category-name';

function categoryNameValidator(control: AbstractControl<string>): ValidationErrors | null {
  if (isBlankCategoryName(control.value ?? '')) {
    return { blank: true };
  }
  if (isCategoryNameTooLong(control.value ?? '')) {
    return { tooLong: true };
  }
  return null;
}

@Component({
  selector: 'app-categories-view',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageLayout,
    FloatingMenu,
    ConfirmDialog,
    LucideAngularModule,
  ],
  templateUrl: './categories.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class CategoriesView implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  readonly session = inject(Session);
  readonly store = inject(CategoriesStore);

  readonly authenticated = this.session.authenticated;
  readonly newCategoryIcon = Plus;
  readonly editIcon = Pencil;
  readonly deleteIcon = Trash2;
  readonly collapseIcon = ChevronUp;
  readonly expandIcon = ChevronDown;
  readonly successNotice = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly collapsedIds = signal<ReadonlySet<string>>(new Set());
  readonly editingId = signal<string | null>(null);
  readonly pendingDelete = signal<Category | null>(null);

  readonly categoryNameMaxLength = CATEGORY_NAME_MAX_LENGTH;
  readonly editError = signal<string | null>(null);
  readonly createForm = this.formBuilder.nonNullable.group({
    name: ['', categoryNameValidator],
  });
  readonly editForm = this.formBuilder.nonNullable.group({
    name: ['', categoryNameValidator],
  });

  private readonly createNameInput =
    viewChild<ElementRef<HTMLInputElement>>('createNameInput');

  readonly floatingActions: readonly FloatingMenuItem[] = [
    {
      id: 'new-category',
      label: 'Nueva categoría',
      icon: this.newCategoryIcon,
      action: () => this.focusCreateForm(),
    },
  ];

  readonly deleteDialogMessage = computed(() => {
    const category = this.pendingDelete();
    if (!category) {
      return '';
    }
    return `¿Querés eliminar "${category.name}"? Los productos de esta categoría pueden quedar sin categoría. Esta acción no se puede deshacer.`;
  });

  ngOnInit(): void {
    if (this.session.authenticated()) {
      this.store.load();
    }
  }

  focusCreateForm(): void {
    this.createNameInput()?.nativeElement.focus();
  }

  retry(): void {
    this.store.retry();
  }

  submitCreate(): void {
    this.successNotice.set(null);
    this.actionError.set(null);

    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    if (this.store.creating()) {
      return;
    }

    const name = normalizeCategoryName(this.createForm.controls.name.value);
    const existing = this.store
      .sortedCategories()
      .find((category) => categoryNamesEqual(category.name, name));

    this.store.create(name).subscribe({
      next: (category) => {
        this.createForm.reset({ name: '' });
        this.expandCategory(category.id);
        this.successNotice.set(
          existing
            ? 'Esa categoría ya existía y se muestra en el listado.'
            : 'Categoría creada correctamente.',
        );
      },
      error: () => {
        this.actionError.set('No pudimos crear la categoría. Intentá de nuevo.');
      },
    });
  }

  isCollapsed(id: string): boolean {
    return this.collapsedIds().has(id);
  }

  toggleCategory(id: string): void {
    this.collapsedIds.update((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  categoryHeaderId(id: string): string {
    return `category-header-${id}`;
  }

  categoryPanelId(id: string): string {
    return `category-panel-${id}`;
  }

  requestEdit(category: Category): void {
    this.expandCategory(category.id);
    this.successNotice.set(null);
    this.editError.set(null);
    this.editingId.set(category.id);
    this.editForm.reset({ name: category.name });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.editError.set(null);
    this.editForm.reset({ name: '' });
  }

  submitEdit(category: Category): void {
    this.successNotice.set(null);
    this.editError.set(null);

    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    if (this.store.updatingId() === category.id) {
      return;
    }

    const name = normalizeCategoryName(this.editForm.controls.name.value);
    const hasConflict = this.store
      .sortedCategories()
      .some(
        (candidate) =>
          candidate.id !== category.id && categoryNamesEqual(candidate.name, name),
      );
    if (hasConflict) {
      this.editError.set('Ya tenés una categoría con ese nombre.');
      return;
    }

    this.store.rename(category.id, name).subscribe({
      next: (updated) => {
        this.editingId.set(null);
        this.editError.set(null);
        this.editForm.reset({ name: '' });
        this.expandCategory(updated.id);
        this.successNotice.set('Categoría actualizada correctamente.');
      },
      error: () => {
        this.editError.set('No pudimos actualizar la categoría. Intentá de nuevo.');
      },
    });
  }

  requestDelete(category: Category): void {
    this.pendingDelete.set(category);
  }

  cancelDelete(): void {
    this.pendingDelete.set(null);
  }

  confirmDelete(): void {
    const category = this.pendingDelete();
    if (!category || this.store.deletingId() === category.id) {
      return;
    }

    this.pendingDelete.set(null);
    this.successNotice.set(null);
    this.actionError.set(null);

    this.store.remove(category.id).subscribe({
      next: () => {
        if (this.editingId() === category.id) {
          this.cancelEdit();
        }
        this.successNotice.set('Categoría eliminada correctamente.');
      },
      error: () => {
        this.actionError.set('No pudimos eliminar la categoría. Intentá de nuevo.');
      },
    });
  }

  private expandCategory(id: string): void {
    this.collapsedIds.update((current) => {
      if (!current.has(id)) {
        return current;
      }
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }
}
