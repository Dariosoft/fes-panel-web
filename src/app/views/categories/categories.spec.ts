import { Signal, WritableSignal, computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { DEFAULT_SHOP_THEME } from '../../core/constants/shop-theme';
import { Category, CategoryOrderItem } from '../../core/models/category';
import { Shop } from '../../core/models/shop';
import { CategoriesStore } from '../../core/services/categories/categories-store';
import { Session } from '../../core/services/session/session';
import { ShopStore } from '../../core/services/shop/shop-store';
import { sortCategoriesByOrder } from '../../core/utils/category-name';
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
  let savingSignal: WritableSignal<boolean>;
  let deletingIdSignal: WritableSignal<string | null>;
  let shopSignal: WritableSignal<Shop | null>;
  let shopLoad: ReturnType<typeof vi.fn>;
  let store: {
    sortedCategories: Signal<readonly Category[]>;
    orderedCategories: Signal<readonly Category[]>;
    loading: Signal<boolean>;
    loadError: Signal<string | null>;
    creating: Signal<boolean>;
    updatingId: Signal<string | null>;
    saving: Signal<boolean>;
    deletingId: Signal<string | null>;
    load: ReturnType<typeof vi.fn>;
    retry: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    rename: ReturnType<typeof vi.fn>;
    saveOrder: ReturnType<typeof vi.fn>;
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
        {
          provide: ShopStore,
          useValue: { shop: shopSignal.asReadonly(), load: shopLoad },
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

  const nodeElements = (): HTMLElement[] =>
    Array.from(
      fixture.nativeElement.querySelectorAll('[aria-label^="Categoría "]'),
    ) as HTMLElement[];

  const findNode = (name: string): HTMLElement | undefined =>
    nodeElements().find((node) => node.getAttribute('aria-label') === `Categoría ${name}`);

  const submitCreate = async (name: string): Promise<void> => {
    fixture.componentInstance.createForm.controls.name.setValue(name);
    fixture.componentInstance.submitCreate();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const submitEdit = (category: Category, name: string): void => {
    fixture.componentInstance.editForm.controls.name.setValue(name);
    fixture.componentInstance.submitEdit(category);
    fixture.detectChanges();
  };

  const drag = (
    action:
      | 'startDrag'
      | 'dragOver'
      | 'dragLeave'
      | 'drop',
    category: Category,
    draggedId = category.id,
  ): DragEvent => {
    const dataTransfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: vi.fn(),
      getData: vi.fn(() => draggedId),
    };
    const event = {
      preventDefault: vi.fn(),
      dataTransfer,
    } as unknown as DragEvent;
    switch (action) {
      case 'startDrag':
        fixture.componentInstance.startDrag(event, category);
        break;
      case 'dragOver':
        fixture.componentInstance.dragOver(event, category);
        break;
      case 'dragLeave':
        fixture.componentInstance.dragLeave(category);
        break;
      case 'drop':
        fixture.componentInstance.drop(event, category);
        break;
    }
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    authenticated = true;
    enterWithGoogle = vi.fn();
    categoriesSignal = signal<Category[]>([]);
    loadingSignal = signal(false);
    loadErrorSignal = signal<string | null>(null);
    creatingSignal = signal(false);
    updatingIdSignal = signal<string | null>(null);
    savingSignal = signal(false);
    deletingIdSignal = signal<string | null>(null);
    shopSignal = signal<Shop | null>({
      name: 'Mi tienda',
      description: null,
      theme: DEFAULT_SHOP_THEME,
      logoUrl: null,
    });
    shopLoad = vi.fn();
    store = {
      sortedCategories: computed(() => sortCategoriesByOrder(categoriesSignal())),
      orderedCategories: computed(() => sortCategoriesByOrder(categoriesSignal())),
      loading: loadingSignal.asReadonly(),
      loadError: loadErrorSignal.asReadonly(),
      creating: creatingSignal.asReadonly(),
      updatingId: updatingIdSignal.asReadonly(),
      saving: savingSignal.asReadonly(),
      deletingId: deletingIdSignal.asReadonly(),
      load: vi.fn(),
      retry: vi.fn(),
      create: vi.fn((name: string) => {
        const category: Category = {
          id: `new-${name}`,
          name,
          order: categoriesSignal().length + 1,
        };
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
      saveOrder: vi.fn((items: readonly CategoryOrderItem[]) => {
        const saved: Category[] = items.map((category, index) => ({
          id: category.id ?? `saved-${index + 1}`,
          name: category.name,
          order: category.order,
          backgroundColor: category.backgroundColor,
          borderColor: category.borderColor,
          backgroundColorEnabled: category.backgroundColorEnabled,
          borderColorEnabled: category.borderColorEnabled,
        }));
        categoriesSignal.set(saved);
        return of(saved);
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

  it('keeps save as the only header action and styles create as outline', async () => {
    await configure();

    const actions = fixture.nativeElement.querySelector('[pageActions]') as HTMLElement;
    expect(actions.className).toContain('sm:flex');
    expect(actions.className).toContain('hidden');
    expect(actions.querySelectorAll('button')).toHaveLength(1);
    expect(findButton('Guardar categorías').className).toContain('bg-accent');
    expect(findButton('Crear categoría').className).toContain('border-accent');
    expect(fixture.nativeElement.querySelector('app-floating-menu')).toBeNull();
    const footer = fixture.nativeElement.querySelector('[pageFooter]') as HTMLElement;
    const footerButton = footer.querySelector('button') as HTMLButtonElement;
    expect(footer.className).toContain('sm:hidden');
    expect(footerButton.textContent?.trim()).toBe('Guardar categorías');
    expect(footerButton.disabled).toBe(true);
  });

  it('renders categories left to right ordered by their stored order', async () => {
    categoriesSignal.set([
      { id: 'c3', name: 'Juguetes', order: 3 },
      { id: 'c1', name: 'Perfumes', order: 1 },
      { id: 'c5', name: 'Pollos', order: 5 },
      { id: 'c4', name: 'Carnes', order: 4 },
      { id: 'c2', name: 'Almacen', order: 2 },
    ]);
    await configure();

    expect(nodeElements().map((node) => node.getAttribute('aria-label'))).toEqual([
      'Categoría Perfumes',
      'Categoría Almacen',
      'Categoría Juguetes',
      'Categoría Carnes',
      'Categoría Pollos',
    ]);
    expect(fixture.componentInstance.rows().map((row) => row.items.length)).toEqual([2, 2, 1]);
    const nodes = nodeElements();
    nodes.forEach((node) => {
      expect(node.getAttribute('draggable')).toBe('true');
    });
    expect(fixture.nativeElement.querySelectorAll('[aria-label="Editar categoría"]')).toHaveLength(5);
    expect(fixture.nativeElement.querySelectorAll('[aria-label="Eliminar categoría"]')).toHaveLength(5);
  });

  it('previews and restores category colors using the shop frame color as default border', async () => {
    shopSignal.set({
      name: 'Mi tienda',
      description: null,
      theme: { ...DEFAULT_SHOP_THEME, componentBorder: '#123456' },
      logoUrl: null,
    });
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    await configure();

    expect(shopLoad).toHaveBeenCalled();
    const node = findNode('Mates') as HTMLElement;
    const backgroundInput = fixture.nativeElement.querySelector(
      'input[aria-label="Fondo de Mates"]',
    ) as HTMLInputElement;
    const borderInput = fixture.nativeElement.querySelector(
      'input[aria-label="Marcos de Mates"]',
    ) as HTMLInputElement;
    const backgroundCheckbox = fixture.nativeElement.querySelector(
      'input[aria-label="Usar fondo de Mates"]',
    ) as HTMLInputElement;
    const borderCheckbox = fixture.nativeElement.querySelector(
      'input[aria-label="Usar marcos de Mates"]',
    ) as HTMLInputElement;
    expect(backgroundInput.value).toBe('#ffffff');
    expect(borderInput.value).toBe('#123456');
    expect(backgroundCheckbox.checked).toBe(true);
    expect(borderCheckbox.checked).toBe(true);
    expect(node.style.backgroundColor).toBe('rgb(255, 255, 255)');
    expect(node.style.borderColor).toBe('rgb(18, 52, 86)');

    backgroundInput.value = '#abcdef';
    backgroundInput.dispatchEvent(new Event('input'));
    borderInput.value = '#654321';
    borderInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.componentInstance.draftCategories()[0].backgroundColor).toBe('#abcdef');
    expect(fixture.componentInstance.draftCategories()[0].borderColor).toBe('#654321');
    expect(node.style.backgroundColor).toBe('rgb(171, 205, 239)');
    expect(node.style.borderColor).toBe('rgb(101, 67, 33)');
    expect(findButton('Guardar categorías').disabled).toBe(false);

    backgroundCheckbox.checked = false;
    backgroundCheckbox.dispatchEvent(new Event('change'));
    borderCheckbox.checked = false;
    borderCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.componentInstance.draftCategories()[0].backgroundColorEnabled).toBe(false);
    expect(fixture.componentInstance.draftCategories()[0].borderColorEnabled).toBe(false);
    expect(backgroundInput.disabled).toBe(true);
    expect(borderInput.disabled).toBe(true);
    expect(backgroundInput.value).toBe('#efece8');
    expect(borderInput.value).toBe('#efece8');
    expect(node.style.backgroundColor).toBe('rgb(239, 236, 232)');
    expect(node.style.borderColor).toBe('rgb(239, 236, 232)');

    findButton('Restaurar colores').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.draftCategories()[0].backgroundColor).toBe('#ffffff');
    expect(fixture.componentInstance.draftCategories()[0].borderColor).toBe('#123456');
    expect(fixture.componentInstance.draftCategories()[0].backgroundColorEnabled).toBe(true);
    expect(fixture.componentInstance.draftCategories()[0].borderColorEnabled).toBe(true);
    expect(backgroundInput.disabled).toBe(false);
    expect(borderInput.disabled).toBe(false);
    expect(backgroundInput.value).toBe('#ffffff');
    expect(borderInput.value).toBe('#123456');
    expect(node.style.backgroundColor).toBe('rgb(255, 255, 255)');
    expect(node.style.borderColor).toBe('rgb(18, 52, 86)');
    expect(findButton('Guardar categorías').disabled).toBe(true);
  });

  it('saves stored colors together with their disabled flags', async () => {
    categoriesSignal.set([
      {
        id: 'c1',
        name: 'Mates',
        order: 1,
        backgroundColor: '#123456',
        borderColor: '#654321',
      },
    ]);
    await configure();

    const borderCheckbox = fixture.nativeElement.querySelector(
      'input[aria-label="Usar marcos de Mates"]',
    ) as HTMLInputElement;
    borderCheckbox.checked = false;
    borderCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    findButton('Guardar categorías').click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(store.saveOrder).toHaveBeenCalledWith([
      {
        id: 'c1',
        name: 'Mates',
        order: 1,
        backgroundColor: '#123456',
        borderColor: '#654321',
        backgroundColorEnabled: true,
        borderColorEnabled: false,
      },
    ]);
  });

  it('uses three columns on large screens keeping the left-to-right order', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Perfumes', order: 1 },
      { id: 'c2', name: 'Almacen', order: 2 },
      { id: 'c3', name: 'Juguetes', order: 3 },
      { id: 'c4', name: 'Carnes', order: 4 },
      { id: 'c5', name: 'Pollos', order: 5 },
    ]);
    await configure();

    fixture.componentInstance.columns.set(3);
    fixture.detectChanges();

    expect(nodeElements().map((node) => node.getAttribute('aria-label'))).toEqual([
      'Categoría Perfumes',
      'Categoría Almacen',
      'Categoría Juguetes',
      'Categoría Carnes',
      'Categoría Pollos',
    ]);
    expect(fixture.componentInstance.rows().map((row) => row.items.length)).toEqual([3, 2]);
    expect(fixture.componentInstance.rowGridTemplate()).toContain('var(--category-arrow-track)');
  });

  it('uses four columns on extra large screens keeping the left-to-right order', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Perfumes', order: 1 },
      { id: 'c2', name: 'Almacen', order: 2 },
      { id: 'c3', name: 'Juguetes', order: 3 },
      { id: 'c4', name: 'Carnes', order: 4 },
      { id: 'c5', name: 'Pollos', order: 5 },
    ]);
    await configure();

    fixture.componentInstance.columns.set(4);
    fixture.detectChanges();

    expect(fixture.componentInstance.rows().map((row) => row.items.length)).toEqual([4, 1]);
    expect(fixture.componentInstance.rowGridTemplate().match(/var\(--category-arrow-track\)/g)).toHaveLength(3);
  });

  it('renames a category locally without calling the backend and marks the graph dirty', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    await configure();

    const category = categoriesSignal()[0];
    fixture.componentInstance.requestEdit(category);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector(
      'input[aria-label="Nombre de Mates"]',
    ) as HTMLInputElement;
    expect(input.value).toBe('Mates');

    submitEdit(category, '  Zapatos  ');

    expect(store.rename).not.toHaveBeenCalled();
    expect(store.saveOrder).not.toHaveBeenCalled();
    expect(findNode('Zapatos')).toBeDefined();
    expect(findNode('Mates')).toBeUndefined();
    expect(text()).toContain('Tenés cambios locales.');
    expect(findButton('Guardar categorías').disabled).toBe(false);
  });

  it('rejects renaming to another existing category locally', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    await configure();
    const category = categoriesSignal()[0];

    fixture.componentInstance.requestEdit(category);
    submitEdit(category, 'TERMOS');

    expect(text()).toContain('Ya tenés una categoría con ese nombre.');
    expect(findNode('Mates')).toBeDefined();
    expect(findButton('Guardar categorías').disabled).toBe(true);
  });

  it('rejects blank category names when editing locally', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    await configure();
    const category = categoriesSignal()[0];

    fixture.componentInstance.requestEdit(category);
    submitEdit(category, '   ');

    expect(text()).toContain('Ingresá un nombre para la categoría.');
    expect(findNode('Mates')).toBeDefined();
  });

  it('cancels inline editing without changing the category', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    await configure();
    const category = categoriesSignal()[0];

    fixture.componentInstance.requestEdit(category);
    fixture.componentInstance.editForm.controls.name.setValue('Termos');
    fixture.componentInstance.cancelEdit();
    fixture.detectChanges();

    expect(findNode('Mates')).toBeDefined();
    expect(fixture.componentInstance.editingId()).toBeNull();
    expect(findButton('Guardar categorías').disabled).toBe(true);
  });

  it('reorders categories locally through drag handlers without calling the backend', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
      { id: 'c3', name: 'Juguetes', order: 3 },
    ]);
    await configure();
    const [first, , third] = categoriesSignal();

    drag('startDrag', first);
    drag('dragOver', third);
    drag('drop', third);
    fixture.componentInstance.endDrag();
    fixture.detectChanges();

    expect(fixture.componentInstance.draftCategories().map((category) => category.name)).toEqual([
      'Termos',
      'Juguetes',
      'Mates',
    ]);
    expect(fixture.componentInstance.draftCategories().map((category) => category.order)).toEqual([
      1, 2, 3,
    ]);
    expect(store.saveOrder).not.toHaveBeenCalled();
    expect(text()).toContain('Tenés cambios locales.');
  });

  it('ignores drops on the same category or without a dragged category', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    await configure();
    const first = categoriesSignal()[0];

    drag('drop', first);
    drag('startDrag', first);
    drag('dragOver', first);
    drag('dragLeave', first);
    drag('drop', first);

    expect(fixture.componentInstance.draftCategories().map((category) => category.name)).toEqual([
      'Mates',
      'Termos',
    ]);
  });

  it('saves reordered and renamed categories in one request', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    await configure();
    const [first, second] = categoriesSignal();

    fixture.componentInstance.requestEdit(first);
    submitEdit(first, '  Ofertas  ');
    fixture.componentInstance.moveCategory(second.id, first.id);
    fixture.detectChanges();
    findButton('Guardar categorías').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(store.saveOrder).toHaveBeenCalledWith([
      { id: 'c2', name: 'Termos', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
      { id: 'c1', name: 'Ofertas', order: 2, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
    ]);
    expect(text()).toContain('Categorías guardadas correctamente.');
    expect(findButton('Guardar categorías').disabled).toBe(true);
  });

  it('keeps local changes and shows an error when saving fails', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    store.saveOrder = vi.fn(() => throwError(() => new Error('boom')));
    await configure();

    fixture.componentInstance.moveCategory('c1', 'c1');
    const category = categoriesSignal()[0];
    fixture.componentInstance.requestEdit(category);
    submitEdit(category, 'Zapatos');
    findButton('Guardar categorías').click();
    fixture.detectChanges();

    expect(text()).toContain('No pudimos guardar las categorías. Intentá de nuevo.');
    expect(findNode('Zapatos')).toBeDefined();
    expect(findButton('Guardar categorías').disabled).toBe(false);
  });

  it('disables save while saving and allows local create and delete while dirty', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    await configure();
    const [first, second] = categoriesSignal();

    fixture.componentInstance.moveCategory(second.id, first.id);
    fixture.detectChanges();
    expect(findButton('Crear categoría').disabled).toBe(false);
    expect(findButton('Eliminar categoría').disabled).toBe(false);
    await submitCreate('Juguetes');
    expect(store.create).not.toHaveBeenCalled();
    expect(findNode('Juguetes')).toBeDefined();

    savingSignal.set(true);
    fixture.detectChanges();
    expect(findButton('Guardando…').disabled).toBe(true);
    fixture.componentInstance.saveCategories();
    expect(store.saveOrder).not.toHaveBeenCalled();
  });

  it('rejects blank category names when creating', async () => {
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

  it('creates a trimmed category locally, clears the field and marks it dirty', async () => {
    await configure();

    await submitCreate('  Mates  ');

    expect(store.create).not.toHaveBeenCalled();
    expect(fixture.componentInstance.createForm.controls.name.value).toBe('');
    expect(text()).toContain('Categoría agregada. Guardá los cambios para confirmarla.');
    expect(findNode('Mates')).toBeDefined();
    expect(findButton('Guardar categorías').disabled).toBe(false);
  });

  it('reuses an existing category ignoring case without duplicating it', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    await configure();

    await submitCreate('MATES');

    expect(store.create).not.toHaveBeenCalled();
    expect(text()).toContain('Esa categoría ya existía');
    expect(nodeElements()).toHaveLength(1);
  });

  it('saves newly created local categories with a null id', async () => {
    await configure();

    await submitCreate('Mates');
    await submitCreate('Termos');
    findButton('Guardar categorías').click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(store.saveOrder).toHaveBeenCalledWith([
      { id: null, name: 'Mates', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
      { id: null, name: 'Termos', order: 2, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
    ]);
  });

  it('asks for confirmation before deleting and warns that products may lose their category', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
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
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    await configure();

    findButton('Eliminar categoría').click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(store.remove).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('deletes a category locally after confirmation and persists it on save', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    await configure();

    const deleteButtons = fixture.nativeElement.querySelectorAll(
      '[aria-label="Eliminar categoría"]',
    ) as NodeListOf<HTMLButtonElement>;
    deleteButtons[0].click();
    fixture.detectChanges();
    findDialogButton('Eliminar').click();
    fixture.detectChanges();

    expect(store.remove).not.toHaveBeenCalled();
    expect(findNode('Mates')).toBeUndefined();
    expect(text()).toContain('Categoría eliminada. Guardá los cambios para confirmarla.');
    expect(findButton('Guardar categorías').disabled).toBe(false);

    findButton('Guardar categorías').click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(store.saveOrder).toHaveBeenCalledWith([
      { id: 'c2', name: 'Termos', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
    ]);
  });

  it('removes a newly created local category without touching the backend', async () => {
    await configure();

    await submitCreate('Mates');
    expect(findNode('Mates')).toBeDefined();

    findButton('Eliminar categoría').click();
    fixture.detectChanges();
    findDialogButton('Eliminar').click();
    fixture.detectChanges();

    expect(store.remove).not.toHaveBeenCalled();
    expect(findNode('Mates')).toBeUndefined();
    expect(findButton('Guardar categorías').disabled).toBe(true);
  });
});
