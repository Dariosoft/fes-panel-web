import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { PRODUCT_ORIGIN } from '../../core/constants/product-origin';
import { PRODUCT_STAGE } from '../../core/constants/product-stage';
import { CatalogProduct } from '../../core/models/catalog-product';
import { Catalog } from '../../core/services/catalog/catalog';
import { Session } from '../../core/services/session/session';
import { ToastService } from '../../core/services/toast/toast.service';
import { CatalogListView } from './catalog-list';

describe('CatalogListView', () => {
  let fixture: ComponentFixture<CatalogListView>;
  let authenticated: boolean;
  let activatedRoute: {
    snapshot: { queryParamMap: ParamMap };
    queryParamMap: Observable<ParamMap>;
  };
  let queryParamMap: BehaviorSubject<ParamMap>;
  let toastService: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };

  const buildProduct = (overrides: Partial<CatalogProduct>): CatalogProduct => ({
    id: 'product-1',
    name: 'Mate',
    price: 1500,
    currency: 'ARS',
    description: null,
    category: null,
    stage: PRODUCT_STAGE.draft,
    owned: true,
    origin: PRODUCT_ORIGIN.server,
    images: [],
    createdAt: '2026-10-01T12:00:00.000Z',
    ...overrides,
  });

  const catalog = {
    loading: signal(false),
    error: signal<string | null>(null),
    filter: signal(''),
    page: signal(1),
    size: signal(24),
    totalPages: signal(0),
    localGroup: signal<CatalogProduct[]>([]),
    accountGroup: signal<CatalogProduct[]>([]),
    canPublishCatalog: signal(false),
    load: vi.fn(),
    setQuery: vi.fn(),
    publish: vi.fn(() => of(buildProduct({}))),
    unpublish: vi.fn(() => of(buildProduct({ stage: PRODUCT_STAGE.draft }))),
    remove: vi.fn(() => of(undefined)),
    publishCatalog: vi.fn(() => of(undefined)),
  };

  const createView = async (): Promise<void> => {
    fixture = TestBed.createComponent(CatalogListView);
    await fixture.whenStable();
  };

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

  beforeEach(() => {
    authenticated = false;
    queryParamMap = new BehaviorSubject(convertToParamMap({}));
    activatedRoute = {
      snapshot: { queryParamMap: queryParamMap.value },
      queryParamMap: queryParamMap.asObservable(),
    };
    catalog.loading.set(false);
    catalog.error.set(null);
    catalog.filter.set('');
    catalog.page.set(1);
    catalog.size.set(24);
    catalog.totalPages.set(0);
    catalog.localGroup.set([]);
    catalog.accountGroup.set([]);
    catalog.canPublishCatalog.set(false);
    catalog.load.mockClear();
    catalog.setQuery.mockClear();
    catalog.publish.mockClear();
    catalog.unpublish.mockClear();
    catalog.remove.mockClear();
    catalog.publishCatalog.mockClear();
    toastService = { success: vi.fn(), error: vi.fn(), info: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: activatedRoute },
        { provide: Session, useValue: { authenticated: () => authenticated } },
        { provide: Catalog, useValue: catalog },
        { provide: ToastService, useValue: toastService },
      ],
    });
  });

  it('shows only local products without a session', async () => {
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    await createView();

    const text = fixture.nativeElement.textContent;
    expect(fixture.nativeElement.querySelector('h2')).toBeNull();
    expect(text).toContain('Mate');
    expect(catalog.load).toHaveBeenCalled();
  });

  it('shows the ownerless and account groups with a session', async () => {
    authenticated = true;
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    catalog.accountGroup.set([buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.published })]);
    await createView();

    const text = fixture.nativeElement.textContent;
    expect(fixture.nativeElement.querySelector('h2')).toBeNull();
    expect(text).toContain('Mate');
  });

  it('renders flat products without category UI when no product has a category', async () => {
    authenticated = true;
    catalog.accountGroup.set([
      buildProduct({ id: 'server-1', name: 'Mate', category: null }),
      buildProduct({ id: 'server-2', name: 'Termo', category: null }),
    ]);
    await createView();

    const text = fixture.nativeElement.textContent;
    expect(
      fixture.nativeElement.querySelectorAll('button[id^="catalog-group-header-"]'),
    ).toHaveLength(0);
    expect(text).not.toContain('Sin categoria');
    expect(text).toContain('Mate');
    expect(text).toContain('Termo');
  });

  it('groups products by category and places uncategorized products under Sin categoria', async () => {
    authenticated = true;
    catalog.localGroup.set([
      buildProduct({
        id: 'local-1',
        name: 'Yerba local',
        origin: PRODUCT_ORIGIN.local,
        owned: false,
      }),
    ]);
    catalog.accountGroup.set([
      buildProduct({ id: 'server-1', name: 'Mate', category: { id: 'c-mates', name: 'Mates' } }),
      buildProduct({ id: 'server-2', name: 'Termo', category: { id: 'c-termos', name: 'termos' } }),
      buildProduct({ id: 'server-3', name: 'Yerba', category: null }),
    ]);
    await createView();

    const headers = Array.from(
      fixture.nativeElement.querySelectorAll('button[id^="catalog-group-header-"]'),
    ) as HTMLButtonElement[];
    expect(headers.map((header) => header.textContent?.trim())).toEqual([
      'Mates',
      'termos',
      'Sin categoria',
    ]);

    const panels = headers.map(
      (header) =>
        fixture.nativeElement.querySelector(
          `#${header.getAttribute('aria-controls')}`,
        ) as HTMLElement,
    );
    expect(panels[0].textContent).toContain('Mate');
    expect(panels[1].textContent).toContain('Termo');
    expect(panels[2].textContent).toContain('Yerba');
    expect(panels[2].textContent).toContain('Yerba local');
  });

  it('orders categorized groups by their stored category order', async () => {
    authenticated = true;
    catalog.accountGroup.set([
      buildProduct({
        id: 'server-1',
        name: 'Mate',
        category: { id: 'c-zapatos', name: 'Zapatos', order: 1 },
      }),
      buildProduct({
        id: 'server-2',
        name: 'Termo',
        category: { id: 'c-accesorios', name: 'Accesorios', order: 2 },
      }),
      buildProduct({
        id: 'server-3',
        name: 'Yerba',
        category: null,
      }),
    ]);
    await createView();

    const headers = Array.from(
      fixture.nativeElement.querySelectorAll('button[id^="catalog-group-header-"]'),
    ) as HTMLButtonElement[];
    expect(headers.map((header) => header.textContent?.trim())).toEqual([
      'Zapatos',
      'Accesorios',
      'Sin categoria',
    ]);
  });

  it('renders category groups expanded by default and toggles one group independently', async () => {
    catalog.accountGroup.set([
      buildProduct({ id: 'server-1', category: { id: 'c-mates', name: 'Mates' } }),
      buildProduct({ id: 'server-2', category: { id: 'c-termos', name: 'Termos' } }),
    ]);
    await createView();

    const headers = Array.from(
      fixture.nativeElement.querySelectorAll('button[id^="catalog-group-header-"]'),
    ) as HTMLButtonElement[];
    headers.forEach((header) => {
      expect(header.getAttribute('aria-expanded')).toBe('true');
      const panel = fixture.nativeElement.querySelector(
        `#${header.getAttribute('aria-controls')}`,
      ) as HTMLElement;
      expect(panel.hasAttribute('aria-hidden')).toBe(false);
      expect(panel.hasAttribute('inert')).toBe(false);
    });

    headers[0].click();
    fixture.detectChanges();

    expect(headers[0].getAttribute('aria-expanded')).toBe('false');
    const firstPanel = fixture.nativeElement.querySelector(
      `#${headers[0].getAttribute('aria-controls')}`,
    ) as HTMLElement;
    expect(firstPanel.getAttribute('aria-hidden')).toBe('true');
    expect(firstPanel.hasAttribute('inert')).toBe(true);
    expect(headers[1].getAttribute('aria-expanded')).toBe('true');

    headers[0].click();
    fixture.detectChanges();

    expect(headers[0].getAttribute('aria-expanded')).toBe('true');
  });

  it('warns with an info toast that local products can be lost when closing the page', async () => {
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    await createView();

    expect(toastService.info).toHaveBeenCalledWith(
      'Tenés productos guardados solo en este navegador. Si cerrás la página se pueden perder: guardalos o publicalos para conservarlos.',
    );
  });

  it('does not warn when there are no local products', async () => {
    catalog.accountGroup.set([buildProduct({ id: 'server-1' })]);
    await createView();

    expect(toastService.info).not.toHaveBeenCalled();
  });

  it('shows a catalog load error as a toast', async () => {
    authenticated = true;
    catalog.error.set('No se pudieron cargar los productos de tu cuenta.');
    await createView();

    expect(toastService.error).toHaveBeenCalledWith(
      'No se pudieron cargar los productos de tu cuenta.',
    );
    expect(fixture.nativeElement.textContent).not.toContain(
      'No se pudieron cargar los productos de tu cuenta.',
    );
  });

  it('applies the configured filters only through the button', async () => {
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    await createView();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const input = fixture.nativeElement.querySelector('#catalog-search') as HTMLInputElement;
    input.value = 'mat';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(navigate).not.toHaveBeenCalled();

    findButton('Aplicar filtros').click();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { name: 'mat', page: 1, size: null },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
  });

  it('clears every filter through the button', async () => {
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    await createView();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    findButton('Eliminar filtros').click();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { name: null, page: 1, size: null },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
  });

  it('syncs the catalog query when the URL changes', async () => {
    await createView();
    catalog.setQuery.mockClear();

    queryParamMap.next(convertToParamMap({ name: 'mate', page: '2', size: '48' }));
    await fixture.whenStable();

    expect(catalog.setQuery).toHaveBeenCalledWith({ name: 'mate', page: 2, size: 48 });
    const input = fixture.nativeElement.querySelector('#catalog-search') as HTMLInputElement;
    expect(input.value).toBe('mate');
  });

  it('canonicalizes invalid pagination query params in the URL', async () => {
    queryParamMap.next(convertToParamMap({ page: 'abc', size: '500' }));
    activatedRoute.snapshot = { queryParamMap: queryParamMap.value };
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await createView();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { name: null, page: 1, size: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('renders pagination and navigates when selecting a page or size', async () => {
    authenticated = true;
    catalog.accountGroup.set([buildProduct({ id: 'server-1' })]);
    catalog.page.set(2);
    catalog.size.set(48);
    catalog.totalPages.set(3);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await createView();

    expect(fixture.nativeElement.textContent).toContain('Página 2 de 3');
    const combobox = fixture.nativeElement.querySelector(
      'button[role="combobox"]',
    ) as HTMLButtonElement;
    expect(combobox.textContent?.trim()).toContain('48');

    findButton('Página 3').click();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { name: null, page: 3, size: 48 },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });

    combobox.click();
    await fixture.whenStable();
    const option = (
      Array.from(fixture.nativeElement.querySelectorAll('[role="option"]')) as HTMLElement[]
    ).find((element) => element.textContent?.trim() === '72') as HTMLElement;
    option.click();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { name: null, page: 1, size: 72 },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
  });

  it('resets an out-of-range page to the first page', async () => {
    authenticated = true;
    catalog.page.set(4);
    catalog.totalPages.set(2);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await createView();

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { name: null, page: 1, size: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('disables publish without a session', async () => {
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    await createView();

    const publish = findButton('Publicar');
    expect(publish.getAttribute('aria-disabled')).toBe('true');

    publish.click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('does not unpublish without a session', async () => {
    catalog.accountGroup.set([buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.published })]);
    await createView();

    findButton('Despublicar').click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(catalog.unpublish).not.toHaveBeenCalled();
  });

  it('unpublishes only after confirming the dialog', async () => {
    authenticated = true;
    catalog.accountGroup.set([buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.published })]);
    await createView();

    findButton('Despublicar').click();
    await fixture.whenStable();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('¿Querés despublicar');

    const dialogButtons = dialog.querySelectorAll('button');
    (dialogButtons[dialogButtons.length - 1] as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(catalog.unpublish).toHaveBeenCalled();
  });

  it('does not delete a server product without a session', async () => {
    catalog.accountGroup.set([buildProduct({ id: 'server-1' })]);
    await createView();

    findButton('Eliminar').click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(catalog.remove).not.toHaveBeenCalled();
  });

  it('deletes only after confirming the dialog', async () => {
    authenticated = true;
    catalog.accountGroup.set([buildProduct({ id: 'server-1' })]);
    await createView();

    findButton('Eliminar').click();
    await fixture.whenStable();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Esta acción no se puede deshacer');

    const dialogButtons = dialog.querySelectorAll('button');
    (dialogButtons[dialogButtons.length - 1] as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(catalog.remove).toHaveBeenCalled();
  });

  it('does not publish the catalog when there are no drafts', async () => {
    authenticated = true;
    await createView();

    findButton('Publicar catálogo').click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(catalog.publishCatalog).not.toHaveBeenCalled();
  });

  it('publishes the catalog only after confirming the dialog', async () => {
    authenticated = true;
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    catalog.canPublishCatalog.set(true);
    await createView();

    findButton('Publicar catálogo').click();
    await fixture.whenStable();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Se publicarán');

    const dialogButtons = dialog.querySelectorAll('button');
    (dialogButtons[dialogButtons.length - 1] as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(catalog.publishCatalog).toHaveBeenCalled();
  });

  it('shows an error when a confirmed action fails', async () => {
    authenticated = true;
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    catalog.publish.mockReturnValue(throwError(() => new Error('boom')));
    await createView();

    findButton('Publicar').click();
    await fixture.whenStable();

    const dialogButtons = fixture.nativeElement.querySelectorAll('[role="dialog"] button');
    (dialogButtons[dialogButtons.length - 1] as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(toastService.error).toHaveBeenCalledWith('No se pudo publicar el producto.');
  });

  it('shows the backend message when a confirmed action fails', async () => {
    authenticated = true;
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    catalog.publish.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: {
              error: 'producto_no_encontrado',
              message: 'El producto no existe para la cuenta',
            },
          }),
      ),
    );
    await createView();

    findButton('Publicar').click();
    await fixture.whenStable();

    const dialogButtons = fixture.nativeElement.querySelectorAll('[role="dialog"] button');
    (dialogButtons[dialogButtons.length - 1] as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(toastService.error).toHaveBeenCalledWith('El producto no existe para la cuenta');
  });

  it('ignores a confirmation without a pending action', async () => {
    await createView();

    fixture.componentInstance.confirmAction();

    expect(catalog.publish).not.toHaveBeenCalled();
  });

  it('publishes only after confirming the dialog', async () => {
    authenticated = true;
    catalog.localGroup.set([
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    ]);
    catalog.publish.mockReturnValue(of(buildProduct({ id: 'server-1' })));
    await createView();

    findButton('Publicar').click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();
    expect(catalog.publish).not.toHaveBeenCalled();

    const dialogButtons = fixture.nativeElement.querySelectorAll('[role="dialog"] button');
    (dialogButtons[dialogButtons.length - 1] as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(catalog.publish).toHaveBeenCalled();
  });

  it('shows a success toast for a saved product and clears the query parameter', async () => {
    activatedRoute.snapshot = {
      queryParamMap: convertToParamMap({ guardado: 'producto' }),
    };
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await createView();

    expect(toastService.success).toHaveBeenCalledWith('Producto guardado.');
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { guardado: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });
});
