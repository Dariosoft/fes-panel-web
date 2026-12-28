import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { CATALOG_STORAGE_KEYS } from '../../constants/catalog-storage-keys';
import { PRODUCT_ORIGIN } from '../../constants/product-origin';
import { PRODUCT_STAGE } from '../../constants/product-stage';
import { CatalogPage } from '../../models/catalog-page';
import { CatalogProduct } from '../../models/catalog-product';
import { Session } from '../session/session';
import { Catalog } from './catalog';
import { LocalCatalog } from './local-catalog';

describe('Catalog', () => {
  let catalog: Catalog;
  let localCatalog: LocalCatalog;
  let httpTesting: HttpTestingController;
  let authenticated: boolean;
  let openAuthentication: ReturnType<typeof vi.fn>;

  const productsUrl = `${environment.apiBaseUrl}/panel/catalog/products`;
  const listUrl = (query = 'page=1&size=24'): string => `${productsUrl}?${query}`;
  const pageOf = <T>(items: T[], overrides: Partial<CatalogPage<T>> = {}): CatalogPage<T> => ({
    items,
    page: 1,
    size: 24,
    totalItems: items.length,
    totalPages: items.length > 0 ? 1 : 0,
    ...overrides,
  });

  const buildProduct = (
    overrides: Partial<CatalogProduct> & { ownerAccountId?: string | null },
  ): CatalogProduct & { ownerAccountId: string | null } => {
    const owned = overrides.owned ?? true;
    return {
      id: 'product-1',
      name: 'Mate',
      price: 1500,
      currency: 'ARS',
      description: null,
      category: null,
      stage: PRODUCT_STAGE.draft,
      owned,
      origin: PRODUCT_ORIGIN.server,
      images: [],
      createdAt: '2026-10-01T12:00:00.000Z',
      ownerAccountId: owned ? 'account-1' : null,
      ...overrides,
    };
  };

  beforeEach(() => {
    sessionStorage.clear();
    authenticated = false;
    openAuthentication = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Session, useValue: { authenticated: () => authenticated, openAuthentication } },
      ],
    });
    catalog = TestBed.inject(Catalog);
    localCatalog = TestBed.inject(LocalCatalog);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    sessionStorage.clear();
  });

  it('shows only local products without a session', () => {
    localCatalog.upsert(
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    );

    catalog.load();

    expect(catalog.localGroup()).toHaveLength(1);
    expect(catalog.accountGroup()).toHaveLength(0);
  });

  it('shows local and account products with a session', () => {
    authenticated = true;
    localCatalog.upsert(
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    );

    catalog.load();
    httpTesting.expectOne(listUrl()).flush(
      pageOf([
        buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.draft }),
        buildProduct({ id: 'server-2', stage: PRODUCT_STAGE.published }),
      ]),
    );

    expect(catalog.localGroup()).toHaveLength(1);
    expect(catalog.accountGroup()).toHaveLength(2);
  });

  it('orders products by creation date, newest first', () => {
    authenticated = true;

    catalog.load();
    httpTesting.expectOne(listUrl()).flush(
      pageOf([
        buildProduct({ id: 'old', createdAt: '2026-09-01T12:00:00.000Z' }),
        buildProduct({ id: 'new', createdAt: '2026-10-01T12:00:00.000Z' }),
      ]),
    );

    expect(catalog.accountGroup().map((product) => product.id)).toEqual(['new', 'old']);
  });

  it('requests the backend once with the applied name filter', () => {
    authenticated = true;

    catalog.load();
    httpTesting.expectOne(listUrl()).flush(
      pageOf([
        buildProduct({ id: 'mate', name: 'Mate' }),
        buildProduct({ id: 'termo', name: 'Termo' }),
      ]),
    );

    catalog.setQuery({ name: 'mat', page: 1 });

    httpTesting
      .expectOne(listUrl('name=mat&page=1&size=24'))
      .flush(pageOf([buildProduct({ id: 'mate', name: 'Mate' })]));

    expect(catalog.accountGroup().map((product) => product.id)).toEqual(['mate']);
  });

  it('requests the selected page and size and stores pagination metadata', () => {
    authenticated = true;

    catalog.load();
    httpTesting.expectOne(listUrl()).flush(
      pageOf([buildProduct({ id: 'server-1' })], { totalItems: 60, totalPages: 3 }),
    );

    catalog.setQuery({ page: 2, size: 48 });

    httpTesting.expectOne(listUrl('page=2&size=48')).flush(
      pageOf([buildProduct({ id: 'server-2' })], {
        page: 2,
        size: 48,
        totalItems: 60,
        totalPages: 2,
      }),
    );

    expect(catalog.page()).toBe(2);
    expect(catalog.size()).toBe(48);
    expect(catalog.totalItems()).toBe(60);
    expect(catalog.totalPages()).toBe(2);
    expect(catalog.accountGroup().map((product) => product.id)).toEqual(['server-2']);
  });

  it('saves locally without touching the network when there is no session', () => {
    catalog.save({ name: 'Mate', price: 1500, currency: 'ARS', description: null, images: [] }).subscribe();

    expect(catalog.localGroup()).toHaveLength(1);
    expect(catalog.localGroup()[0]).toMatchObject({
      name: 'Mate',
      origin: PRODUCT_ORIGIN.local,
      owned: false,
      stage: PRODUCT_STAGE.draft,
    });
  });

  it('creates a server draft with credentials when there is a session', () => {
    authenticated = true;

    let saved: CatalogProduct | undefined;
    catalog
      .save({ name: 'Mate', price: 1500, currency: 'ARS', description: null, images: [] })
      .subscribe((product) => (saved = product));

    const request = httpTesting.expectOne(productsUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    request.flush(buildProduct({ id: 'server-9', name: 'Mate' }));

    expect(saved?.id).toBe('server-9');
    expect(catalog.accountGroup().map((product) => product.id)).toEqual(['server-9']);
  });

  it('updates an existing server product with credentials', () => {
    authenticated = true;
    catalog.load();
    httpTesting
      .expectOne(listUrl())
      .flush(pageOf([buildProduct({ id: 'server-1', name: 'Mate' })]));

    catalog
      .save({ id: 'server-1', name: 'Mate imperial', price: 1800, currency: 'ARS', description: null, images: [] })
      .subscribe();

    const request = httpTesting.expectOne(`${productsUrl}/server-1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    request.flush(buildProduct({ id: 'server-1', name: 'Mate imperial' }));

    expect(catalog.accountGroup()[0].name).toBe('Mate imperial');
  });

  it('keeps editing a local product locally even with a session', () => {
    authenticated = true;
    localCatalog.upsert(
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    );
    catalog.load();
    httpTesting.expectOne(listUrl()).flush(pageOf([]));

    catalog
      .save({ id: 'local-1', name: 'Mate editado', price: 900, currency: 'ARS', description: null, images: [] })
      .subscribe();

    expect(catalog.localGroup()[0].name).toBe('Mate editado');
  });

  it('shows an error and no account products when the server fails', () => {
    authenticated = true;

    catalog.load();
    httpTesting.expectOne(listUrl()).flush('error', { status: 503, statusText: 'Unavailable' });

    expect(catalog.accountGroup()).toHaveLength(0);
    expect(catalog.error()).toBe('No se pudieron cargar los productos de tu cuenta.');
    expect(catalog.loading()).toBe(false);
  });

  it('exposes the backend message when loading products fails', () => {
    authenticated = true;

    catalog.load();
    httpTesting.expectOne(listUrl()).flush(
      { error: 'no_autenticado', message: 'Debes iniciar sesión para operar el catálogo.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(catalog.error()).toBe('Debes iniciar sesión para operar el catálogo.');
  });

  it('propagates backend errors while resolving a product for editing', () => {
    authenticated = true;
    let failure: unknown;

    catalog.getProduct('missing').subscribe({ error: (error: unknown) => (failure = error) });

    const request = httpTesting.expectOne((candidate) => candidate.url === productsUrl);
    request.flush(
      { error: 'servicio_no_disponible', message: 'El servicio de catálogo no está disponible.' },
      { status: 503, statusText: 'Service Unavailable' },
    );

    expect(failure).toBeInstanceOf(HttpErrorResponse);
  });

  it('publishes a server draft', () => {
    authenticated = true;
    catalog.load();
    httpTesting
      .expectOne(listUrl())
      .flush(pageOf([buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.draft })]));

    catalog.publish(catalog.accountGroup()[0]).subscribe();

    const request = httpTesting.expectOne(`${productsUrl}/server-1/publish`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    request.flush(buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.published }));

    expect(catalog.accountGroup()[0].stage).toBe(PRODUCT_STAGE.published);
  });

  it('creates and publishes a local product without owner', () => {
    authenticated = true;
    localCatalog.upsert(
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    );
    catalog.load();
    httpTesting.expectOne(listUrl()).flush(pageOf([]));

    catalog.publish(catalog.localGroup()[0]).subscribe();

    const createRequest = httpTesting.expectOne(productsUrl);
    expect(createRequest.request.method).toBe('POST');
    createRequest.flush(buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.draft }));

    const publishRequest = httpTesting.expectOne(`${productsUrl}/server-1/publish`);
    publishRequest.flush(
      buildProduct({ id: 'server-1', owned: true, stage: PRODUCT_STAGE.published }),
    );

    expect(catalog.localGroup()).toHaveLength(0);
    expect(catalog.accountGroup()[0]).toMatchObject({ id: 'server-1', owned: true });
  });

  it('unpublishes an owned product', () => {
    authenticated = true;
    catalog.load();
    httpTesting
      .expectOne(listUrl())
      .flush(pageOf([buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.published })]));

    catalog.unpublish(catalog.accountGroup()[0]).subscribe();

    const request = httpTesting.expectOne(`${productsUrl}/server-1/unpublish`);
    expect(request.request.method).toBe('POST');
    request.flush(buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.draft }));

    expect(catalog.accountGroup()[0].stage).toBe(PRODUCT_STAGE.draft);
  });

  it('deletes an owned product on the server', () => {
    authenticated = true;
    catalog.load();
    httpTesting
      .expectOne(listUrl())
      .flush(
        pageOf([
          buildProduct({ id: 'server-1' }),
          buildProduct({ id: 'server-2', name: 'Termo' }),
        ]),
      );

    catalog.remove(catalog.accountGroup().find((product) => product.id === 'server-1')!).subscribe();

    const request = httpTesting.expectOne(`${productsUrl}/server-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);

    expect(catalog.accountGroup().map((product) => product.id)).toEqual(['server-2']);
  });

  it('deletes a local product without using the network', () => {
    localCatalog.upsert(
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    );
    catalog.load();

    catalog.remove(catalog.localGroup()[0]).subscribe();

    expect(catalog.localGroup()).toHaveLength(0);
  });

  it('publishes the whole catalog taking ownership of local drafts', () => {
    authenticated = true;
    localCatalog.upsert(
      buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    );
    catalog.load();
    httpTesting
      .expectOne(listUrl())
      .flush(pageOf([buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.draft })]));

    catalog.publishCatalog().subscribe();

    httpTesting.expectOne(productsUrl).flush(buildProduct({ id: 'server-2' }));

    const publishRequest = httpTesting.expectOne(`${environment.apiBaseUrl}/panel/catalog/publish`);
    publishRequest.flush({ published: 2 });

    httpTesting
      .expectOne(listUrl())
      .flush(
        pageOf([
          buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.published }),
          buildProduct({ id: 'server-2', stage: PRODUCT_STAGE.published }),
        ]),
      );

    expect(catalog.localGroup()).toHaveLength(0);
    expect(catalog.accountGroup().every((product) => product.stage === PRODUCT_STAGE.published)).toBe(
      true,
    );
  });

  it('remembers a 401 and retries the operation once when the session returns', () => {
    authenticated = true;
    catalog
      .save({ name: 'Mate', price: 1500, currency: 'ARS', description: null, images: [] })
      .subscribe({ error: () => undefined });

    httpTesting.expectOne(productsUrl).flush('unauthorized', {
      status: 401,
      statusText: 'Unauthorized',
    });

    expect(openAuthentication).toHaveBeenCalled();
    expect(sessionStorage.getItem(CATALOG_STORAGE_KEYS.pendingOperation)).toContain('save');

    catalog.resumePending();
    const retry = httpTesting.expectOne(productsUrl);
    expect(retry.request.method).toBe('POST');
    retry.flush(buildProduct({ id: 'server-9' }));

    httpTesting.expectOne(listUrl()).flush(pageOf([]));

    expect(sessionStorage.getItem(CATALOG_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('preserves categoryId when retrying a saved product after 401', () => {
    authenticated = true;
    catalog
      .save({
        name: 'Mate',
        price: 1500,
        currency: 'ARS',
        description: null,
        images: [],
        categoryId: 'category-1',
      })
      .subscribe({ error: () => undefined });

    const request = httpTesting.expectOne(productsUrl);
    expect((request.request.body as FormData).get('categoryId')).toBe('category-1');
    request.flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(openAuthentication).toHaveBeenCalled();
    const pending = sessionStorage.getItem(CATALOG_STORAGE_KEYS.pendingOperation);
    expect(pending).toContain('categoryId');
    expect(pending).toContain('category-1');

    catalog.resumePending();
    const retry = httpTesting.expectOne(productsUrl);
    expect(retry.request.method).toBe('POST');
    expect((retry.request.body as FormData).get('categoryId')).toBe('category-1');
    retry.flush(buildProduct({ id: 'server-9', category: { id: 'category-1', name: 'Mates' } }));
    httpTesting.expectOne(listUrl()).flush(pageOf([]));

    expect(sessionStorage.getItem(CATALOG_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('preserves categoryName when retrying an update after 401', () => {
    authenticated = true;
    catalog
      .save({
        id: 'server-1',
        name: 'Mate',
        price: 1500,
        currency: 'ARS',
        description: null,
        images: [],
        categoryName: 'Nueva',
      })
      .subscribe({ error: () => undefined });

    const request = httpTesting.expectOne(`${productsUrl}/server-1`);
    expect((request.request.body as FormData).get('categoryName')).toBe('Nueva');
    request.flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

    catalog.resumePending();
    const retry = httpTesting.expectOne(`${productsUrl}/server-1`);
    expect(retry.request.method).toBe('PUT');
    expect((retry.request.body as FormData).get('categoryName')).toBe('Nueva');
    retry.flush(buildProduct({ id: 'server-1', category: { id: 'category-1', name: 'Nueva' } }));
    httpTesting.expectOne(listUrl()).flush(pageOf([]));

    expect(sessionStorage.getItem(CATALOG_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('discards the pending operation when the retry fails again', () => {
    authenticated = true;
    catalog.publish(buildProduct({ id: 'server-1' })).subscribe({ error: () => undefined });

    httpTesting.expectOne(`${productsUrl}/server-1/publish`).flush('unauthorized', {
      status: 401,
      statusText: 'Unauthorized',
    });

    catalog.resumePending();
    httpTesting.expectOne(`${productsUrl}/server-1/publish`).flush('unauthorized', {
      status: 401,
      statusText: 'Unauthorized',
    });

    expect(sessionStorage.getItem(CATALOG_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('stores and returns the local product description', () => {
    catalog
      .save({ name: 'Mate', price: 1500, currency: 'ARS', description: 'Hola', images: [] })
      .subscribe();

    expect(catalog.localGroup()[0].description).toBe('Hola');
  });

  it('keeps the local description when publishing', () => {
    authenticated = true;
    localCatalog.upsert(
      buildProduct({
        id: 'local-1',
        origin: PRODUCT_ORIGIN.local,
        owned: false,
        description: 'Hola',
      }),
    );
    catalog.load();
    httpTesting.expectOne(listUrl()).flush(pageOf([]));

    catalog.publish(catalog.localGroup()[0]).subscribe();

    const createRequest = httpTesting.expectOne(productsUrl);
    expect(createRequest.request.method).toBe('POST');
    expect((createRequest.request.body as FormData).get('description')).toBe('Hola');
    createRequest.flush(buildProduct({ id: 'server-1' }));

    httpTesting
      .expectOne(`${productsUrl}/server-1/publish`)
      .flush(buildProduct({ id: 'server-1', stage: PRODUCT_STAGE.published }));
  });

  it('reads legacy local products without description as null', () => {
    const legacy = {
      ...buildProduct({ id: 'local-1', origin: PRODUCT_ORIGIN.local, owned: false }),
    };
    delete (legacy as Partial<CatalogProduct>).description;
    sessionStorage.setItem(CATALOG_STORAGE_KEYS.localProducts, JSON.stringify([legacy]));

    catalog.load();

    expect(catalog.localGroup()[0].description).toBeNull();
  });
});
