import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  linkedSignal,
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
  ArrowRight,
  Check,
  GripVertical,
  LucideAngularModule,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-angular';
import { ConfirmDialog } from '../../core/components/confirm-dialog/confirm-dialog';
import { CATEGORY_NAME_MAX_LENGTH } from '../../core/constants/category-limits';
import { DEFAULT_SHOP_THEME } from '../../core/constants/shop-theme';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import { Category, CategoryOrderItem } from '../../core/models/category';
import { CategoriesStore } from '../../core/services/categories/categories-store';
import { Session } from '../../core/services/session/session';
import { ShopStore } from '../../core/services/shop/shop-store';
import { pickReadableText } from '../../core/utils/color-contrast';
import {
  categoryNamesEqual,
  isBlankCategoryName,
  isCategoryNameTooLong,
  normalizeCategoryName,
  sortCategoriesByOrder,
} from '../../core/utils/category-name';

function normalizeColor(color: string): string {
  return color.trim().toLowerCase();
}

function categoryNameValidator(control: AbstractControl<string>): ValidationErrors | null {
  if (isBlankCategoryName(control.value ?? '')) {
    return { blank: true };
  }
  if (isCategoryNameTooLong(control.value ?? '')) {
    return { tooLong: true };
  }
  return null;
}

const LOCAL_CATEGORY_ID_PREFIX = 'local-';
const DEFAULT_CATEGORY_BACKGROUND = '#ffffff';
const DEFAULT_APP_BACKGROUND = '#efece8';

type CategoryColorField = 'backgroundColor' | 'borderColor';
type CategoryColorEnabledField = 'backgroundColorEnabled' | 'borderColorEnabled';

interface CategoryGraphRow {
  index: number;
  items: readonly Category[];
  hasConnector: boolean;
}

