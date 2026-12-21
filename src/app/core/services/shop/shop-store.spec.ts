import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { DEFAULT_SHOP_THEME } from '../../constants/shop-theme';
import { Shop } from '../../models/shop';
import { PanelShop, ShopSaveInput } from './panel-shop';
import { SHOP_LOAD_ERROR_MESSAGE, SHOP_SAVE_ERROR_MESSAGE, ShopStore } from './shop-store';

describe('ShopStore', () => {
  let store: ShopStore;
  let panelShop: {
    get: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };

  const shop: Shop = {
    name: 'Mi tienda',
    description: 'Productos artesanales',
    theme: DEFAULT_SHOP_THEME,
    logoUrl: null,
    slug: 'mi-tienda',
    publicId: 'ab12',
  };
  const saveInput: ShopSaveInput = {
    name: 'Mi tienda',
    description: 'Productos artesanales',
    theme: DEFAULT_SHOP_THEME,
    logoFile: null,
    removeLogo: false,
    slug: 'mi-tienda',
    publicId: 'ab12',
  };

  beforeEach(() => {
    panelShop = { get: vi.fn(), save: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: PanelShop, useValue: panelShop }],
    });
    store = TestBed.inject(ShopStore);
  });

  it('loads the shop and clears the loading state', () => {
    const response = new Subject<Shop | null>();
    panelShop.get.mockReturnValue(response.asObservable());

    store.load();
    expect(store.loading()).toBe(true);
    expect(store.loadError()).toBeNull();

    response.next(shop);
    response.complete();

    expect(store.loading()).toBe(false);
    expect(store.shop()).toEqual(shop);
    expect(store.notFound()).toBe(false);
  });

  it('marks the shop as not found when the API returns no shop', () => {
    panelShop.get.mockReturnValue(of(null));

    store.load();

    expect(store.notFound()).toBe(true);
    expect(store.shop()).toBeNull();
    expect(store.loadError()).toBeNull();
    expect(store.loading()).toBe(false);
  });

  it('reports a load error and retries', () => {
    panelShop.get.mockReturnValueOnce(throwError(() => new Error('boom')));

    store.load();

    expect(store.loadError()).toBe(SHOP_LOAD_ERROR_MESSAGE);
    expect(store.loading()).toBe(false);

    panelShop.get.mockReturnValueOnce(of(shop));
    store.retry();

    expect(store.loadError()).toBeNull();
    expect(store.shop()).toEqual(shop);
  });

  it('exposes the backend message when loading fails', () => {
    const backendMessage = 'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.';
    panelShop.get.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: { error: 'servicio_no_disponible', message: backendMessage },
          }),
      ),
    );

    store.load();

    expect(store.loadError()).toBe(backendMessage);
    expect(store.loading()).toBe(false);
  });

  it('saves the shop and marks it as saved', () => {
    const response = new Subject<Shop>();
    panelShop.save.mockReturnValue(response.asObservable());
    let emitted: Shop | undefined;

    store.save(saveInput).subscribe((saved) => (emitted = saved));
    expect(store.saving()).toBe(true);

    response.next(shop);
    response.complete();

    expect(panelShop.save).toHaveBeenCalledWith(saveInput);
    expect(store.saving()).toBe(false);
    expect(store.saved()).toBe(true);
    expect(store.shop()).toEqual(shop);
    expect(emitted).toEqual(shop);
  });

  it('updates the shop with the slug and publicId returned for a new shop', () => {
    const newShopInput: ShopSaveInput = {
      ...saveInput,
      name: 'Tienda nueva',
      slug: 'tienda-nueva',
      publicId: null,
    };
    const savedShop: Shop = {
      ...shop,
      name: 'Tienda nueva',
      slug: 'tienda-nueva',
      publicId: 'xy99',
    };
    panelShop.save.mockReturnValue(of(savedShop));
    let emitted: Shop | undefined;

    store.save(newShopInput).subscribe((saved) => (emitted = saved));

    expect(panelShop.save).toHaveBeenCalledWith(newShopInput);
    expect(store.shop()).toEqual(savedShop);
    expect(store.shop()?.slug).toBe('tienda-nueva');
    expect(store.shop()?.publicId).toBe('xy99');
    expect(store.notFound()).toBe(false);
    expect(emitted).toEqual(savedShop);
  });

  it('saves the appearance and exposes the returned theme and logo', () => {
    const themedShop: Shop = {
      ...shop,
      theme: { ...DEFAULT_SHOP_THEME, primary: '#000000' },
      logoUrl: 'https://cdn.example/logo.png',
    };
    const logoFile = new File(['logo'], 'logo.png', { type: 'image/png' });
    panelShop.save.mockReturnValue(of(themedShop));
    let emitted: Shop | undefined;

    store
      .save({ ...saveInput, theme: themedShop.theme, logoFile })
      .subscribe((saved) => (emitted = saved));

    expect(panelShop.save).toHaveBeenCalledWith(
      expect.objectContaining({ theme: themedShop.theme, logoFile }),
    );
    expect(store.saving()).toBe(false);
    expect(store.saved()).toBe(true);
    expect(store.shop()).toEqual(themedShop);
    expect(emitted).toEqual(themedShop);
  });

  it('keeps the loaded shop and reports an error when saving fails', () => {
    panelShop.get.mockReturnValue(of(shop));
    store.load();

    panelShop.save.mockReturnValue(throwError(() => new Error('boom')));
    let errored = false;

    store
      .save({
        name: 'Otra tienda',
        description: null,
        theme: DEFAULT_SHOP_THEME,
        logoFile: null,
        removeLogo: false,
        slug: 'otra-tienda',
        publicId: 'ab12',
      })
      .subscribe({ error: () => (errored = true) });

    expect(errored).toBe(true);
    expect(store.saving()).toBe(false);
    expect(store.saveError()).toBe(SHOP_SAVE_ERROR_MESSAGE);
    expect(store.saved()).toBe(false);
    expect(store.shop()).toEqual(shop);
    expect(store.shop()?.slug).toBe('mi-tienda');
    expect(store.shop()?.publicId).toBe('ab12');
  });

  it('exposes the backend message when saving fails with a validation error', () => {
    const backendMessage =
      'El slug solo puede tener minúsculas, números y guiones simples de hasta 80 caracteres.';
    panelShop.save.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { error: 'VALIDATION_ERROR', message: backendMessage },
          }),
      ),
    );

    store.save(saveInput).subscribe({ error: () => undefined });

    expect(store.saveError()).toBe(backendMessage);
  });
});
