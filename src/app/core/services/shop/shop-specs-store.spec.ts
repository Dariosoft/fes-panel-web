import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ShopSpec, ShopSpecUpdate } from '../../models/shop-spec';
import { Session } from '../session/session';
import { PanelShopSpecs } from './panel-shop-specs';
import {
  SHOP_SPECS_LOAD_ERROR_MESSAGE,
  SHOP_SPECS_SAVE_ERROR_MESSAGE,
  ShopSpecsStore,
} from './shop-specs-store';

describe('ShopSpecsStore', () => {
  let store: ShopSpecsStore;
  let panelShopSpecs: {
    get: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let openAuthentication: ReturnType<typeof vi.fn>;

  const spec: ShopSpec = {
    id: 'spec-1',
    shopId: 'shop-1',
    whatsappPhone: '+5491123456789',
    contactEmail: 'ventas@tienda.com',
    contactMethod: 'whatsapp',
  };
  const update: ShopSpecUpdate = {
    whatsappPhone: null,
    contactEmail: 'nuevo@tienda.com',
    contactMethod: 'email',
  };

  beforeEach(() => {
    panelShopSpecs = { get: vi.fn(), save: vi.fn() };
    openAuthentication = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: PanelShopSpecs, useValue: panelShopSpecs },
        { provide: Session, useValue: { openAuthentication } },
      ],
    });
    store = TestBed.inject(ShopSpecsStore);
  });

  it('loads the shop specs and clears loading', () => {
    const response = new Subject<ShopSpec>();
    panelShopSpecs.get.mockReturnValue(response.asObservable());

    store.load();
    expect(store.loading()).toBe(true);
    expect(store.loadError()).toBeNull();

    response.next(spec);
    response.complete();

    expect(store.loading()).toBe(false);
    expect(store.spec()).toEqual(spec);
    expect(store.loadError()).toBeNull();
  });

  it('reports load errors and retries', () => {
    panelShopSpecs.get.mockReturnValueOnce(throwError(() => new Error('boom')));

    store.load();

    expect(store.loadError()).toBe(SHOP_SPECS_LOAD_ERROR_MESSAGE);
    expect(store.loading()).toBe(false);

    panelShopSpecs.get.mockReturnValueOnce(of(spec));
    store.retry();

    expect(store.loadError()).toBeNull();
    expect(store.spec()).toEqual(spec);
  });

  it('opens authentication when loading responds 401', () => {
    panelShopSpecs.get.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 401 })),
    );

    store.load();

    expect(openAuthentication).toHaveBeenCalledTimes(1);
  });

  it('saves the shop specs and marks the result as saved', () => {
    panelShopSpecs.get.mockReturnValue(of(spec));
    store.load();
    const response = new Subject<ShopSpec>();
    panelShopSpecs.save.mockReturnValue(response.asObservable());

    let emitted: ShopSpec | undefined;
    store.save(update).subscribe((saved) => (emitted = saved));
    expect(store.saving()).toBe(true);
    expect(store.saved()).toBe(false);

    const savedSpec: ShopSpec = { id: 'spec-1', shopId: 'shop-1', ...update };
    response.next(savedSpec);
    response.complete();

    expect(panelShopSpecs.save).toHaveBeenCalledWith(update);
    expect(store.saving()).toBe(false);
    expect(store.saved()).toBe(true);
    expect(store.saveError()).toBeNull();
    expect(store.spec()).toEqual(savedSpec);
    expect(emitted).toEqual(savedSpec);
  });

  it('preserves the previous spec and reports the error when saving fails', () => {
    panelShopSpecs.get.mockReturnValue(of(spec));
    store.load();
    panelShopSpecs.save.mockReturnValue(throwError(() => new Error('boom')));
    let errored = false;

    store.save(update).subscribe({ error: () => (errored = true) });

    expect(errored).toBe(true);
    expect(store.saving()).toBe(false);
    expect(store.saved()).toBe(false);
    expect(store.saveError()).toBe(SHOP_SPECS_SAVE_ERROR_MESSAGE);
    expect(store.spec()).toEqual(spec);
  });

  it('blocks duplicate save requests while saving', () => {
    panelShopSpecs.save.mockReturnValue(new Subject<ShopSpec>().asObservable());

    store.save(update).subscribe();
    store.save(update).subscribe();

    expect(panelShopSpecs.save).toHaveBeenCalledTimes(1);
  });

  it('opens authentication when saving responds 401', () => {
    panelShopSpecs.save.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 401 })),
    );

    store.save(update).subscribe({ error: () => undefined });

    expect(openAuthentication).toHaveBeenCalledTimes(1);
  });

  it('exposes the backend error message when saving fails', () => {
    panelShopSpecs.save.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { message: 'Email inválido.' },
          }),
      ),
    );

    store.save(update).subscribe({ error: () => undefined });

    expect(store.saveError()).toBe('Email inválido.');
  });
});
