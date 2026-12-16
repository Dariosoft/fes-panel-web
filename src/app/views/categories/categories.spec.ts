import { Signal, WritableSignal, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Category } from '../../core/models/category';
import { CategoriesStore } from '../../core/services/categories/categories-store';
import { Session } from '../../core/services/session/session';
import { sortCategoriesByName } from '../../core/utils/category-name';
import { CategoriesView } from './categories';

describe('CategoriesView', () => {
  let fixture: ComponentFixture<CategoriesView>;
  let authenticated: boolean;
  let enterWithGoogle: ReturnType<typeof vi.fn>;
  let categoriesSignal: WritableSignal<Category[]>;
  let loadingSignal: WritableSignal<boolean>;
  let loadErrorSignal: WritableSignal<string | null>;
  let creatingSignal: WritableSignal<boolean>;
  let updatingIdSignal: WritableSignal<string | null>;
  let deletingIdSignal: WritableSignal<string | null>;
  let store: {
    sortedCategories: Signal<readonly Category[]>;
    loading: Signal<boolean>;
    loadError: Signal<string | null>;
    creating: Signal<boolean>;
    updatingId: Signal<string | null>;
    deletingId: Signal<string | null>;
    load: ReturnType<typeof vi.fn>;
    retry: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    rename: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
  };

  const configure = async (): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Session,
          useValue: { authenticated: () => authenticated, enterWithGoogle },
        },
        { provide: CategoriesStore, useValue: store },
      ],
    });
    fixture = TestBed.createComponent(CategoriesView);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const text = (): string => fixture.nativeElement.textContent as string;

  const findButton = (label: string): HTMLButtonElement => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const found = buttons.find(
      (button) =>
        button.textContent?.trim() === label || button.getAttribute('aria-label') === label,
    );
    if (!found) {
      throw new Error(`No se encontró el botón ${label}`);
    }
    return found;
  };

  const findDialogButton = (label: string): HTMLButtonElement => {
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    const buttons = Array.from(dialog.querySelectorAll('button')) as HTMLButtonElement[];
    const found = buttons.find((button) => button.textContent?.trim() === label);
    if (!found) {
      throw new Error(`No se encontró el botón ${label} en el diálogo`);
    }
    return found;
  };

  const submitCreate = async (name: string): Promise<void> => {
    fixture.componentInstance.createForm.controls.name.setValue(name);
    fixture.componentInstance.submitCreate();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const openEdit = (category: Category): void => {
    fixture.componentInstance.requestEdit(category);
    fixture.detectChanges();
  };

  const submitEdit = async (category: Category, name: string): Promise<void> => {
    fixture.componentInstance.editForm.controls.name.setValue(name);
    fixture.componentInstance.submitEdit(category);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => {
    authenticated = true;
    enterWithGoogle = vi.fn();
    categoriesSignal = signal<Category[]>([]);
    loadingSignal = signal(false);
    loadErrorSignal = signal<string | null>(null);
    creatingSignal = signal(false);
    updatingIdSignal = signal<string | null>(null);
    deletingIdSignal = signal<string | null>(null);
    store = {
      sortedCategories: computed(() => sortCategoriesByName(categoriesSignal())),
      loading: loadingSignal.asReadonly(),
      loadError: loadErrorSignal.asReadonly(),
      creating: creatingSignal.asReadonly(),
      updatingId: updatingIdSignal.asReadonly(),
      deletingId: deletingIdSignal.asReadonly(),
      load: vi.fn(),
      retry: vi.fn(),
      create: vi.fn((name: string) => {
        const category: Category = { id: `new-${name}`, name };
        categoriesSignal.update((categories) => [...categories, category]);
        return of(category);
      }),
      rename: vi.fn((id: string, name: string) => {
        const category: Category = { id, name };
        categoriesSignal.update((categories) =>
          categories.map((candidate) => (candidate.id === id ? category : candidate)),
        );
        return of(category);
      }),
      remove: vi.fn((id: string) => {
        categoriesSignal.update((categories) =>
          categories.filter((candidate) => candidate.id !== id),
        );
        return of(undefined);
      }),
    };
  });

  it('requires a session without rendering management or requesting the API', async () => {
    authenticated = false;
    await configure();

    expect(store.load).not.toHaveBeenCalled();
    expect(text()).toContain('Iniciá sesión para gestionar tus categorías.');
    expect(fixture.nativeElement.querySelector('#category-create-name')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-floating-menu')).toBeNull();

    findButton('Entrar con Google').click();
    expect(enterWithGoogle).toHaveBeenCalled();
  });

  it('loads categories on init and shows an accessible loading state', async () => {
    loadingSignal.set(true);
    await configure();

    expect(store.load).toHaveBeenCalled();
    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent).toContain('Cargando categorías…');
    expect(status.getAttribute('aria-busy')).toBe('true');
  });

  it('shows a load error and retries on demand', async () => {
    loadErrorSignal.set('No pudimos cargar tus categorías. Intentá de nuevo.');
    await configure();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('No pudimos cargar tus categorías.');
    findButton('Reintentar').click();
    expect(store.retry).toHaveBeenCalled();
  });

  it('shows an empty state that offers creating the first category and focuses the form', async () => {
    await configure();

    expect(text()).toContain('Todavía no tenés categorías.');
    const input = fixture.nativeElement.querySelector('#category-create-name') as HTMLInputElement;
    const focusSpy = vi.spyOn(input, 'focus');
    findButton('Crear la primera').click();
    expect(focusSpy).toHaveBeenCalled();
  });

  it('keeps the primary create action responsive without duplicating it between header and mobile', async () => {
    await configure();

    const actions = fixture.nativeElement.querySelector('[pageActions]') as HTMLElement;
    expect(actions.className).toContain('sm:flex');
    expect(actions.className).toContain('hidden');
    const floating = fixture.nativeElement.querySelector('app-floating-menu') as HTMLElement;
    expect(floating.className).toContain('sm:hidden');
    const input = fixture.nativeElement.querySelector('#category-create-name') as HTMLInputElement;
    const focusSpy = vi.spyOn(input, 'focus');
    findButton('Nueva categoría').click();
    expect(focusSpy).toHaveBeenCalled();
  });

  it('renders each category as an expanded collapsible group by default', async () => {
    categoriesSignal.set([
      { id: 'c2', name: 'Termos' },
      { id: 'c1', name: 'mates' },
    ]);
    await configure();

    const headers = Array.from(
      fixture.nativeElement.querySelectorAll('button[id^="category-header-"]'),
    ) as HTMLButtonElement[];
    expect(headers.map((header) => header.textContent?.trim())).toEqual(['mates', 'Termos']);
    headers.forEach((header) => {
      expect(header.getAttribute('aria-expanded')).toBe('true');
      const panelId = header.getAttribute('aria-controls');
      const panel = fixture.nativeElement.querySelector(`#${panelId}`) as HTMLElement;
      expect(panel).not.toBeNull();
      expect(panel.hasAttribute('hidden')).toBe(false);
      expect(panel.hasAttribute('inert')).toBe(false);
    });
    expect(headers.every((header) => header.tagName === 'BUTTON')).toBe(true);
    expect(headers.every((header) => header.getAttribute('type') === 'button')).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('[aria-label="Editar categoría"]')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('[aria-label="Eliminar categoría"]')).toHaveLength(2);
  });

  it('toggles a single category group without affecting the others', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates' },
      { id: 'c2', name: 'Termos' },
    ]);
    await configure();

    const headers = Array.from(
      fixture.nativeElement.querySelectorAll('button[id^="category-header-"]'),
    ) as HTMLButtonElement[];
    headers[0].click();
    fixture.detectChanges();

    expect(headers[0].getAttribute('aria-expanded')).toBe('false');
    const firstPanel = fixture.nativeElement.querySelector(
      `#${headers[0].getAttribute('aria-controls')}`,
    ) as HTMLElement;
    expect(firstPanel.hasAttribute('hidden')).toBe(true);
    expect(firstPanel.hasAttribute('inert')).toBe(true);
    expect(headers[1].getAttribute('aria-expanded')).toBe('true');

    headers[0].click();
    fixture.detectChanges();
    expect(headers[0].getAttribute('aria-expanded')).toBe('true');
  });

  it('rejects blank category names without calling the store', async () => {
    await configure();

    await submitCreate('   ');

    expect(store.create).not.toHaveBeenCalled();
    expect(text()).toContain('Ingresá un nombre para la categoría.');
  });

  it('rejects category names longer than 30 characters after trimming', async () => {
    await configure();

    await submitCreate(`  ${'a'.repeat(31)}  `);

    expect(store.create).not.toHaveBeenCalled();
    expect(text()).toContain('El nombre no puede superar los 30 caracteres.');
  });

  it('creates a trimmed category, clears the field and confirms', async () => {
    await configure();

    await submitCreate('  Mates  ');

    expect(store.create).toHaveBeenCalledWith('Mates');
    expect(fixture.componentInstance.createForm.controls.name.value).toBe('');
    expect(text()).toContain('Categoría creada correctamente.');
    expect(text()).toContain('Mates');
  });

  it('reuses an existing category ignoring case without duplicating it', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    store.create = vi.fn(() => of({ id: 'c1', name: 'Mates' }));
    await configure();

    await submitCreate('MATES');

    expect(store.create).toHaveBeenCalledWith('MATES');
    expect(text()).toContain('Esa categoría ya existía');
    expect(fixture.nativeElement.querySelectorAll('button[id^="category-header-"]')).toHaveLength(1);
  });

  it('expands a reused category group after creating it', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    store.create = vi.fn(() => of({ id: 'c1', name: 'Mates' }));
    await configure();

    const header = fixture.nativeElement.querySelector(
      'button[id^="category-header-"]',
    ) as HTMLButtonElement;
    header.click();
    fixture.detectChanges();
    expect(header.getAttribute('aria-expanded')).toBe('false');

    await submitCreate('mates');

    expect(header.getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps the typed name and shows an error when creation fails', async () => {
    store.create = vi.fn(() => throwError(() => new Error('boom')));
    await configure();

    await submitCreate('Mates');

    expect(fixture.componentInstance.createForm.controls.name.value).toBe('Mates');
    expect(text()).toContain('No pudimos crear la categoría. Intentá de nuevo.');
  });

  it('blocks duplicate creation while a create is in progress', async () => {
    creatingSignal.set(true);
    await configure();

    fixture.componentInstance.createForm.controls.name.setValue('Mates');
    fixture.componentInstance.submitCreate();
    fixture.detectChanges();

    expect(store.create).not.toHaveBeenCalled();
    const button = findButton('Creando…');
    expect(button.disabled).toBe(true);
  });

  it('opens inline editing with the current name and cancels without sending', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    await configure();

    findButton('Editar categoría').click();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector(
      '#category-edit-name-c1',
    ) as HTMLInputElement;
    expect(input.value).toBe('Mates');

    input.value = 'Termos';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    findButton('Cancelar').click();
    fixture.detectChanges();

    expect(store.rename).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#category-edit-name-c1')).toBeNull();
  });

  it('renames a category with a trimmed name, updates the list and confirms', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates' },
      { id: 'c2', name: 'Termos' },
    ]);
    await configure();
    const category = categoriesSignal()[0];

    openEdit(category);
    await submitEdit(category, '  Zapatos  ');

    expect(store.rename).toHaveBeenCalledWith('c1', 'Zapatos');
    expect(text()).toContain('Categoría actualizada correctamente.');
    expect(fixture.nativeElement.querySelector('#category-edit-name-c1')).toBeNull();
    const names = Array.from(
      fixture.nativeElement.querySelectorAll('button[id^="category-header-"]'),
    ).map((header) => (header as HTMLElement).textContent?.trim());
    expect(names).toEqual(['Termos', 'Zapatos']);
  });

  it('rejects renaming to another existing category ignoring case without sending', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates' },
      { id: 'c2', name: 'Termos' },
    ]);
    await configure();
    const category = categoriesSignal()[0];

    openEdit(category);
    await submitEdit(category, 'TERMOS');

    expect(store.rename).not.toHaveBeenCalled();
    expect(text()).toContain('Ya tenés una categoría con ese nombre.');
    expect(fixture.componentInstance.editForm.controls.name.value).toBe('TERMOS');
  });

  it('keeps the edited name and shows an error when renaming fails', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    store.rename = vi.fn(() => throwError(() => new Error('boom')));
    await configure();
    const category = categoriesSignal()[0];

    openEdit(category);
    await submitEdit(category, 'Zapatos');

    expect(fixture.componentInstance.editForm.controls.name.value).toBe('Zapatos');
    expect(text()).toContain('No pudimos actualizar la categoría. Intentá de nuevo.');
  });

  it('blocks duplicate edits while updating the same category', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    updatingIdSignal.set('c1');
    await configure();
    const category = categoriesSignal()[0];

    openEdit(category);
    fixture.componentInstance.editForm.controls.name.setValue('Zapatos');
    fixture.componentInstance.submitEdit(category);
    fixture.detectChanges();

    expect(store.rename).not.toHaveBeenCalled();
    expect(findButton('Guardando…').disabled).toBe(true);
  });

  it('expands a collapsed group when editing it', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    await configure();
    const category = categoriesSignal()[0];
    fixture.componentInstance.toggleCategory('c1');
    fixture.detectChanges();

    openEdit(category);

    expect(fixture.componentInstance.isCollapsed('c1')).toBe(false);
  });

  it('asks for confirmation before deleting and warns that products may lose their category', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    await configure();

    findButton('Eliminar categoría').click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Eliminar categoría');
    expect(dialog.textContent).toContain('pueden quedar sin categoría');
    findDialogButton('Cancelar').click();
    fixture.detectChanges();

    expect(store.remove).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('closes the delete confirmation with Escape without deleting', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    await configure();

    findButton('Eliminar categoría').click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(store.remove).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('deletes a category after confirmation and shows a confirmation message', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates' },
      { id: 'c2', name: 'Termos' },
    ]);
    await configure();

    const deleteButtons = fixture.nativeElement.querySelectorAll(
      '[aria-label="Eliminar categoría"]',
    ) as NodeListOf<HTMLButtonElement>;
    deleteButtons[0].click();
    fixture.detectChanges();
    findDialogButton('Eliminar').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(store.remove).toHaveBeenCalledWith('c1');
    expect(text()).toContain('Categoría eliminada correctamente.');
    expect(text()).not.toContain('Mates');
  });

  it('keeps the category and shows an error when deletion fails', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    store.remove = vi.fn(() => throwError(() => new Error('boom')));
    await configure();

    findButton('Eliminar categoría').click();
    fixture.detectChanges();
    findDialogButton('Eliminar').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(text()).toContain('No pudimos eliminar la categoría. Intentá de nuevo.');
    expect(text()).toContain('Mates');
  });

  it('blocks deleting a category while a deletion is in progress', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates' }]);
    deletingIdSignal.set('c1');
    await configure();

    const deleteButton = findButton('Eliminar categoría');
    expect(deleteButton.disabled).toBe(true);
  });
});