@Component({
  selector: 'app-categories-view',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    PageLayout,
    ConfirmDialog,
    LucideAngularModule,
  ],
  templateUrl: './categories.html',
  styleUrl: './categories.css',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class CategoriesView implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly shopStore = inject(ShopStore);
  readonly session = inject(Session);
  readonly store = inject(CategoriesStore);

  readonly authenticated = this.session.authenticated;
  readonly editIcon = Pencil;
  readonly deleteIcon = Trash2;
  readonly saveIcon = Save;
  readonly dragIcon = GripVertical;
  readonly checkIcon = Check;
  readonly cancelIcon = X;
  readonly arrowRightIcon = ArrowRight;
  readonly successNotice = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly editingId = signal<string | null>(null);
  readonly pendingDelete = signal<Category | null>(null);
  readonly draggedId = signal<string | null>(null);
  readonly dragOverId = signal<string | null>(null);

  readonly categoryNameMaxLength = CATEGORY_NAME_MAX_LENGTH;
  readonly columns = signal(2);
  readonly edgeColumnOffset = computed(() => {
    const columns = this.columns();
    return `calc((100% - ${columns - 1} * var(--category-arrow-track)) / ${columns * 2})`;
  });
  readonly lastColumnCenter = computed(() => `calc(100% - ${this.edgeColumnOffset()})`);
  readonly rowGridTemplate = computed(() =>
    Array.from({ length: this.columns() }, (_, index) =>
      index === 0 ? 'minmax(0, 1fr)' : 'var(--category-arrow-track) minmax(0, 1fr)',
    ).join(' '),
  );
  readonly editError = signal<string | null>(null);
  readonly createForm = this.formBuilder.nonNullable.group({
    name: ['', categoryNameValidator],
  });
  readonly editForm = this.formBuilder.nonNullable.group({
    name: ['', categoryNameValidator],
  });

  private readonly createNameInput =
    viewChild<ElementRef<HTMLInputElement>>('createNameInput');
  private localCategorySequence = 0;

  readonly savedCategories = computed(() => sortCategoriesByOrder(this.store.orderedCategories()));
  readonly draftCategories = linkedSignal<Category[]>(() => this.savedCategories());
  readonly defaultBorderColor = computed(
    () => this.shopStore.shop()?.theme.componentBorder ?? DEFAULT_SHOP_THEME.componentBorder,
  );
  readonly isDirty = computed(() => {
    const draft = this.draftCategories();
    const saved = this.savedCategories();
    return (
      draft.length !== saved.length ||
      draft.some((category, index) => {
        const original = saved[index];
        return (
          !original ||
          category.id !== original.id ||
          normalizeCategoryName(category.name) !== normalizeCategoryName(original.name) ||
          this.categoryBackgroundEnabled(category) !== this.categoryBackgroundEnabled(original) ||
          this.categoryBorderEnabled(category) !== this.categoryBorderEnabled(original) ||
          normalizeColor(this.categoryBackground(category)) !==
            normalizeColor(this.categoryBackground(original)) ||
          normalizeColor(this.categoryBorder(category)) !==
            normalizeColor(this.categoryBorder(original))
        );
      })
    );
  });

  readonly rows = computed<CategoryGraphRow[]>(() => {
    const categories = this.draftCategories();
    const columns = this.columns();
    const rows: CategoryGraphRow[] = [];
    for (let start = 0; start < categories.length; start += columns) {
      const index = start / columns;
      rows.push({
        index,
        items: categories.slice(start, start + columns),
        hasConnector: start + columns < categories.length,
      });
    }
    return rows;
  });

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const largeQuery = window.matchMedia('(min-width: 1024px)');
      const extraLargeQuery = window.matchMedia('(min-width: 1280px)');
      const updateColumns = (): void => {
        this.columns.set(extraLargeQuery.matches ? 4 : largeQuery.matches ? 3 : 2);
      };
      updateColumns();
      largeQuery.addEventListener('change', updateColumns);
      extraLargeQuery.addEventListener('change', updateColumns);
      this.destroyRef.onDestroy(() => {
        largeQuery.removeEventListener('change', updateColumns);
        extraLargeQuery.removeEventListener('change', updateColumns);
      });
    }
  }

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
      this.shopStore.load();
    }
  }

  categoryBackgroundEnabled(category: Category): boolean {
    return category.backgroundColorEnabled ?? true;
  }

  categoryBorderEnabled(category: Category): boolean {
    return category.borderColorEnabled ?? true;
  }

  storedBackground(category: Category): string {
    return category.backgroundColor ?? DEFAULT_CATEGORY_BACKGROUND;
  }

  storedBorder(category: Category): string {
    return category.borderColor ?? this.defaultBorderColor();
  }

  categoryBackground(category: Category): string {
    return this.categoryBackgroundEnabled(category)
      ? this.storedBackground(category)
      : DEFAULT_APP_BACKGROUND;
  }

  categoryBorder(category: Category): string {
    return this.categoryBorderEnabled(category)
      ? this.storedBorder(category)
      : DEFAULT_APP_BACKGROUND;
  }

  categoryTextColor(category: Category): string {
    return pickReadableText(this.categoryBackground(category));
  }

  updateCategoryColor(category: Category, field: CategoryColorField, event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    this.draftCategories.update((categories) =>
      categories.map((candidate) =>
        candidate.id === category.id ? { ...candidate, [field]: value } : candidate,
      ),
    );
    this.successNotice.set(null);
    this.actionError.set(null);
  }

  updateCategoryColorEnabled(
    category: Category,
    field: CategoryColorField,
    event: Event,
  ): void {
    const enabledField = this.enabledField(field);
    const enabled = (event.target as HTMLInputElement).checked;
    this.draftCategories.update((categories) =>
      categories.map((candidate) =>
        candidate.id === category.id ? { ...candidate, [enabledField]: enabled } : candidate,
      ),
    );
    this.successNotice.set(null);
    this.actionError.set(null);
  }

  restoreCategoryColors(category: Category): void {
    this.draftCategories.update((categories) =>
      categories.map((candidate) =>
        candidate.id === category.id
          ? {
              ...candidate,
              backgroundColor: DEFAULT_CATEGORY_BACKGROUND,
              borderColor: this.defaultBorderColor(),
              backgroundColorEnabled: true,
              borderColorEnabled: true,
            }
          : candidate,
      ),
    );
    this.successNotice.set(null);
    this.actionError.set(null);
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

    const name = normalizeCategoryName(this.createForm.controls.name.value);
    const existing = this.draftCategories().some((category) =>
      categoryNamesEqual(category.name, name),
    );
    this.createForm.reset({ name: '' });

    if (existing) {
      this.successNotice.set('Esa categoría ya existía y se muestra en el grafo.');
      return;
    }

    this.draftCategories.update((categories) => [
      ...categories,
      {
        id: this.nextLocalCategoryId(),
        name,
        order: categories.length + 1,
        backgroundColor: DEFAULT_CATEGORY_BACKGROUND,
        borderColor: this.defaultBorderColor(),
        backgroundColorEnabled: true,
        borderColorEnabled: true,
      },
    ]);
    this.successNotice.set('Categoría agregada. Guardá los cambios para confirmarla.');
  }

  requestEdit(category: Category): void {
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

    const name = normalizeCategoryName(this.editForm.controls.name.value);
    const hasConflict = this.draftCategories().some(
      (candidate) =>
        candidate.id !== category.id && categoryNamesEqual(candidate.name, name),
    );
    if (hasConflict) {
      this.editError.set('Ya tenés una categoría con ese nombre.');
      return;
    }

    this.draftCategories.update((categories) =>
      categories.map((candidate) =>
        candidate.id === category.id ? { ...candidate, name } : candidate,
      ),
    );
    this.cancelEdit();
  }

  isEditing(category: Category): boolean {
    return this.editingId() === category.id;
  }

  isDragging(category: Category): boolean {
    return this.draggedId() === category.id;
  }

  isDragOver(category: Category): boolean {
    return this.dragOverId() === category.id;
  }

  startDrag(event: DragEvent, category: Category): void {
    if (this.isEditing(category)) {
      event.preventDefault();
      return;
    }
    this.draggedId.set(category.id);
    this.successNotice.set(null);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', category.id);
    }
  }

  dragOver(event: DragEvent, category: Category): void {
    if (!this.draggedId() || this.draggedId() === category.id) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    this.dragOverId.set(category.id);
  }

  dragLeave(category: Category): void {
    if (this.dragOverId() === category.id) {
      this.dragOverId.set(null);
    }
  }

  drop(event: DragEvent, target: Category): void {
    event.preventDefault();
    const draggedId = this.draggedId() ?? event.dataTransfer?.getData('text/plain') ?? null;
    this.dragOverId.set(null);
    this.draggedId.set(null);
    if (!draggedId || draggedId === target.id) {
      return;
    }
    this.moveCategory(draggedId, target.id);
  }

  endDrag(): void {
    this.draggedId.set(null);
    this.dragOverId.set(null);
  }

  moveCategory(draggedId: string, targetId: string): void {
    this.draftCategories.update((categories) => {
      const from = categories.findIndex((category) => category.id === draggedId);
      const to = categories.findIndex((category) => category.id === targetId);
      if (from === -1 || to === -1 || from === to) {
        return categories;
      }
      const next = [...categories];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next.map((category, index) => ({ ...category, order: index + 1 }));
    });
    this.successNotice.set(null);
    this.actionError.set(null);
  }

  saveCategories(): void {
    if (!this.isDirty() || this.store.saving()) {
      return;
    }
    this.successNotice.set(null);
    this.actionError.set(null);
    const payload: CategoryOrderItem[] = this.draftCategories().map((category, index) => ({
      id: category.id.startsWith(LOCAL_CATEGORY_ID_PREFIX) ? null : category.id,
      name: normalizeCategoryName(category.name),
      order: index + 1,
      backgroundColor: this.storedBackground(category),
      borderColor: this.storedBorder(category),
      backgroundColorEnabled: this.categoryBackgroundEnabled(category),
      borderColorEnabled: this.categoryBorderEnabled(category),
    }));

    this.store.saveOrder(payload).subscribe({
      next: () => {
        this.cancelEdit();
        this.successNotice.set('Categorías guardadas correctamente.');
      },
      error: () => {
        this.actionError.set('No pudimos guardar las categorías. Intentá de nuevo.');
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
    if (!category) {
      return;
    }

    this.pendingDelete.set(null);
    this.successNotice.set(null);
    this.actionError.set(null);
    this.draftCategories.update((categories) =>
      categories
        .filter((candidate) => candidate.id !== category.id)
        .map((candidate, index) => ({ ...candidate, order: index + 1 })),
    );
    if (this.editingId() === category.id) {
      this.cancelEdit();
    }
    this.successNotice.set('Categoría eliminada. Guardá los cambios para confirmarla.');
  }

  private nextLocalCategoryId(): string {
    this.localCategorySequence += 1;
    return `${LOCAL_CATEGORY_ID_PREFIX}${this.localCategorySequence}`;
  }

  private enabledField(field: CategoryColorField): CategoryColorEnabledField {
    return field === 'backgroundColor' ? 'backgroundColorEnabled' : 'borderColorEnabled';
  }
}
