import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SaleSummary } from '../../core/models/sale';
import { Session } from '../../core/services/session/session';
import { SalesStore } from '../../core/services/sales/sales-store';
import { formatSaleMoney } from '../../core/utils/sale-format';
import { SalesListView } from './sales-list';

describe('SalesListView', () => {
  let fixture: ComponentFixture<SalesListView>;
  let authenticated: ReturnType<typeof signal<boolean>>;
  let openAuthentication: ReturnType<typeof vi.fn>;
  let toast: { error: ReturnType<typeof vi.fn> };
  let store: {
    sales: ReturnType<typeof signal<SaleSummary[]>>;
    page: ReturnType<typeof signal<number>>;
    totalPages: ReturnType<typeof signal<number>>;
    loading: ReturnType<typeof signal<boolean>>;
    error: ReturnType<typeof signal<string | null>>;
    load: ReturnType<typeof vi.fn>;
    retry: ReturnType<typeof vi.fn>;
    selectPage: ReturnType<typeof vi.fn>;
  };

  const sale = (overrides: Partial<SaleSummary> = {}): SaleSummary => ({
    orderId: 'order-1',
    number: '000123',
    createdAt: '2026-03-15T14:30:00.000Z',
    status: 'PLACED',
    totalsByCurrency: [
      { currency: 'ARS', total: 1500 },
      { currency: 'USD', total: 20 },
    ],
    itemCount: 2,
    buyerName: 'Ada Lovelace',
    ...overrides,
  });

  const createView = async (): Promise<void> => {
    fixture = TestBed.createComponent(SalesListView);
    await fixture.whenStable();
  };

  beforeEach(() => {
    authenticated = signal(false);
    openAuthentication = vi.fn();
    toast = { error: vi.fn() };
    store = {
      sales: signal<SaleSummary[]>([]),
      page: signal(1),
      totalPages: signal(1),
      loading: signal(false),
      error: signal<string | null>(null),
      load: vi.fn(),
      retry: vi.fn(),
      selectPage: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Session,
          useValue: { authenticated, openAuthentication },
        },
        { provide: SalesStore, useValue: store },
        { provide: 'ToastService', useValue: toast },
      ],
    });
  });

  it('asks to sign in without a session and does not load sales', async () => {
    await createView();

    expect(fixture.nativeElement.textContent).toContain(
      'Iniciá sesión para ver las ventas realizadas de tu tienda.',
    );
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();
    expect(openAuthentication).toHaveBeenCalledTimes(1);
    expect(store.load).not.toHaveBeenCalled();
  });

  it('loads page 1 with a session', async () => {
    authenticated.set(true);
    await createView();

    expect(store.load).toHaveBeenCalledWith(1);
  });

  it('shows a loading state', async () => {
    authenticated.set(true);
    store.loading.set(true);
    await createView();

    const status = fixture.nativeElement.querySelector('[role="status"]');
    expect(status.textContent).toContain('Cargando ventas…');
    expect(status.getAttribute('aria-busy')).toBe('true');
  });

  it('shows an error and retries', async () => {
    authenticated.set(true);
    store.error.set('No pudimos cargar las ventas. Intentá de nuevo.');
    await createView();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('No pudimos cargar las ventas. Intentá de nuevo.');
    const button = alert.querySelector('button') as HTMLButtonElement;
    button.click();
    expect(store.retry).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state when there are no sales', async () => {
    authenticated.set(true);
    await createView();

    expect(fixture.nativeElement.textContent).toContain('Todavía no tenés ventas realizadas.');
  });

  it('renders the mini detail of each sale with totals per currency', async () => {
    authenticated.set(true);
    store.sales.set([
      sale({
        status: 'PREPARING',
        totalsByCurrency: [
          { currency: 'ARS', total: 1500 },
          { currency: 'USD', total: 20 },
        ],
      }),
    ]);
    await createView();

    const card = fixture.nativeElement.querySelector('app-sale-summary-card') as HTMLElement;
    const text = card.textContent;
    expect(text).toContain('#000123');
    expect(text).toContain('2026');
    expect(text).toContain('En preparación');
    expect(text).toContain(formatSaleMoney(1500, 'ARS'));
    expect(text).toContain(formatSaleMoney(20, 'USD'));
    expect(text).toContain('2 ítems');
    expect(text).toContain('Ada Lovelace');
    expect(card.querySelectorAll('li').length).toBeGreaterThanOrEqual(2);
  });

  it('links each sale to its detail route', async () => {
    authenticated.set(true);
    store.sales.set([sale()]);
    await createView();

    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/ventas/order-1');
  });

  it('renders pagination and emits page selections', async () => {
    authenticated.set(true);
    store.sales.set([sale()]);
    store.page.set(2);
    store.totalPages.set(3);
    await createView();

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button[aria-label^="Página"]'),
    ) as HTMLButtonElement[];
    expect(buttons).toHaveLength(3);

    buttons[2].click();
    expect(store.selectPage).toHaveBeenCalledWith(3);
  });

  it('does not show filters, search or a page size selector', async () => {
    authenticated.set(true);
    store.sales.set([sale()]);
    await createView();

    expect(fixture.nativeElement.querySelector('input[type="search"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-select')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Productos por página');
  });

  it('uses status labels and fixed tones for every status', async () => {
    authenticated.set(true);
    store.sales.set([
      sale({ orderId: 'o1', status: 'PLACED' }),
      sale({ orderId: 'o2', status: 'PREPARING' }),
      sale({ orderId: 'o3', status: 'SHIPPED' }),
      sale({ orderId: 'o4', status: 'RECEIVED' }),
    ]);
    await createView();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Pedido realizado');
    expect(text).toContain('En preparación');
    expect(text).toContain('Enviado');
    expect(text).toContain('Recibido');
  });

  it('exposes accessible links and focus styles for the sale cards', async () => {
    authenticated.set(true);
    store.sales.set([sale()]);
    await createView();

    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('aria-label')).toContain('#000123');
    expect(link.className).toContain('min-h-11');
    expect(link.className).toContain('focus-visible:inset-ring-2');
    expect(link.className).toContain('focus-visible:inset-ring-ring');
  });

  it('keeps the sign-in action large enough for touch', async () => {
    authenticated.set(false);
    await createView();

    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.className).toContain('min-h-11');
    expect(button.className).toContain('focus-visible:inset-ring-2');
  });
});
