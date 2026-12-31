import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, convertToParamMap } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { SaleDetail } from '../../core/models/sale';
import { PanelCatalog } from '../../core/services/catalog/panel-catalog';
import { SaleDetailStore } from '../../core/services/sales/sale-detail-store';
import { Session } from '../../core/services/session/session';
import { ToastService } from '../../core/services/toast/toast.service';
import { formatSaleMoney } from '../../core/utils/sale-format';
import { SaleDetailView } from './sale-detail';

describe('SaleDetailView', () => {
  let fixture: ComponentFixture<SaleDetailView>;
  let authenticated: ReturnType<typeof signal<boolean>>;
  let openAuthentication: ReturnType<typeof vi.fn>;
  let toast: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };
  let panelCatalog: { list: ReturnType<typeof vi.fn> };
  let store: {
    detail: ReturnType<typeof signal<SaleDetail | null>>;
    loading: ReturnType<typeof signal<boolean>>;
    error: ReturnType<typeof signal<string | null>>;
    accepting: ReturnType<typeof signal<boolean>>;
    savingItems: ReturnType<typeof signal<boolean>>;
    shipping: ReturnType<typeof signal<boolean>>;
    load: ReturnType<typeof vi.fn>;
    retry: ReturnType<typeof vi.fn>;
    accept: ReturnType<typeof vi.fn>;
    saveItems: ReturnType<typeof vi.fn>;
    ship: ReturnType<typeof vi.fn>;
  };

  const detail = (overrides: Partial<SaleDetail> = {}): SaleDetail => ({
    orderId: 'order-1',
    number: '000123',
    createdAt: '2026-03-15T14:30:00.000Z',
    status: 'PLACED',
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
      {
        id: 'item-2',
        productId: 'product-2',
        name: 'Termo',
        unitPrice: 25,
        currency: 'USD',
        quantity: 1,
        subtotal: 25,
      },
    ],
    totalsByCurrency: [
      { currency: 'ARS', total: 3000 },
      { currency: 'USD', total: 25 },
    ],
    deliveryAddress: 'Calle 123, CABA',
    deliveryNotes: 'Tocar el timbre',
    permissions: ['accept'],
    timeline: [
      { eventType: 'PLACED', occurredAt: '2026-03-15T14:30:00.000Z', actorRole: 'BUYER' },
    ],
    ...overrides,
  });

  const createView = async (): Promise<void> => {
    fixture = TestBed.createComponent(SaleDetailView);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const findButton = (label: string): HTMLButtonElement | null => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    return (
      buttons.find(
        (button) =>
          button.textContent?.trim() === label || button.getAttribute('aria-label') === label,
      ) ?? null
    );
  };

  const buttonLabels = (): string[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .map((button) => button.textContent?.trim() ?? '')
      .filter((label) => label !== '');

  beforeEach(() => {
    authenticated = signal(true);
    openAuthentication = vi.fn();
    toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
    panelCatalog = {
      list: vi.fn(() =>
        of({ items: [], page: 1, size: 100, totalItems: 0, totalPages: 0 }),
      ),
    };
    store = {
      detail: signal<SaleDetail | null>(null),
      loading: signal(false),
      error: signal<string | null>(null),
      accepting: signal(false),
      savingItems: signal(false),
      shipping: signal(false),
      load: vi.fn(),
      retry: vi.fn(),
      accept: vi.fn(() => of(detail({ status: 'PREPARING' }))),
      saveItems: vi.fn(() => of(detail({ status: 'PREPARING' }))),
      ship: vi.fn(() => of(detail({ status: 'SHIPPED', permissions: [] }))),
    };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ orderId: 'order-1' }) as ParamMap,
            },
          },
        },
        {
          provide: Session,
          useValue: { authenticated, openAuthentication },
        },
        { provide: SaleDetailStore, useValue: store },
        { provide: ToastService, useValue: toast },
        { provide: PanelCatalog, useValue: panelCatalog },
      ],
    });
  });

  it('asks to sign in without a session and does not load the sale', async () => {
    authenticated.set(false);

    await createView();

    expect(fixture.nativeElement.textContent).toContain(
      'Iniciá sesión para ver el detalle de esta venta.',
    );
    (findButton('Iniciar sesión') as HTMLButtonElement).click();
    expect(openAuthentication).toHaveBeenCalledTimes(1);
    expect(store.load).not.toHaveBeenCalled();
  });

  it('loads the sale from the route order id when authenticated', async () => {
    await createView();

    expect(store.load).toHaveBeenCalledWith('order-1');
  });

  it('shows a loading state', async () => {
    store.loading.set(true);

    await createView();

    const status = fixture.nativeElement.querySelector('[role="status"]');
    expect(status.textContent).toContain('Cargando venta…');
    expect(status.getAttribute('aria-busy')).toBe('true');
  });

  it('shows an error and retries', async () => {
    store.error.set('No encontramos la venta solicitada.');

    await createView();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('No encontramos la venta solicitada.');
    (findButton('Reintentar') as HTMLButtonElement).click();
    expect(store.retry).toHaveBeenCalledTimes(1);
  });

  it('renders the complete sale detail with totals per currency and timeline', async () => {
    store.detail.set(detail());

    await createView();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('#000123');
    expect(text).toContain('2026');
    expect(text).toContain('Pedido realizado');
    expect(text).toContain('Mate');
    expect(text).toContain('Cantidad: 2');
    expect(text).toContain(formatSaleMoney(3000, 'ARS'));
    expect(text).toContain(formatSaleMoney(25, 'USD'));
    expect(text).toContain('Calle 123, CABA');
    expect(text).toContain('Tocar el timbre');
    expect(fixture.nativeElement.querySelectorAll('app-sale-timeline li')).toHaveLength(4);
  });

  it('shows the exclusivity banner next to the available actions', async () => {
    store.detail.set(detail());

    await createView();

    expect(fixture.nativeElement.querySelector('app-exclusivity-banner')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Solo el vendedor puede realizar esta acción',
    );
  });

  it('accepts a PLACED sale directly without confirmation and blocks duplicates', async () => {
    store.detail.set(detail());
    const response = new Subject<SaleDetail>();
    store.accept.mockImplementation(() => {
      store.accepting.set(true);
      return response.asObservable();
    });

    await createView();
    expect(findButton('Aceptar pedido')).not.toBeNull();
    expect(findButton('Guardar cambios')).toBeNull();
    expect(findButton('Enviar pedido')).toBeNull();

    (findButton('Aceptar pedido') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-confirm-dialog [role="dialog"]')).toBeNull();
    expect(store.accept).toHaveBeenCalledTimes(1);
    const acceptingButton = findButton('Aceptando…') as HTMLButtonElement;
    expect(acceptingButton.disabled).toBe(true);
    acceptingButton.click();
    expect(store.accept).toHaveBeenCalledTimes(1);

    const updated = detail({ status: 'PREPARING', permissions: ['edit', 'ship'] });
    store.detail.set(updated);
    store.accepting.set(false);
    response.next(updated);
    response.complete();
    fixture.detectChanges();

    expect(toast.success).toHaveBeenCalledWith('Pedido aceptado.');
    expect(fixture.nativeElement.textContent).toContain('En preparación');
    expect(findButton('Guardar cambios')).not.toBeNull();
    expect(findButton('Enviar pedido')).not.toBeNull();
  });

  it('keeps the previous state and shows an error when accepting fails', async () => {
    store.detail.set(detail());
    store.accept.mockReturnValue(throwError(() => new Error('boom')));

    await createView();
    (findButton('Aceptar pedido') as HTMLButtonElement).click();

    expect(toast.error).toHaveBeenCalledWith(
      'No pudimos aceptar el pedido. Intentá de nuevo.',
    );
    expect(store.detail()?.status).toBe('PLACED');
    expect(fixture.nativeElement.textContent).toContain('Pedido realizado');
  });

  it('hides actions and banner for SHIPPED and RECEIVED sales', async () => {
    for (const status of ['SHIPPED', 'RECEIVED'] as const) {
      store.detail.set(detail({ status, permissions: ['accept', 'edit', 'ship'] }));

      await createView();

      expect(fixture.nativeElement.querySelector('app-exclusivity-banner')).toBeNull();
      expect(fixture.nativeElement.querySelector('app-sale-items-editor')).toBeNull();
      const labels = buttonLabels();
      expect(labels).not.toContain('Aceptar pedido');
      expect(labels).not.toContain('Guardar cambios');
      expect(labels).not.toContain('Enviar pedido');
      TestBed.resetTestingModule();
      setUpAfterReset();
    }
  });

  it('hides actions and banner when permissions are empty', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: [] }));

    await createView();

    expect(fixture.nativeElement.querySelector('app-exclusivity-banner')).toBeNull();
    const labels = buttonLabels();
    expect(labels).not.toContain('Guardar cambios');
    expect(labels).not.toContain('Enviar pedido');
    expect(labels).not.toContain('Aceptar pedido');
  });

  it('shows the items editor and PREPARING actions according to permissions', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: ['edit', 'ship'] }));

    await createView();

    expect(fixture.nativeElement.querySelector('app-sale-items-editor')).not.toBeNull();
    expect(findButton('Guardar cambios')).not.toBeNull();
    expect(findButton('Enviar pedido')).not.toBeNull();
    expect(findButton('Aceptar pedido')).toBeNull();
  });

  it('shows static items when edit permission is missing in PREPARING', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: ['ship'] }));

    await createView();

    expect(fixture.nativeElement.querySelector('app-sale-items-editor')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Mate');
    expect(findButton('Enviar pedido')).not.toBeNull();
  });

  const dialogButton = (label: string): HTMLButtonElement | null => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll(
        'app-confirm-dialog [role="dialog"] button',
      ) as NodeListOf<HTMLButtonElement>,
    );
    return buttons.find((button) => button.textContent?.trim() === label) ?? null;
  };

  it('updates the draft, disables ship with unsaved changes and saves the payload separately', async () => {
    const preparing = detail({ status: 'PREPARING', permissions: ['edit', 'ship'] });
    store.detail.set(preparing);
    const updated = detail({
      status: 'PREPARING',
      permissions: ['edit', 'ship'],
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
          productId: 'product-2',
          name: 'Termo',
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
    let saveInput: unknown;
    store.saveItems.mockImplementation((input: unknown) => {
      saveInput = input;
      store.detail.set(updated);
      return of(updated);
    });

    await createView();
    expect((findButton('Enviar pedido') as HTMLButtonElement).disabled).toBe(false);

    const quantity = fixture.nativeElement.querySelector(
      'input[data-role="quantity"]',
    ) as HTMLInputElement;
    quantity.value = '4';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect((findButton('Enviar pedido') as HTMLButtonElement).disabled).toBe(true);
    (findButton('Guardar cambios') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(saveInput).toEqual({
      quantities: [
        { itemId: 'item-1', quantity: 4 },
        { itemId: 'item-2', quantity: 1 },
      ],
      removedItemIds: [],
      addedItems: [],
    });
    expect(JSON.stringify(saveInput)).not.toContain('unitPrice');
    expect(store.ship).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Cambios guardados.');
    expect(fixture.nativeElement.textContent).toContain(formatSaleMoney(6000, 'ARS'));
    expect(fixture.nativeElement.textContent).toContain(formatSaleMoney(25, 'USD'));
    expect((findButton('Enviar pedido') as HTMLButtonElement).disabled).toBe(false);
  });

  it('blocks saving with an invalid quantity message', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: ['edit', 'ship'] }));

    await createView();
    const quantity = fixture.nativeElement.querySelector(
      'input[data-role="quantity"]',
    ) as HTMLInputElement;
    quantity.value = '0';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const saveButton = findButton('Guardar cambios') as HTMLButtonElement;
    expect(saveButton.disabled).toBe(true);
    saveButton.click();
    expect(store.saveItems).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(
      'La cantidad debe ser un número entero mayor o igual a 1.',
    );
  });

  it('includes removed items in the update payload', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: ['edit', 'ship'] }));

    await createView();
    const removeButtons = Array.from(
      fixture.nativeElement.querySelectorAll('app-sale-items-editor li button'),
    ) as HTMLButtonElement[];
    removeButtons[0].click();
    fixture.detectChanges();
    (findButton('Guardar cambios') as HTMLButtonElement).click();

    expect(store.saveItems).toHaveBeenCalledWith({
      quantities: [{ itemId: 'item-2', quantity: 1 }],
      removedItemIds: ['item-1'],
      addedItems: [],
    });
  });

  it('keeps the edited draft and shows an error when saving fails', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: ['edit', 'ship'] }));
    store.saveItems.mockReturnValue(throwError(() => new Error('boom')));

    await createView();
    const quantity = fixture.nativeElement.querySelector(
      'input[data-role="quantity"]',
    ) as HTMLInputElement;
    quantity.value = '4';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (findButton('Guardar cambios') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(toast.error).toHaveBeenCalledWith(
      'No pudimos guardar los cambios. Intentá de nuevo.',
    );
    expect(fixture.componentInstance.draft()[0].quantity).toBe(4);
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    expect((findButton('Enviar pedido') as HTMLButtonElement).disabled).toBe(true);
    expect(store.ship).not.toHaveBeenCalled();
  });

  it('opens a confirmation before shipping and cancelling keeps the draft unchanged', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: ['edit', 'ship'] }));

    await createView();
    (findButton('Enviar pedido') as HTMLButtonElement).click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('app-confirm-dialog [role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('¿Querés enviar este pedido?');
    (dialogButton('Cancelar') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(store.ship).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('app-confirm-dialog [role="dialog"]')).toBeNull();
    expect(fixture.componentInstance.draft()[0].quantity).toBe(2);
  });

  it('ships after confirmation, blocks duplicates and transitions to SHIPPED without actions', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: ['edit', 'ship'] }));
    const response = new Subject<SaleDetail>();
    store.ship.mockImplementation(() => {
      store.shipping.set(true);
      return response.asObservable();
    });

    await createView();
    (findButton('Enviar pedido') as HTMLButtonElement).click();
    fixture.detectChanges();
    (dialogButton('Enviar pedido') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(store.ship).toHaveBeenCalledTimes(1);
    expect(store.saveItems).not.toHaveBeenCalled();
    expect(findButton('Enviando…')).not.toBeNull();
    fixture.componentInstance.confirmShip();
    expect(store.ship).toHaveBeenCalledTimes(1);

    const shipped = detail({ status: 'SHIPPED', permissions: [] });
    store.detail.set(shipped);
    store.shipping.set(false);
    response.next(shipped);
    response.complete();
    fixture.detectChanges();

    expect(toast.success).toHaveBeenCalledWith('Pedido enviado.');
    expect(fixture.nativeElement.textContent).toContain('Enviado');
    expect(fixture.nativeElement.querySelector('app-exclusivity-banner')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-sale-items-editor')).toBeNull();
    const labels = buttonLabels();
    expect(labels).not.toContain('Guardar cambios');
    expect(labels).not.toContain('Enviar pedido');
  });

  it('keeps PREPARING and the draft when shipping fails', async () => {
    const preparing = detail({ status: 'PREPARING', permissions: ['edit', 'ship'] });
    store.detail.set(preparing);
    store.ship.mockReturnValue(throwError(() => new Error('boom')));

    await createView();
    (findButton('Enviar pedido') as HTMLButtonElement).click();
    fixture.detectChanges();
    (dialogButton('Enviar pedido') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(toast.error).toHaveBeenCalledWith(
      'No pudimos enviar el pedido. Intentá de nuevo.',
    );
    expect(store.detail()?.status).toBe('PREPARING');
    expect(fixture.componentInstance.draft()).toHaveLength(2);
    expect(findButton('Guardar cambios')).not.toBeNull();
    expect(findButton('Enviar pedido')).not.toBeNull();
  });

  function setUpAfterReset(): void {
    authenticated = signal(true);
    toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
    store = {
      detail: signal<SaleDetail | null>(null),
      loading: signal(false),
      error: signal<string | null>(null),
      accepting: signal(false),
      savingItems: signal(false),
      shipping: signal(false),
      load: vi.fn(),
      retry: vi.fn(),
      accept: vi.fn(() => of(detail({ status: 'PREPARING' }))),
      saveItems: vi.fn(() => of(detail({ status: 'PREPARING' }))),
      ship: vi.fn(() => of(detail({ status: 'SHIPPED', permissions: [] }))),
    };
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ orderId: 'order-1' }) as ParamMap,
            },
          },
        },
        { provide: Session, useValue: { authenticated, openAuthentication } },
        { provide: SaleDetailStore, useValue: store },
        { provide: ToastService, useValue: toast },
        { provide: PanelCatalog, useValue: panelCatalog },
      ],
    });
  }

  it('associates quantity inputs with labels and keeps buttons keyboard accessible', async () => {
    store.detail.set(detail({ status: 'PREPARING', permissions: ['edit', 'ship'] }));
    await createView();

    const quantityInputs = Array.from(
      fixture.nativeElement.querySelectorAll(
        'input[data-role="quantity"]',
      ) as NodeListOf<HTMLInputElement>,
    );
    expect(quantityInputs.length).toBeGreaterThan(0);
    quantityInputs.forEach((quantityInput) => {
      expect(quantityInput.id).toBeTruthy();
      expect(
        fixture.nativeElement.querySelector(`label[for="${quantityInput.id}"]`),
      ).not.toBeNull();
    });

    const actionButtons = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).filter(
      (button) =>
        button.textContent?.includes('Guardar cambios') ||
        button.textContent?.includes('Enviar pedido'),
    );
    expect(actionButtons.length).toBeGreaterThan(0);
    actionButtons.forEach((button) => {
      expect(button.className).toContain('min-h-11');
      expect(button.className).toContain('focus-visible:inset-ring-2');
    });
    expect(fixture.nativeElement.querySelector('app-exclusivity-banner [role="note"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('section[aria-label="Ítems de la venta"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('section[aria-label="Línea de tiempo"]')).not.toBeNull();
  });

  it('uses accessible roles for loading and error states', async () => {
    store.loading.set(true);
    await createView();
    expect(fixture.nativeElement.querySelector('[role="status"]')).not.toBeNull();

    store.loading.set(false);
    store.error.set('No encontramos la venta solicitada.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
  });
});
