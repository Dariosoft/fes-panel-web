import { HttpErrorResponse } from '@angular/common/http';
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
import { ToastService } from '../../core/services/toast/toast.service';
import { sortByOrder } from '../../core/utils/string-names';
import { CategoriesView } from './categories';

describe('CategoriesView', () => {
  let fixture: ComponentFixture<CategoriesView>;
  let authenticated: boolean;
  let openAuthentication: ReturnType<typeof vi.fn>;
  let categoriesSignal: WritableSignal<Category[]>;
  let loadingSignal: WritableSignal<boolean>;
  let loadErrorSignal: WritableSignal<string | null>;
  let savingSignal: WritableSignal<boolean>;
  let shopSignal: WritableSignal<Shop | null>;
  let shopLoad: ReturnType<typeof vi.fn>;
  let toastService: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };
  let store: {
    sortedCategories: Signal<readonly Category[]>;
    orderedCategories: Signal<readonly Category[]>;
    loading: Signal<boolean>;
    loadError: Signal<string | null>;
    saving: Signal<boolean>;
    load: ReturnType<typeof vi.fn>;
    retry: ReturnType<typeof vi.fn>;
    persist: ReturnType<typeof vi.fn>;
  };

  const configure = async (): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Session,
          useValue: { authenticated: () => authenticated, openAuthentication },
        },
        {
          provide: ShopStore,
          useValue: { shop: shopSignal.asReadonly(), load: shopLoad },
        },
        { provide: CategoriesStore, useValue: store },
        { provide: ToastService, useValue: toastService },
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

  const pointerDrag = (
    from: Category,
    to: Category,
    pointerType: 'mouse' | 'touch' = 'mouse',
  ): void => {
    const fromNode = findNode(from.name);
    const toNode = findNode(to.name);
    if (!fromNode || !toNode) {
      throw new Error('No se encontraron los nodos para arrastrar');
    }
    const originalElementFromPoint = document.elementFromPoint;
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => toNode,
    });
    const pointerDown = {
      pointerType,
      pointerId: 1,
      button: 0,
      clientX: 0,
      clientY: 0,
      target: fromNode,
      preventDefault: vi.fn(),
    } as unknown as PointerEvent;
    const pointerMove = {
      pointerId: 1,
      clientX: 20,
      clientY: 30,
      preventDefault: vi.fn(),
    } as unknown as PointerEvent;
    const pointerUp = {
      pointerId: 1,
      clientX: 20,
      clientY: 30,
      preventDefault: vi.fn(),
    } as unknown as PointerEvent;
    try {
      fixture.componentInstance.startDrag(pointerDown, from);
      fixture.detectChanges();
      fixture.componentInstance.onPointerMove(pointerMove);
      fixture.componentInstance.onPointerUp(pointerUp);
      fixture.detectChanges();
    } finally {
      Object.defineProperty(document, 'elementFromPoint', {
        configurable: true,
        value: originalElementFromPoint,
      });
    }
  };

  beforeEach(() => {
    authenticated = true;
    openAuthentication = vi.fn();
    categoriesSignal = signal<Category[]>([]);
    loadingSignal = signal(false);
    loadErrorSignal = signal<string | null>(null);
    savingSignal = signal(false);
    shopSignal = signal<Shop | null>({
      name: 'Mi tienda',
      description: null,
      theme: DEFAULT_SHOP_THEME,
      logoUrl: null,
      slug: '',
      publicId: null,
    });
    shopLoad = vi.fn();
    toastService = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
    store = {
      sortedCategories: computed(() => sortByOrder(categoriesSignal())),
      orderedCategories: computed(() => sortByOrder(categoriesSignal())),
      loading: loadingSignal.asReadonly(),
      loadError: loadErrorSignal.asReadonly(),
      saving: savingSignal.asReadonly(),
      load: vi.fn(),
      retry: vi.fn(),
      persist: vi.fn((items: readonly CategoryOrderItem[]) => {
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
    };
  });

  it('requires a session without rendering management or requesting the API', async () => {
    authenticated = false;
    await configure();

    expect(store.load).not.toHaveBeenCalled();
    expect(text()).toContain('Iniciá sesión para gestionar tus categorías.');
    expect(fixture.nativeElement.querySelector('#category-create-name')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-floating-menu')).toBeNull();

    findButton('Iniciar sesión').click();
    expect(openAuthentication).toHaveBeenCalled();
  });

  it('loads categories on init and shows an accessible loading state', async () => {
    loadingSignal.set(true);
    await configure();

    expect(store.load).toHaveBeenCalled();
    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent).toContain('Cargando categorías…');
    expect(status.getAttribute('aria-busy')).toBe('true');
  });

  it('shows a load error as a toast and retries on demand', async () => {
    loadErrorSignal.set('No pudimos cargar tus categorías. Intentá de nuevo.');
    await configure();

    expect(toastService.error).toHaveBeenCalledWith(
      'No pudimos cargar tus categorías. Intentá de nuevo.',
    );
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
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
      expect(node.getAttribute('data-category-id')).not.toBeNull();
    });
    expect(fixture.nativeElement.querySelectorAll('[aria-label="Editar categoría"]')).toHaveLength(5);
    expect(fixture.nativeElement.querySelectorAll('[aria-label="Eliminar categoría"]')).toHaveLength(5);
  });

  it('previews and restores category colors using the shop frame color as default border', async () => {
    shopSignal.set({
      name: 'Mi tienda',
      description: null,
      theme: { ...DEFAULT_SHOP_THEME, primary: '#123456' },
      logoUrl: null,
      slug: '',
      publicId: null,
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
    expect(backgroundInput.value).toBe('#f5f5f5');
    expect(borderInput.value).toBe('#123456');
    expect(backgroundCheckbox.checked).toBe(true);
    expect(borderCheckbox.checked).toBe(true);
    expect(node.style.backgroundColor).toBe('rgb(245, 245, 245)');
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
    expect(backgroundInput.value).toBe('#e9dbcd');
    expect(borderInput.value).toBe('#654321');
    expect(node.style.backgroundColor).toBe('rgb(233, 219, 205)');
    expect(node.style.borderColor).toBe('transparent');

    findButton('Restaurar colores').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.draftCategories()[0].backgroundColor).toBe('#f5f5f5');
    expect(fixture.componentInstance.draftCategories()[0].borderColor).toBe('#123456');
    expect(fixture.componentInstance.draftCategories()[0].backgroundColorEnabled).toBe(true);
    expect(fixture.componentInstance.draftCategories()[0].borderColorEnabled).toBe(true);
    expect(backgroundInput.disabled).toBe(false);
    expect(borderInput.disabled).toBe(false);
    expect(backgroundInput.value).toBe('#f5f5f5');
    expect(borderInput.value).toBe('#123456');
    expect(node.style.backgroundColor).toBe('rgb(245, 245, 245)');
    expect(node.style.borderColor).toBe('rgb(18, 52, 86)');
    expect(findButton('Guardar categorías').disabled).toBe(true);
  });

  it('removes borders when unchecked and restores the custom or store default border on recheck', async () => {
    shopSignal.set({
      name: 'Mi tienda',
      description: null,
      theme: { ...DEFAULT_SHOP_THEME, primary: '#123456' },
      logoUrl: null,
      slug: '',
      publicId: null,
    });
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1, borderColor: '#654321' },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    await configure();

    const customNode = findNode('Mates') as HTMLElement;
    const defaultNode = findNode('Termos') as HTMLElement;
    const customCheckbox = fixture.nativeElement.querySelector(
      'input[aria-label="Usar marcos de Mates"]',
    ) as HTMLInputElement;
    const defaultCheckbox = fixture.nativeElement.querySelector(
      'input[aria-label="Usar marcos de Termos"]',
    ) as HTMLInputElement;

    customCheckbox.checked = false;
    customCheckbox.dispatchEvent(new Event('change'));
    defaultCheckbox.checked = false;
    defaultCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(customNode.style.borderColor).toBe('transparent');
    expect(defaultNode.style.borderColor).toBe('transparent');

    customCheckbox.checked = true;
    customCheckbox.dispatchEvent(new Event('change'));
    defaultCheckbox.checked = true;
    defaultCheckbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(customNode.style.borderColor).toBe('rgb(101, 67, 33)');
    expect(defaultNode.style.borderColor).toBe('rgb(18, 52, 86)');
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

    expect(store.persist).toHaveBeenCalledWith([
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

    expect(store.persist).not.toHaveBeenCalled();
    expect(findNode('Zapatos')).toBeDefined();
    expect(findNode('Mates')).toBeUndefined();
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

  it.each(['mouse', 'touch'] as const)(
    'reorders categories locally through %s pointer drag without calling the backend',
    async (pointerType) => {
      categoriesSignal.set([
        { id: 'c1', name: 'Mates', order: 1 },
        { id: 'c2', name: 'Termos', order: 2 },
        { id: 'c3', name: 'Juguetes', order: 3 },
      ]);
      await configure();
      const [first, , third] = categoriesSignal();

      pointerDrag(first, third, pointerType);

      expect(fixture.componentInstance.draftCategories().map((category) => category.name)).toEqual([
        'Termos',
        'Juguetes',
        'Mates',
      ]);
      expect(fixture.componentInstance.draftCategories().map((category) => category.order)).toEqual([
        1, 2, 3,
      ]);
      expect(store.persist).not.toHaveBeenCalled();
      expect(findButton('Guardar categorías').disabled).toBe(false);
    },
  );

  it('moves the dragged card with the pointer and highlights the drop target', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    await configure();
    const [first, second] = categoriesSignal();
    const fromNode = findNode('Mates') as HTMLElement;
    const toNode = findNode('Termos') as HTMLElement;
    const originalElementFromPoint = document.elementFromPoint;
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: () => toNode,
    });

    try {
      fixture.componentInstance.startDrag(
        {
          pointerType: 'mouse',
          pointerId: 5,
          button: 0,
          clientX: 10,
          clientY: 10,
          target: fromNode,
          preventDefault: vi.fn(),
        } as unknown as PointerEvent,
        first,
      );
      fixture.detectChanges();
      expect(fromNode.classList).toContain('pointer-events-none');

      fixture.componentInstance.onPointerMove({
        pointerId: 5,
        clientX: 35,
        clientY: 45,
        preventDefault: vi.fn(),
      } as unknown as PointerEvent);
      fixture.detectChanges();

      expect(fixture.componentInstance.dragOffset()).toEqual({ x: 25, y: 35 });
      expect(fromNode.style.transform).toBe('translate(25px, 35px) scale(1.03)');
      expect(toNode.classList).toContain('ring-accent');
      expect(fixture.componentInstance.dragOverId()).toBe(second.id);

      fixture.componentInstance.onPointerUp({
        pointerId: 5,
        clientX: 35,
        clientY: 45,
        preventDefault: vi.fn(),
      } as unknown as PointerEvent);
      fixture.detectChanges();
      expect(fixture.componentInstance.dragOffset()).toEqual({ x: 0, y: 0 });
    } finally {
      Object.defineProperty(document, 'elementFromPoint', {
        configurable: true,
        value: originalElementFromPoint,
      });
    }
  });

  it('ignores pointer drags on the same category, without an active drag or from controls', async () => {
    categoriesSignal.set([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    await configure();
    const [first, second] = categoriesSignal();

    pointerDrag(first, first);
    expect(fixture.componentInstance.draftCategories().map((category) => category.name)).toEqual([
      'Mates',
      'Termos',
    ]);

    fixture.componentInstance.onPointerUp({
      pointerId: 99,
      clientX: 0,
      clientY: 0,
      preventDefault: vi.fn(),
    } as unknown as PointerEvent);
    fixture.componentInstance.onPointerMove({
      pointerId: 99,
      clientX: 0,
      clientY: 0,
      preventDefault: vi.fn(),
    } as unknown as PointerEvent);
    fixture.componentInstance.onPointerCancel({
      pointerId: 99,
    } as unknown as PointerEvent);
    fixture.componentInstance.endDrag();
    fixture.detectChanges();
    expect(fixture.componentInstance.draftCategories().map((category) => category.name)).toEqual([
      'Mates',
      'Termos',
    ]);

    const node = findNode('Mates') as HTMLElement;
    const startFromButton = {
      pointerType: 'touch',
      pointerId: 2,
      button: 0,
      target: { closest: () => ({}) },
      preventDefault: vi.fn(),
    } as unknown as PointerEvent;
    fixture.componentInstance.startDrag(startFromButton, first);
    expect(fixture.componentInstance.draggedId()).toBeNull();

    fixture.componentInstance.startDrag(
      {
        pointerType: 'mouse',
        pointerId: 3,
        button: 2,
        target: node,
        preventDefault: vi.fn(),
      } as unknown as PointerEvent,
      second,
    );
    expect(fixture.componentInstance.draggedId()).toBeNull();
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

    expect(store.persist).toHaveBeenCalledWith([
      { id: 'c2', name: 'Termos', order: 1, backgroundColor: '#f5f5f5', borderColor: '#5b544e', backgroundColorEnabled: true, borderColorEnabled: true },
      { id: 'c1', name: 'Ofertas', order: 2, backgroundColor: '#f5f5f5', borderColor: '#5b544e', backgroundColorEnabled: true, borderColorEnabled: true },
    ]);
    expect(toastService.success).toHaveBeenCalledWith('Categorías guardadas correctamente.');
    expect(findButton('Guardar categorías').disabled).toBe(true);
  });

  it('keeps local changes and shows an error when saving fails', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    store.persist = vi.fn(() => throwError(() => new Error('boom')));
    await configure();

    fixture.componentInstance.moveCategory('c1', 'c1');
    const category = categoriesSignal()[0];
    fixture.componentInstance.requestEdit(category);
    submitEdit(category, 'Zapatos');
    findButton('Guardar categorías').click();
    fixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('No pudimos guardar las categorías. Intentá de nuevo.');
    expect(findNode('Zapatos')).toBeDefined();
    expect(findButton('Guardar categorías').disabled).toBe(false);
  });

  it('shows the backend message when saving categories fails', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    store.persist = vi.fn(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { error: 'conflicto_de_categoria', message: 'Ya existe una categoría con ese nombre' },
          }),
      ),
    );
    await configure();

    const category = categoriesSignal()[0];
    fixture.componentInstance.requestEdit(category);
    submitEdit(category, 'Zapatos');
    findButton('Guardar categorías').click();
    fixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith('Ya existe una categoría con ese nombre');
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
    expect(findNode('Juguetes')).toBeDefined();

    savingSignal.set(true);
    fixture.detectChanges();
    expect(findButton('Guardando…').disabled).toBe(true);
    fixture.componentInstance.persist();
    expect(store.persist).not.toHaveBeenCalled();
  });

  it('rejects blank category names when creating', async () => {
    await configure();

    await submitCreate('   ');

    expect(text()).toContain('Ingresá un nombre para la categoría.');
  });

  it('rejects category names longer than 30 characters after trimming', async () => {
    await configure();

    await submitCreate(`  ${'a'.repeat(31)}  `);

    expect(text()).toContain('El nombre no puede superar los 30 caracteres.');
  });

  it('creates a trimmed category locally, clears the field and marks it dirty', async () => {
    await configure();

    await submitCreate('  Mates  ');

    expect(fixture.componentInstance.createForm.controls.name.value).toBe('');
    expect(toastService.success).toHaveBeenCalledWith('Categoría agregada. Guardá los cambios para confirmarla.');
    expect(findNode('Mates')).toBeDefined();
    expect(findButton('Guardar categorías').disabled).toBe(false);
  });

  it('reuses an existing category ignoring case without duplicating it', async () => {
    categoriesSignal.set([{ id: 'c1', name: 'Mates', order: 1 }]);
    await configure();

    await submitCreate('MATES');

    expect(toastService.info).toHaveBeenCalledWith('Esa categoría ya existía y se muestra en el grafo.');
    expect(nodeElements()).toHaveLength(1);
  });

  it('saves newly created local categories with a null id', async () => {
    await configure();

    await submitCreate('Mates');
    await submitCreate('Termos');
    findButton('Guardar categorías').click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(store.persist).toHaveBeenCalledWith([
      { id: null, name: 'Mates', order: 1, backgroundColor: '#f5f5f5', borderColor: '#5b544e', backgroundColorEnabled: true, borderColorEnabled: true },
      { id: null, name: 'Termos', order: 2, backgroundColor: '#f5f5f5', borderColor: '#5b544e', backgroundColorEnabled: true, borderColorEnabled: true },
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

    expect(findNode('Mates')).toBeUndefined();
    expect(toastService.success).toHaveBeenCalledWith('Categoría eliminada. Guardá los cambios para confirmarla.');
    expect(findButton('Guardar categorías').disabled).toBe(false);

    findButton('Guardar categorías').click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(store.persist).toHaveBeenCalledWith([
      { id: 'c2', name: 'Termos', order: 1, backgroundColor: '#f5f5f5', borderColor: '#5b544e', backgroundColorEnabled: true, borderColorEnabled: true },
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

    expect(findNode('Mates')).toBeUndefined();
    expect(findButton('Guardar categorías').disabled).toBe(true);
  });
});
