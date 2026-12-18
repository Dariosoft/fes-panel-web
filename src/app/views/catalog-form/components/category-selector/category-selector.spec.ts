import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Category } from '../../../../core/models/category';
import { CategorySelector } from './category-selector';

describe('CategorySelector', () => {
  let fixture: ComponentFixture<CategorySelector>;

  const categories: Category[] = [
    { id: 'c4', name: 'Zapatos' },
    { id: 'c1', name: 'Mates' },
    { id: 'c3', name: 'mochila' },
    { id: 'c2', name: 'Mates imperiales' },
  ];

  const configure = (): void => {
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(CategorySelector);
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();
  };

  const combobox = (): HTMLInputElement =>
    fixture.nativeElement.querySelector('[role="combobox"]') as HTMLInputElement;

  const listbox = (): HTMLElement | null =>
    fixture.nativeElement.querySelector('[role="listbox"]') as HTMLElement | null;

  const options = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('[role="option"]')) as HTMLButtonElement[];

  const focus = (): void => {
    combobox().dispatchEvent(new Event('focus'));
    fixture.detectChanges();
  };

  const type = (value: string): void => {
    const input = combobox();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const keydown = (key: string): void => {
    combobox().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
  };

  it('suggests categories by containment ignoring case and outer spaces in A-Z order', () => {
    configure();
    focus();

    expect(options().map((option) => option.textContent?.trim())).toEqual([
      'Mates',
      'Mates imperiales',
      'mochila',
      'Zapatos',
    ]);

    type('  mat  ');

    expect(options().map((option) => option.textContent?.trim())).toEqual([
      'Mates',
      'Mates imperiales',
    ]);
  });

  it('labels the category field as optional', () => {
    configure();

    const label = fixture.nativeElement.querySelector('label') as HTMLLabelElement;
    expect(label.textContent).toContain('Categoría');
    expect(label.textContent).toContain('(opcional)');
    const helper = label.querySelector('span');
    expect(helper?.className).toContain('text-muted-foreground');
  });

  it('exposes combobox and listbox ARIA attributes', () => {
    configure();
    const input = combobox();

    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-autocomplete')).toBe('list');
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.getAttribute('aria-controls')).toBe('category-selector-listbox');

    focus();

    expect(input.getAttribute('aria-expanded')).toBe('true');
    const box = listbox();
    expect(box?.getAttribute('role')).toBe('listbox');
    expect(box?.getAttribute('aria-label')).toBe('Sugerencias de categoría');
    const firstOption = options()[0];
    expect(firstOption.getAttribute('role')).toBe('option');
    expect(firstOption.getAttribute('aria-selected')).toBe('false');
    expect(firstOption.getAttribute('tabindex')).toBe('-1');
  });

  it('navigates suggestions with arrow keys and confirms the active option with Enter', () => {
    configure();
    const selected: Category[] = [];
    fixture.componentInstance.categorySelected.subscribe((category) => selected.push(category));
    focus();

    keydown('ArrowDown');
    expect(combobox().getAttribute('aria-activedescendant')).toBe(
      options()[0].id,
    );
    keydown('ArrowDown');
    expect(combobox().getAttribute('aria-activedescendant')).toBe(
      options()[1].id,
    );
    keydown('ArrowUp');
    expect(combobox().getAttribute('aria-activedescendant')).toBe(
      options()[0].id,
    );
    keydown('Enter');

    expect(selected).toEqual([categories[1]]);
    expect(combobox().getAttribute('aria-expanded')).toBe('false');
    expect(listbox()).toBeNull();
  });

  it('closes the suggestions with Escape without losing the typed text', () => {
    configure();
    focus();
    type('mat');
    expect(listbox()).not.toBeNull();

    keydown('Escape');

    expect(listbox()).toBeNull();
    expect(combobox().value).toBe('mat');
  });

  it('marks the selected category and emits the selection on click', () => {
    configure();
    const selected: Category[] = [];
    fixture.componentInstance.categorySelected.subscribe((category) => selected.push(category));
    fixture.componentRef.setInput('selectedCategory', categories[1]);
    fixture.componentRef.setInput('query', 'Mates');
    fixture.detectChanges();
    focus();

    const selectedOptions = options().filter(
      (option) => option.getAttribute('aria-selected') === 'true',
    );
    expect(selectedOptions.map((option) => option.textContent?.trim())).toEqual(['Mates']);
    expect(combobox().getAttribute('aria-activedescendant')).toBeNull();

    options()[0].click();
    fixture.detectChanges();

    expect(selected).toEqual([categories[1]]);
    expect(listbox()).toBeNull();
  });

  it('emits typed text so it can be used as a new category', () => {
    configure();
    const queries: string[] = [];
    fixture.componentInstance.queryChange.subscribe((value) => queries.push(value));
    focus();

    type('Nueva categoría');

    expect(queries).toEqual(['Nueva categoría']);
  });

  it('offers an accessible clear control that clears the query and selection', () => {
    configure();
    const queries: string[] = [];
    let cleared = 0;
    fixture.componentInstance.queryChange.subscribe((value) => queries.push(value));
    fixture.componentInstance.selectionCleared.subscribe(() => (cleared += 1));
    fixture.componentRef.setInput('query', 'Mates');
    fixture.componentRef.setInput('selectedCategory', categories[1]);
    fixture.detectChanges();

    const clearButton = fixture.nativeElement.querySelector(
      '[aria-label="Limpiar categoría"]',
    ) as HTMLButtonElement;
    expect(clearButton).not.toBeNull();
    expect(clearButton.title).toBe('Limpiar categoría');

    clearButton.click();
    fixture.detectChanges();

    expect(queries).toEqual(['']);
    expect(cleared).toBe(1);
  });

  it('hides the clear control when there is no query or selection', () => {
    configure();

    expect(fixture.nativeElement.querySelector('[aria-label="Limpiar categoría"]')).toBeNull();
  });

  it('shows loading state without opening suggestions', () => {
    configure();
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    focus();

    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent).toContain('Cargando categorías…');
    expect(status.getAttribute('aria-busy')).toBe('true');
    expect(combobox().getAttribute('aria-expanded')).toBe('false');
    expect(listbox()).toBeNull();
  });

  it('shows an error in Spanish and emits retry', () => {
    configure();
    let retried = 0;
    fixture.componentInstance.retry.subscribe(() => (retried += 1));
    fixture.componentRef.setInput('error', 'No pudimos cargar tus categorías. Intentá de nuevo.');
    fixture.detectChanges();
    focus();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('No pudimos cargar tus categorías.');
    expect(listbox()).toBeNull();

    const retryButton = Array.from(alert.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Reintentar',
    ) as HTMLButtonElement;
    retryButton.click();

    expect(retried).toBe(1);
  });

  it('respects the disabled state', () => {
    configure();
    fixture.componentRef.setInput('disabled', true);
    fixture.componentRef.setInput('query', 'Mates');
    fixture.detectChanges();

    focus();
    keydown('ArrowDown');

    expect(combobox().disabled).toBe(true);
    expect(combobox().getAttribute('aria-expanded')).toBe('false');
    expect(
      (fixture.nativeElement.querySelector('[aria-label="Limpiar categoría"]') as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
