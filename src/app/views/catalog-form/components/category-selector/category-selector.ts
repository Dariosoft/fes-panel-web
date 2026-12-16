import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';
import { Category } from '../../../../core/models/category';
import { matchesCategoryName, sortCategoriesByName } from '../../../../core/utils/category-name';

@Component({
  selector: 'app-category-selector',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './category-selector.html',
  host: {
    '(focusout)': 'onFocusOut($event)',
  },
})
export class CategorySelector {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly categories = input<readonly Category[]>([]);
  readonly query = input('');
  readonly selectedCategory = input<Category | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly disabled = input(false);

  readonly queryChange = output<string>();
  readonly categorySelected = output<Category>();
  readonly selectionCleared = output<void>();
  readonly retry = output<void>();

  readonly clearIcon = X;
  readonly listboxId = 'category-selector-listbox';
  readonly inputId = 'category-selector-input';

  readonly open = signal(false);
  readonly activeIndex = signal(-1);
  readonly draftQuery = linkedSignal(() => this.query());

  private readonly inputElement =
    viewChild<ElementRef<HTMLInputElement>>('comboboxInput');

  readonly suggestions = computed(() => {
    const term = this.draftQuery();
    return sortCategoriesByName(
      this.categories().filter((category) => matchesCategoryName(category.name, term)),
    );
  });

  readonly isExpanded = computed(
    () => this.open() && !this.loading() && !this.error(),
  );

  readonly canClear = computed(
    () => this.draftQuery().trim().length > 0 || this.selectedCategory() !== null,
  );

  readonly activeOptionId = computed(() => {
    const suggestions = this.suggestions();
    const index = this.activeIndex();
    if (!this.isExpanded() || index < 0 || index >= suggestions.length) {
      return null;
    }
    return this.optionId(suggestions[index].id);
  });

  onFocus(): void {
    if (this.disabled()) {
      return;
    }
    this.open.set(true);
  }

  onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.open.set(true);
    this.activeIndex.set(-1);
    this.draftQuery.set(value);
    this.queryChange.emit(value);
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.moveActive(1);
        return;
      case 'ArrowUp':
        event.preventDefault();
        this.moveActive(-1);
        return;
      case 'Enter':
        this.confirmActive(event);
        return;
      case 'Escape':
        if (this.isExpanded()) {
          event.preventDefault();
          this.closeList();
        }
    }
  }

  selectCategory(category: Category): void {
    if (this.disabled()) {
      return;
    }
    this.draftQuery.set(category.name);
    this.categorySelected.emit(category);
    this.closeList();
  }

  clear(): void {
    if (this.disabled()) {
      return;
    }
    this.draftQuery.set('');
    this.queryChange.emit('');
    this.selectionCleared.emit();
    this.closeList();
    this.inputElement()?.nativeElement.focus();
  }

  requestRetry(): void {
    this.retry.emit();
  }

  isSelected(category: Category): boolean {
    return this.selectedCategory()?.id === category.id;
  }

  optionId(categoryId: string): string {
    return `${this.listboxId}-option-${categoryId}`;
  }

  onFocusOut(event: FocusEvent): void {
    const nextTarget = event.relatedTarget as Node | null;
    if (!nextTarget || !this.host.nativeElement.contains(nextTarget)) {
      this.closeList();
    }
  }

  private moveActive(step: number): void {
    const suggestions = this.suggestions();
    if (suggestions.length === 0) {
      return;
    }

    this.open.set(true);
    const current = this.activeIndex();
    if (step > 0) {
      this.activeIndex.set(current < 0 || current >= suggestions.length - 1 ? 0 : current + 1);
      return;
    }
    this.activeIndex.set(current <= 0 ? suggestions.length - 1 : current - 1);
  }

  private confirmActive(event: KeyboardEvent): void {
    if (!this.isExpanded()) {
      return;
    }

    const suggestions = this.suggestions();
    const index = this.activeIndex();
    if (index < 0 || index >= suggestions.length) {
      return;
    }

    event.preventDefault();
    this.selectCategory(suggestions[index]);
  }

  private closeList(): void {
    this.open.set(false);
    this.activeIndex.set(-1);
  }
}
