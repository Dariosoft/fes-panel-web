import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { CatalogProduct, EditableProduct } from '../../models/catalog-product';
import { PanelCatalog } from './panel-catalog';

describe('PanelCatalog', () => {
  let panelCatalog: PanelCatalog;
  let httpTesting: HttpTestingController;

  const baseUrl = `${environment.apiBaseUrl}/panel/catalog`;
  const editable: EditableProduct = {
    name: 'Mate',
    price: 1500,
    currency: 'ARS',
    stock: 3,
    description: 'Mate de madera',
    images: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    panelCatalog = TestBed.inject(PanelCatalog);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('lists products with credentials under the panel catalog boundary', () => {
    panelCatalog.list().subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush([]);
  });

  it('maps server ownership, origin and images from the API payload', () => {
    let products: CatalogProduct[] | undefined;
    panelCatalog.list().subscribe((result) => (products = result));

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    request.flush([
      {
        id: 'product-1',
        ownerAccountId: 'account-1',
        name: 'Mate',
        price: 1500,
        currency: 'ARS',
        stock: null,
        description: 'Mate de madera',
        stage: 'draft',
        images: [{ id: 'image-1', url: 'https://api/catalog/images/image-1' }],
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);

    expect(products?.[0].owned).toBe(true);
    expect(products?.[0].origin).toBe('server');
    expect(products?.[0].stock).toBeUndefined();
    expect(products?.[0].description).toBe('Mate de madera');
    expect(products?.[0].category).toBeNull();
    expect(products?.[0].images).toEqual([
      { id: 'image-1', url: 'https://api/catalog/images/image-1' },
    ]);
  });

  it('maps the product category from the API payload', () => {
    let products: CatalogProduct[] | undefined;
    panelCatalog.list().subscribe((result) => (products = result));

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    request.flush([
      {
        id: 'product-1',
        ownerAccountId: 'account-1',
        name: 'Mate',
        price: 1500,
        currency: 'ARS',
        stock: null,
        description: null,
        stage: 'draft',
        category: { id: 'category-1', name: 'Mates', order: 2 },
        images: [],
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);

    expect(products?.[0].category).toEqual({ id: 'category-1', name: 'Mates', order: 2 });
  });

  it('treats products without an owner as unowned', () => {
    let products: CatalogProduct[] | undefined;
    panelCatalog.list().subscribe((result) => (products = result));

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    request.flush([
      {
        id: 'product-2',
        ownerAccountId: null,
        name: 'Termo',
        price: 2500,
        currency: 'USD',
        stock: 5,
        stage: 'published',
        images: [],
        createdAt: '2026-01-02T00:00:00Z',
      },
    ]);

    expect(products?.[0].owned).toBe(false);
    expect(products?.[0].description).toBeNull();
  });

  it('adds the name filter to the list request', () => {
    panelCatalog.list('mat').subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products?name=mat`);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush([]);
  });

  it('creates products as multipart with credentials', () => {
    const file = new File(['image'], 'mate.png', { type: 'image/png' });

    panelCatalog.create({ ...editable, images: [{ id: 'image-1', file, name: 'mate.png' }] }).subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);

    const body = request.request.body as FormData;
    expect(body.get('name')).toBe('Mate');
    expect(body.get('price')).toBe('1500');
    expect(body.get('currency')).toBe('ARS');
    expect(body.get('stock')).toBe('3');
    expect(body.get('description')).toBe('Mate de madera');
    expect(body.get('images')).toBeInstanceOf(File);
    request.flush({});
  });

  it('sends an empty description to clear it', () => {
    panelCatalog.create({ ...editable, description: null }).subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    const body = request.request.body as FormData;
    expect(body.get('description')).toBe('');
    request.flush({});
  });

  it('adds categoryId only when it is defined', () => {
    panelCatalog.create({ ...editable, categoryId: 'category-1' }).subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    const body = request.request.body as FormData;
    expect(body.get('categoryId')).toBe('category-1');
    expect(body.get('categoryName')).toBeNull();
    request.flush({});
  });

  it('adds categoryName only when it is defined', () => {
    panelCatalog.create({ ...editable, categoryName: 'Mates' }).subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    const body = request.request.body as FormData;
    expect(body.get('categoryId')).toBeNull();
    expect(body.get('categoryName')).toBe('Mates');
    request.flush({});
  });

  it('omits empty category fields from FormData', () => {
    panelCatalog.create({ ...editable, categoryId: '   ', categoryName: '' }).subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    const body = request.request.body as FormData;
    expect(body.get('categoryId')).toBeNull();
    expect(body.get('categoryName')).toBeNull();
    request.flush({});
  });

  it('maps the category returned after creating a product', () => {
    let created: CatalogProduct | undefined;
    panelCatalog
      .create({ ...editable, categoryName: 'Nueva' })
      .subscribe((result) => (created = result));

    const request = httpTesting.expectOne(`${baseUrl}/products`);
    request.flush({
      id: 'product-1',
      ownerAccountId: 'account-1',
      name: 'Mate',
      price: 1500,
      currency: 'ARS',
      stock: 3,
      description: null,
      stage: 'draft',
      category: { id: 'category-9', name: 'Nueva' },
      images: [],
      createdAt: '2026-01-01T00:00:00Z',
    });

    expect(created?.category).toEqual({ id: 'category-9', name: 'Nueva' });
  });

  it('updates products under the product path with credentials', () => {
    panelCatalog.update({ ...editable, id: 'product-1', categoryId: 'category-1' }).subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products/product-1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    const body = request.request.body as FormData;
    expect(body.get('categoryId')).toBe('category-1');
    request.flush({});
  });

  it('deletes products under the product path with credentials', () => {
    panelCatalog.delete('product-1').subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/products/product-1`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.withCredentials).toBe(true);
    request.flush(null);
  });

  it('publishes and unpublishes products with credentials', () => {
    panelCatalog.publish('product-1').subscribe();
    panelCatalog.unpublish('product-1').subscribe();

    const publishRequest = httpTesting.expectOne(`${baseUrl}/products/product-1/publish`);
    expect(publishRequest.request.method).toBe('POST');
    expect(publishRequest.request.withCredentials).toBe(true);
    publishRequest.flush({});

    const unpublishRequest = httpTesting.expectOne(`${baseUrl}/products/product-1/unpublish`);
    expect(unpublishRequest.request.method).toBe('POST');
    expect(unpublishRequest.request.withCredentials).toBe(true);
    unpublishRequest.flush({});
  });

  it('publishes the whole catalog with credentials', () => {
    panelCatalog.publishCatalog().subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/publish`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ published: 0 });
  });
});
