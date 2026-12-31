import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { PendingSaleOperation } from '../../models/pending-sale-operation';
import { SaleDetail, SaleItemsUpdateRequest } from '../../models/sale';
import { Session } from '../session/session';
import { PanelSales } from './panel-sales';
import { SaleDetailStore } from './sale-detail-store';
import { SalesRecovery } from './sales-recovery';

describe('SaleDetailStore', () => {
  let store: SaleDetailStore;
  let panelSales: {
    get: ReturnType<typeof vi.fn>;
    accept: ReturnType<typeof vi.fn>;
    updateItems: ReturnType<typeof vi.fn>;
    ship: ReturnType<typeof vi.fn>;
  };
  let recovery: {
    remember: ReturnType<typeof vi.fn>;
    resumeIfPending: ReturnType<typeof vi.fn>;
    clear: ReturnType<typeof vi.fn>;
  };
  let authenticated: ReturnType<typeof signal<boolean>>;
  let openAuthentication: ReturnType<typeof vi.fn>;

  const detail = (overrides: Partial<SaleDetail> = {}): SaleDetail => ({
    orderId: 'order-1',
    number: '000123',
    createdAt: '2026-03-15T14:30:00.000Z',
    status: 'PREPARING',
    items: [
      {
        id: 'item-1',
        productId: 'product-1',
        name: 'Mate',
        unitPrice: 1500,
        currency: 'ARS',
        quantity: 2,
        subtotal: 3000,
      },
    ],
    totalsByCurrency: [{ currency: 'ARS', total: 3000 }],
    deliveryAddress: 'Calle 123',
    deliveryNotes: null,
    permissions: ['edit', 'ship'],
    timeline: [],
    ...overrides,
  });

  const updateInput: SaleItemsUpdateRequest = {
    quantities: [{ itemId: 'item-1', quantity: 4 }],
    removedItemIds: [],
    addedItems: [],
  };

  beforeEach(() => {
    panelSales = {
      get: vi.fn(),
      accept: vi.fn(),
      updateItems: vi.fn(),
      ship: vi.fn(),
    };
    recovery = {
      remember: vi.fn(),
      resumeIfPending: vi.fn(),
      clear: vi.fn(),
    };
    authenticated = signal(false);
    openAuthentication = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: PanelSales, useValue: panelSales },
        { provide: SalesRecovery, useValue: recovery },
        {
          provide: Session,
          useValue: { authenticated, openAuthentication },
        },
      ],
    });
    store = TestBed.inject(SaleDetailStore);
  });

  it('loads the sale detail by order id', () => {
    const response = new Subject<SaleDetail>();
    panelSales.get.mockReturnValue(response.asObservable());

    store.load('order-1');

    expect(store.orderId()).toBe('order-1');
    expect(store.loading()).toBe(true);
    expect(panelSales.get).toHaveBeenCalledWith('order-1');

    response.next(detail());
    response.complete();

    expect(store.loading()).toBe(false);
    expect(store.detail()).toEqual(detail());
    expect(store.error()).toBeNull();
  });

  it('reports not found, forbidden and generic load errors', () => {
    panelSales.get.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );
    store.load('missing');
    expect(store.error()).toBe('No encontramos la venta solicitada.');

    panelSales.get.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 403 })),
    );
    store.load('forbidden');
    expect(store.error()).toBe('No tenés permiso para consultar esta venta.');

    panelSales.get.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: { message: 'Servicio no disponible.' },
          }),
      ),
    );
    store.load('broken');
    expect(store.error()).toBe('Servicio no disponible.');
  });

  it('retries loading the current sale', () => {
    panelSales.get.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    store.load('order-1');
    expect(store.error()).toBe('No pudimos cargar la venta. Intentá de nuevo.');

    panelSales.get.mockReturnValueOnce(of(detail()));
    store.retry();

    expect(panelSales.get).toHaveBeenLastCalledWith('order-1');
    expect(store.detail()).toEqual(detail());
    expect(store.error()).toBeNull();
  });

  it('opens authentication when loading responds 401', () => {
    panelSales.get.mockReturnValueOnce(
      throwError(() => new HttpErrorResponse({ status: 401 })),
    );

    store.load('order-1');

    expect(openAuthentication).toHaveBeenCalledTimes(1);
  });

  it('accepts a sale directly and updates the detail', () => {
    panelSales.get.mockReturnValue(of(detail({ status: 'PLACED' })));
    store.load('order-1');
    const response = new Subject<SaleDetail>();
    panelSales.accept.mockReturnValue(response.asObservable());

    let emitted: SaleDetail | undefined;
    store.accept().subscribe((updated) => (emitted = updated));
    expect(store.accepting()).toBe(true);

    response.next(detail({ status: 'PREPARING' }));
    response.complete();

    expect(panelSales.accept).toHaveBeenCalledWith('order-1');
    expect(store.accepting()).toBe(false);
    expect(store.detail()?.status).toBe('PREPARING');
    expect(emitted?.status).toBe('PREPARING');
  });

  it('blocks duplicate accept calls while accepting', () => {
    panelSales.get.mockReturnValue(of(detail({ status: 'PLACED' })));
    store.load('order-1');
    const response = new Subject<SaleDetail>();
    panelSales.accept.mockReturnValue(response.asObservable());

    store.accept().subscribe();
    store.accept().subscribe();

    expect(panelSales.accept).toHaveBeenCalledTimes(1);
    response.next(detail({ status: 'PREPARING' }));
    response.complete();
    expect(store.accepting()).toBe(false);
  });

  it('keeps the previous detail when accepting fails', () => {
    const previous = detail({ status: 'PLACED' });
    panelSales.get.mockReturnValue(of(previous));
    store.load('order-1');
    panelSales.accept.mockReturnValue(throwError(() => new Error('boom')));
    let errored = false;

    store.accept().subscribe({ error: () => (errored = true) });

    expect(errored).toBe(true);
    expect(store.accepting()).toBe(false);
    expect(store.detail()).toEqual(previous);
  });

  it('saves items and replaces the detail with recalculated totals', () => {
    panelSales.get.mockReturnValue(of(detail()));
    store.load('order-1');
    const updated = detail({
      items: [
        {
          id: 'item-1',
          productId: 'product-1',
          name: 'Mate',
          unitPrice: 1500,
          currency: 'ARS',
          quantity: 4,
          subtotal: 6000,
        },
        {
          id: 'item-2',
          productId: 'product-3',
          name: 'Yerba',
          unitPrice: 25,
          currency: 'USD',
          quantity: 1,
          subtotal: 25,
        },
      ],
      totalsByCurrency: [
        { currency: 'ARS', total: 6000 },
        { currency: 'USD', total: 25 },
      ],
    });
    panelSales.updateItems.mockReturnValue(of(updated));

    let emitted: SaleDetail | undefined;
    store.saveItems(updateInput).subscribe((result) => (emitted = result));

    expect(panelSales.updateItems).toHaveBeenCalledWith('order-1', updateInput);
    expect(store.detail()).toEqual(updated);
    expect(store.detail()?.totalsByCurrency).toEqual([
      { currency: 'ARS', total: 6000 },
      { currency: 'USD', total: 25 },
    ]);
    expect(emitted).toEqual(updated);
    expect(store.savingItems()).toBe(false);
  });

  it('blocks duplicate item saves while saving', () => {
    panelSales.get.mockReturnValue(of(detail()));
    store.load('order-1');
    const response = new Subject<SaleDetail>();
    panelSales.updateItems.mockReturnValue(response.asObservable());

    store.saveItems(updateInput).subscribe();
    store.saveItems(updateInput).subscribe();

    expect(panelSales.updateItems).toHaveBeenCalledTimes(1);
    response.next(detail());
    response.complete();
    expect(store.savingItems()).toBe(false);
  });

  it('keeps the previous detail when saving items fails', () => {
    const previous = detail();
    panelSales.get.mockReturnValue(of(previous));
    store.load('order-1');
    panelSales.updateItems.mockReturnValue(throwError(() => new Error('boom')));
    let errored = false;

    store.saveItems(updateInput).subscribe({ error: () => (errored = true) });

    expect(errored).toBe(true);
    expect(store.savingItems()).toBe(false);
    expect(store.detail()).toEqual(previous);
  });

  it('ships a sale and updates the status to SHIPPED', () => {
    panelSales.get.mockReturnValue(of(detail()));
    store.load('order-1');
    panelSales.ship.mockReturnValue(of(detail({ status: 'SHIPPED', permissions: [] })));

    store.ship().subscribe();

    expect(panelSales.ship).toHaveBeenCalledWith('order-1');
    expect(store.detail()?.status).toBe('SHIPPED');
    expect(store.shipping()).toBe(false);
  });

  it('blocks duplicate ship calls and keeps PREPARING on error', () => {
    const previous = detail();
    panelSales.get.mockReturnValue(of(previous));
    store.load('order-1');
    const response = new Subject<SaleDetail>();
    panelSales.ship.mockReturnValue(response.asObservable());

    store.ship().subscribe({ error: () => undefined });
    store.ship().subscribe({ error: () => undefined });

    expect(panelSales.ship).toHaveBeenCalledTimes(1);
    response.error(new Error('boom'));

    expect(store.shipping()).toBe(false);
    expect(store.detail()?.status).toBe('PREPARING');
  });

  it('remembers the operation and opens authentication on 401 for every action', () => {
    panelSales.get.mockReturnValue(of(detail()));
    store.load('order-1');
    const unauthorized = () => throwError(() => new HttpErrorResponse({ status: 401 }));
    panelSales.accept.mockReturnValue(unauthorized());
    panelSales.updateItems.mockReturnValue(unauthorized());
    panelSales.ship.mockReturnValue(unauthorized());

    store.accept().subscribe({ error: () => undefined });
    store.saveItems(updateInput).subscribe({ error: () => undefined });
    store.ship().subscribe({ error: () => undefined });

    expect(recovery.remember).toHaveBeenNthCalledWith(1, {
      kind: 'accept',
      orderId: 'order-1',
    });
    expect(recovery.remember).toHaveBeenNthCalledWith(2, {
      kind: 'updateItems',
      orderId: 'order-1',
      input: updateInput,
    });
    expect(recovery.remember).toHaveBeenNthCalledWith(3, {
      kind: 'ship',
      orderId: 'order-1',
    });
    expect(openAuthentication).toHaveBeenCalledTimes(3);
  });

  it('resumes the pending operation once authenticated and reloads the sale', () => {
    let pendingReplay: ((operation: PendingSaleOperation) => unknown) | null = null;
    recovery.resumeIfPending.mockImplementation(
      (replay: (operation: PendingSaleOperation) => unknown) => {
        pendingReplay = replay;
      },
    );
    panelSales.get.mockReturnValue(of(detail()));
    store.load('order-1');

    authenticated.set(true);
    TestBed.flushEffects();

    expect(recovery.resumeIfPending).toHaveBeenCalled();
    const replay = pendingReplay as
      | ((operation: PendingSaleOperation) => Observable<unknown>)
      | null;
    expect(replay).not.toBeNull();

    panelSales.accept.mockReturnValue(of(detail({ status: 'PREPARING' })));
    replay?.({ kind: 'accept', orderId: 'order-1' }).subscribe();

    expect(panelSales.accept).toHaveBeenCalledWith('order-1');
    expect(panelSales.get).toHaveBeenCalledTimes(2);
  });

  it('resets the detail state', () => {
    panelSales.get.mockReturnValue(of(detail()));
    store.load('order-1');

    store.reset();

    expect(store.detail()).toBeNull();
    expect(store.orderId()).toBeNull();
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
  });
});
