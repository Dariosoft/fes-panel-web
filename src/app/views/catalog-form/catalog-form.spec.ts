import { HttpErrorResponse } from '@angular/common/http';
import { WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PRODUCT_ORIGIN } from '../../core/constants/product-origin';
import { PRODUCT_STAGE } from '../../core/constants/product-stage';
import { CatalogProduct } from '../../core/models/catalog-product';
import { Category } from '../../core/models/category';
import { Catalog } from '../../core/services/catalog/catalog';
import { CategoriesStore } from '../../core/services/categories/categories-store';
import { Session } from '../../core/services/session/session';
import { ToastService } from '../../core/services/toast/toast.service';
import { CatalogFormView } from './catalog-form';

describe('CatalogFormView', () => {
  let fixture: ComponentFixture<CatalogFormView>;
  let catalog: {
    getProduct: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let navigate: ReturnType<typeof vi.fn>;
  let toastService: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };
  let categoriesStore: {
    sortedCategories: WritableSignal<readonly Category[]>;
    loading: WritableSignal<boolean>;
    loadError: WritableSignal<string | null>;
    load: ReturnType<typeof vi.fn>;
    retry: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
  };

  const buildProduct = (overrides: Partial<CatalogProduct>): CatalogProduct => ({
    id: 'product-1',
    name: 'Mate',
    price: 1500,
    currency: 'ARS',
    description: null,
    category: null,
    stage: PRODUCT_STAGE.draft,
    owned: false,
    origin: PRODUCT_ORIGIN.local,
    images: [],
    createdAt: '2026-10-01T12:00:00.000Z',
    ...overrides,
  });

  const configure = async (id: string | null, authenticated = false): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } },
        },
        { provide: Session, useValue: { authenticated: () => authenticated } },
        { provide: Catalog, useValue: catalog },
        { provide: CategoriesStore, useValue: categoriesStore },
        { provide: ToastService, useValue: toastService },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(CatalogFormView);
    await fixture.whenStable();
  };

  beforeEach(() => {
    toastService = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
    catalog = {
      getProduct: vi.fn(() => of(undefined)),
      save: vi.fn(() => of(buildProduct({}))),
    };
    categoriesStore = {
      sortedCategories: signal<readonly Category[]>([]),
      loading: signal(false),
      loadError: signal<string | null>(null),
      load: vi.fn(),
      retry: vi.fn(),
      upsert: vi.fn(),
    };
  });

  it('starts with ARS and an empty optional stock', async () => {
    await configure(null);

    expect(fixture.componentInstance.form.value.currency).toBe('ARS');
    expect(fixture.componentInstance.form.value.stock).toBeNull();
    expect(fixture.componentInstance.heading).toBe('Nuevo producto');
  });

  it('projects the save and cancel actions into the page footer', async () => {
    await configure(null);

    const footer: HTMLElement = fixture.nativeElement.querySelector('app-page-layout footer');
    expect(footer.textContent).toContain('Guardar');
    expect(footer.textContent).toContain('Cancelar');
  });

  it('projects the save and cancel actions into the page header', async () => {
    await configure(null);

    const header: HTMLElement = fixture.nativeElement.querySelector('app-page-layout header');
    expect(header.textContent).toContain('Guardar');
    expect(header.textContent).toContain('Cancelar');
  });

  it('shows a field error and does not save when the form is invalid', async () => {
    await configure(null);

    fixture.componentInstance.submit();
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Ingresá un nombre para el producto.');
    expect(catalog.save).not.toHaveBeenCalled();
  });

  it('saves without a session and navigates back to the catalog', async () => {
    await configure(null);

    fixture.componentInstance.form.patchValue({ name: 'Mate', price: 1500 });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    expect(catalog.save).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Mate', price: 1500, currency: 'ARS' }),
    );
    expect(navigate).toHaveBeenCalledWith(['/catalog'], {
      queryParams: { guardado: 'producto' },
    });
  });

  it('sends undefined stock when the optional field is empty', async () => {
    await configure(null);

    fixture.componentInstance.form.patchValue({ name: 'Mate', price: 1500, stock: null });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    expect(catalog.save.mock.calls[0][0].stock).toBeUndefined();
  });

  it('loads the product into the form when editing', async () => {
    catalog.getProduct = vi.fn(() =>
      of(buildProduct({ id: 'local-1', name: 'Mate imperial', price: 1800, stock: 4 })),
    );
    await configure('local-1');

    expect(fixture.componentInstance.heading).toBe('Editar producto');
    expect(fixture.componentInstance.form.value.name).toBe('Mate imperial');
    expect(fixture.componentInstance.form.value.price).toBe(1800);
    expect(fixture.componentInstance.form.value.stock).toBe(4);
  });

  it('keeps a local product limited to one image after login', async () => {
    catalog.getProduct = vi.fn(() =>
      of(buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false })),
    );
    await configure('local-1', true);

    expect(fixture.componentInstance.maxImages()).toBe(1);
    expect(fixture.componentInstance.imageHelperText()).toContain('todavía es local');
  });

  it('allows ten images for a persisted product with an owner', async () => {
    catalog.getProduct = vi.fn(() =>
      of(buildProduct({ id: 'server-1', origin: PRODUCT_ORIGIN.server, owned: true })),
    );
    await configure('server-1', true);

    expect(fixture.componentInstance.maxImages()).toBe(10);
  });

  it('sends the ids of the persisted images removed while editing', async () => {
    catalog.getProduct = vi.fn(() =>
      of(
        buildProduct({
          id: 'server-1',
          origin: PRODUCT_ORIGIN.server,
          owned: true,
          images: [
            { id: 'image-1', url: 'https://api/catalog/images/image-1' },
            { id: 'image-2', url: 'https://api/catalog/images/image-2' },
          ],
        }),
      ),
    );
    await configure('server-1', true);
    fixture.componentInstance.images.set([
      { id: 'image-2', url: 'https://api/catalog/images/image-2' },
    ]);

    fixture.componentInstance.submit();
    await fixture.whenStable();

    expect(catalog.save).toHaveBeenCalledWith(
      expect.objectContaining({ removeImageIds: ['image-1'] }),
    );
  });

  it('shows an error toast when the product to edit does not exist', async () => {
    await configure('missing');

    expect(toastService.error).toHaveBeenCalledWith(
      'No encontramos el producto que querés editar.',
    );
    expect(fixture.nativeElement.textContent).not.toContain('No encontramos el producto');
  });

  it('shows the backend message when loading the product to edit fails', async () => {
    catalog.getProduct = vi.fn(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: {
              error: 'servicio_no_disponible',
              message: 'El servicio de catálogo no está disponible. Inténtalo de nuevo más tarde.',
            },
          }),
      ),
    );
    await configure('server-1', true);

    expect(toastService.error).toHaveBeenCalledWith(
      'El servicio de catálogo no está disponible. Inténtalo de nuevo más tarde.',
    );
  });

  it('prefills the product description when editing', async () => {
    catalog.getProduct = vi.fn(() =>
      of(buildProduct({ id: 'local-1', description: 'Mate de madera' })),
    );
    await configure('local-1');

    expect(fixture.componentInstance.form.value.description).toBe('Mate de madera');
  });

  it('sends the trimmed product description', async () => {
    await configure(null);

    fixture.componentInstance.form.patchValue({
      name: 'Mate',
      price: 1500,
      description: '  Mate de madera  ',
    });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    expect(catalog.save.mock.calls[0][0].description).toBe('Mate de madera');
  });

  it('sends null when the optional description is blank', async () => {
    await configure(null);

    fixture.componentInstance.form.patchValue({
      name: 'Mate',
      price: 1500,
      description: '   ',
    });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    expect(catalog.save.mock.calls[0][0].description).toBeNull();
  });

  it('accepts a 1000 character description', async () => {
    await configure(null);

    fixture.componentInstance.form.patchValue({
      name: 'Mate',
      price: 1500,
      description: 'a'.repeat(1000),
    });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    expect(catalog.save).toHaveBeenCalled();
  });

  it('blocks a description over 1000 characters with the limit message', async () => {
    await configure(null);

    fixture.componentInstance.form.patchValue({
      name: 'Mate',
      price: 1500,
      description: 'a'.repeat(1001),
    });
    fixture.componentInstance.submit();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(catalog.save).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'La descripción no puede superar los 1000 caracteres.',
    );
  });

  it('keeps the description when saving fails', async () => {
    catalog.save = vi.fn(() => throwError(() => new Error('boom')));
    await configure(null);

    fixture.componentInstance.form.patchValue({
      name: 'Mate',
      price: 1500,
      description: 'Mate de madera',
    });
    fixture.componentInstance.submit();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.form.value.description).toBe('Mate de madera');
    expect(toastService.error).toHaveBeenCalledWith(
      'No se pudo guardar el producto. Intentá nuevamente.',
    );
  });

  it('shows the backend message when saving the product fails', async () => {
    catalog.save = vi.fn(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { error: 'conflicto_de_publicacion', message: 'El nombre del producto es obligatorio' },
          }),
      ),
    );
    await configure(null);

    fixture.componentInstance.form.patchValue({ name: 'Mate', price: 1500 });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    expect(toastService.error).toHaveBeenCalledWith('El nombre del producto es obligatorio');
  });

  it('hides the category selector and skips category loading without a session', async () => {
    await configure(null, false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-category-selector')).toBeNull();
    expect(categoriesStore.load).not.toHaveBeenCalled();
  });

  it('shows the category selector for a new product with a session', async () => {
    await configure(null, true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-category-selector')).not.toBeNull();
    expect(categoriesStore.load).toHaveBeenCalled();
  });

  it('hides the category selector for a local ownerless product with a session', async () => {
    catalog.getProduct = vi.fn(() =>
      of(buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false })),
    );
    await configure('local-1', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-category-selector')).toBeNull();
    expect(categoriesStore.load).not.toHaveBeenCalled();
  });

  it('shows the category selector for an owned server product with a session', async () => {
    catalog.getProduct = vi.fn(() =>
      of(buildProduct({ id: 'server-1', origin: PRODUCT_ORIGIN.server, owned: true })),
    );
    await configure('server-1', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-category-selector')).not.toBeNull();
    expect(categoriesStore.load).toHaveBeenCalled();
  });

  it('reflects category loading and error states and retries from the selector', async () => {
    categoriesStore.loading.set(true);
    await configure(null, true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Cargando categorías…');

    categoriesStore.loading.set(false);
    categoriesStore.loadError.set('No pudimos cargar tus categorías. Intentá de nuevo.');
    fixture.detectChanges();

    expect(toastService.error).toHaveBeenCalledWith(
      'No pudimos cargar tus categorías. Intentá de nuevo.',
    );
    const retryButton = (
      Array.from(
        fixture.nativeElement.querySelectorAll('app-category-selector button'),
      ) as HTMLButtonElement[]
    ).find((button) => button.textContent?.trim() === 'Reintentar') as HTMLButtonElement;
    retryButton.click();

    expect(categoriesStore.retry).toHaveBeenCalled();
  });

  it('preloads the product category when editing', async () => {
    const category: Category = { id: 'c1', name: 'Mates' };
    catalog.getProduct = vi.fn(() =>
      of(
        buildProduct({
          id: 'server-1',
          origin: PRODUCT_ORIGIN.server,
          owned: true,
          category,
        }),
      ),
    );
    await configure('server-1', true);
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedCategory()).toEqual(category);
    expect(fixture.componentInstance.categoryQuery()).toBe('Mates');
    const input = fixture.nativeElement.querySelector(
      '#category-selector-input',
    ) as HTMLInputElement;
    expect(input.value).toBe('Mates');
  });

  it('sends categoryId when an existing category is selected', async () => {
    await configure(null, true);
    fixture.componentInstance.onCategorySelected({ id: 'c1', name: 'Mates' });
    fixture.componentInstance.form.patchValue({ name: 'Mate', price: 1500 });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    const payload = catalog.save.mock.calls[0][0];
    expect(payload.categoryId).toBe('c1');
    expect(payload.categoryName).toBeUndefined();
  });

  it('sends a trimmed categoryName when a new category is typed', async () => {
    await configure(null, true);
    fixture.componentInstance.onCategoryQueryChange('  Nueva categoría  ');
    fixture.componentInstance.form.patchValue({ name: 'Mate', price: 1500 });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    const payload = catalog.save.mock.calls[0][0];
    expect(payload.categoryName).toBe('Nueva categoría');
    expect(payload.categoryId).toBeUndefined();
  });

  it('sends neither category field when the selector is empty', async () => {
    await configure(null, true);
    fixture.componentInstance.form.patchValue({ name: 'Mate', price: 1500 });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    const payload = catalog.save.mock.calls[0][0];
    expect(payload.categoryId).toBeUndefined();
    expect(payload.categoryName).toBeUndefined();
  });

  it('does not add category fields without a session', async () => {
    await configure(null, false);
    fixture.componentInstance.form.patchValue({ name: 'Mate', price: 1500 });
    fixture.componentInstance.submit();
    await fixture.whenStable();

    const payload = catalog.save.mock.calls[0][0];
    expect(payload.categoryId).toBeUndefined();
    expect(payload.categoryName).toBeUndefined();
  });

  it('keeps the preloaded categoryId when it is not modified', async () => {
    const category: Category = { id: 'c1', name: 'Mates' };
    catalog.getProduct = vi.fn(() =>
      of(
        buildProduct({
          id: 'server-1',
          origin: PRODUCT_ORIGIN.server,
          owned: true,
          category,
        }),
      ),
    );
    await configure('server-1', true);
    fixture.componentInstance.submit();
    await fixture.whenStable();

    const payload = catalog.save.mock.calls[0][0];
    expect(payload.categoryId).toBe('c1');
    expect(payload.categoryName).toBeUndefined();
  });

  it('clears the selected category when the query text changes and on clear', async () => {
    const category: Category = { id: 'c1', name: 'Mates' };
    await configure(null, true);
    fixture.componentInstance.onCategorySelected(category);

    fixture.componentInstance.onCategoryQueryChange('Otra');
    expect(fixture.componentInstance.selectedCategory()).toBeNull();
    expect(fixture.componentInstance.categoryQuery()).toBe('Otra');

    fixture.componentInstance.onCategorySelected(category);
    fixture.componentInstance.onCategorySelectionCleared();
    expect(fixture.componentInstance.selectedCategory()).toBeNull();
    expect(fixture.componentInstance.categoryQuery()).toBe('');
  });

  it('upserts the resulting category after a successful save', async () => {
    const category: Category = { id: 'c9', name: 'Nueva' };
    catalog.save = vi.fn(() => of(buildProduct({ category })));
    await configure(null, true);
    fixture.componentInstance.onCategoryQueryChange('Nueva');
    fixture.componentInstance.form.patchValue({ name: 'Mate', price: 1500 });
    fixture.componentInstance.submit();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(categoriesStore.upsert).toHaveBeenCalledWith(category);
    expect(fixture.componentInstance.selectedCategory()).toEqual(category);
    expect(fixture.componentInstance.categoryQuery()).toBe('Nueva');
  });
});
