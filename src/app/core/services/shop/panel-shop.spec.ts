import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { DEFAULT_SHOP_THEME } from '../../constants/shop-theme';
import { Shop, ShopTheme } from '../../models/shop';
import { PanelShop, ServerShop, ShopSaveInput } from './panel-shop';

describe('PanelShop', () => {
  let panelShop: PanelShop;
  let httpTesting: HttpTestingController;

  const shopUrl = `${environment.apiBaseUrl}/panel/shop`;
  const theme: ShopTheme = {
    headerBackground: '#101010',
    headerBorder: '#202020',
    primary: '#303030',
    accent: '#404040',
    componentBorder: '#505050',
  };
  const saveInput: ShopSaveInput = {
    name: 'Mi tienda',
    description: 'Productos artesanales',
    theme,
    logoFile: null,
    removeLogo: false,
    slug: 'mi-tienda',
    publicId: null,
  };

  const readValue = (body: FormData, key: string): FormDataEntryValue | null => body.get(key);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    panelShop = TestBed.inject(PanelShop);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('gets the shop under the panel shop boundary with credentials', () => {
    let result: Shop | null | undefined;
    panelShop.get().subscribe((value) => (result = value));

    const request = httpTesting.expectOne(shopUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ name: 'Mi tienda', description: 'Productos artesanales' });

    expect(result).toEqual({
      name: 'Mi tienda',
      description: 'Productos artesanales',
      theme: DEFAULT_SHOP_THEME,
      logoUrl: null,
      slug: '',
      publicId: null,
    });
  });

  it('maps slug and publicId from the server response', () => {
    let result: Shop | null | undefined;
    panelShop.get().subscribe((value) => (result = value));

    const request = httpTesting.expectOne(shopUrl);
    const server: ServerShop = {
      name: 'Mi tienda',
      slug: 'mi-tienda',
      publicId: 'ab12',
    };
    request.flush(server);

    expect(result?.slug).toBe('mi-tienda');
    expect(result?.publicId).toBe('ab12');
  });

  it('maps flat colors and logo from the server response', () => {
    let result: Shop | null | undefined;
    panelShop.get().subscribe((value) => (result = value));

    const request = httpTesting.expectOne(shopUrl);
    const server: ServerShop = {
      name: 'Mi tienda',
      description: null,
      primary: '#123456',
      logoUrl: 'https://cdn.example/logo.png',
    };
    request.flush(server);

    expect(result?.theme).toEqual({ ...DEFAULT_SHOP_THEME, primary: '#123456' });
    expect(result?.logoUrl).toBe('https://cdn.example/logo.png');
  });

  it('maps a nested theme payload', () => {
    let result: Shop | null | undefined;
    panelShop.get().subscribe((value) => (result = value));

    const request = httpTesting.expectOne(shopUrl);
    request.flush({
      name: 'Mi tienda',
      description: null,
      theme: { accent: '#abcdef' },
    });

    expect(result?.theme).toEqual({ ...DEFAULT_SHOP_THEME, accent: '#abcdef' });
  });

  it('returns null when the account does not have a shop yet', () => {
    let result: Shop | null | undefined;
    panelShop.get().subscribe((value) => (result = value));

    const request = httpTesting.expectOne(shopUrl);
    request.flush({ message: 'not found' }, { status: 404, statusText: 'Not Found' });

    expect(result).toBeNull();
  });

  it('propagates unexpected load errors', () => {
    let status: number | undefined;
    panelShop.get().subscribe({
      error: (error: { status?: number }) => (status = error.status),
    });

    const request = httpTesting.expectOne(shopUrl);
    request.flush('failure', { status: 500, statusText: 'Server Error' });

    expect(status).toBe(500);
  });

  it('saves the shop as multipart form data with name, description and colors', () => {
    let result: Shop | undefined;
    panelShop.save(saveInput).subscribe((value) => (result = value));

    const request = httpTesting.expectOne(shopUrl);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);

    const body = request.request.body as FormData;
    expect(body instanceof FormData).toBe(true);
    expect(readValue(body, 'name')).toBe('Mi tienda');
    expect(readValue(body, 'description')).toBe('Productos artesanales');
    expect(readValue(body, 'slug')).toBe('mi-tienda');
    expect(readValue(body, 'publicId')).toBeNull();
    expect(readValue(body, 'headerBackground')).toBe('#101010');
    expect(readValue(body, 'headerBorder')).toBe('#202020');
    expect(readValue(body, 'primary')).toBe('#303030');
    expect(readValue(body, 'accent')).toBe('#404040');
    expect(readValue(body, 'componentBorder')).toBe('#505050');
    expect(readValue(body, 'logo')).toBeNull();
    expect(readValue(body, 'removeLogo')).toBeNull();

    request.flush({ name: 'Mi tienda', description: 'Productos artesanales', ...theme });
    expect(result?.theme).toEqual(theme);
  });

  it('sends slug always and publicId only when the shop has one', () => {
    let result: Shop | undefined;
    panelShop
      .save({ ...saveInput, slug: 'mi-tienda', publicId: 'ab12' })
      .subscribe((value) => (result = value));

    const request = httpTesting.expectOne(shopUrl);
    const body = request.request.body as FormData;
    expect(readValue(body, 'slug')).toBe('mi-tienda');
    expect(readValue(body, 'publicId')).toBe('ab12');
    expect(readValue(body, 'name')).toBe('Mi tienda');
    expect(readValue(body, 'description')).toBe('Productos artesanales');

    request.flush({ name: 'Mi tienda', slug: 'mi-tienda', publicId: 'ab12' });
    expect(result?.slug).toBe('mi-tienda');
    expect(result?.publicId).toBe('ab12');
  });

  it('only calls the panel shop boundary', () => {
    let loadedShop: Shop | null | undefined;
    panelShop.get().subscribe((value) => (loadedShop = value));
    httpTesting.expectOne(shopUrl).flush({ name: 'Mi tienda' });
    expect(loadedShop?.name).toBe('Mi tienda');

    let savedShop: Shop | undefined;
    panelShop.save(saveInput).subscribe((value) => (savedShop = value));
    httpTesting.expectOne(shopUrl).flush({ name: 'Mi tienda' });
    expect(savedShop?.name).toBe('Mi tienda');

    httpTesting.verify();
  });

  it('sends an empty description when it is null', () => {
    panelShop.save({ ...saveInput, description: null }).subscribe();

    const request = httpTesting.expectOne(shopUrl);
    const body = request.request.body as FormData;
    expect(readValue(body, 'description')).toBe('');
    request.flush({ name: 'Mi tienda', description: null });
  });

  it('attaches the logo file only when there is a pending selection', () => {
    const logoFile = new File(['logo'], 'logo.png', { type: 'image/png' });
    panelShop.save({ ...saveInput, logoFile }).subscribe();

    const request = httpTesting.expectOne(shopUrl);
    const body = request.request.body as FormData;
    const logo = readValue(body, 'logo');
    expect(logo).toBeInstanceOf(File);
    expect((logo as File).name).toBe('logo.png');
    expect(readValue(body, 'removeLogo')).toBeNull();
    request.flush({ name: 'Mi tienda', description: null });
  });

  it('sends removeLogo=true when the existing logo is removed', () => {
    panelShop.save({ ...saveInput, removeLogo: true }).subscribe();

    const request = httpTesting.expectOne(shopUrl);
    const body = request.request.body as FormData;
    expect(readValue(body, 'removeLogo')).toBe('true');
    expect(readValue(body, 'logo')).toBeNull();
    request.flush({ name: 'Mi tienda', description: null });
  });

  it('never sends both a new logo and removeLogo', () => {
    const logoFile = new File(['logo'], 'logo.png', { type: 'image/png' });
    panelShop.save({ ...saveInput, logoFile, removeLogo: true }).subscribe();

    const request = httpTesting.expectOne(shopUrl);
    const body = request.request.body as FormData;
    expect(readValue(body, 'logo')).toBeInstanceOf(File);
    expect(readValue(body, 'removeLogo')).toBeNull();
    request.flush({ name: 'Mi tienda', description: null });
  });

  it('propagates a save error', () => {
    let status: number | undefined;
    panelShop.save(saveInput).subscribe({
      error: (error: { status?: number }) => (status = error.status),
    });

    const request = httpTesting.expectOne(shopUrl);
    request.flush('missing', { status: 404, statusText: 'Not Found' });

    expect(status).toBe(404);
  });
});
