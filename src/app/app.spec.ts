import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { routes } from './app.routes';
import { App } from './app';
import { Session } from './core/services/session/session';

describe('App routes', () => {
  let openAuthentication: ReturnType<typeof vi.fn>;

  const configure = (authenticated: boolean): void => {
    openAuthentication = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Session,
          useValue: {
            authenticated: () => authenticated,
            profile: () => null,
            enterWithGoogle: () => undefined,
            openAuthentication,
            logout: () => undefined,
          },
        },
      ],
    });
  };

  it('renders the panel home at the root path', async () => {
    configure(false);

    const harness = await RouterTestingHarness.create('/');
    const view = harness.routeNativeElement;

    expect(view?.querySelector('h1')?.textContent).toContain('Tu tienda empieza acá.');
  });

  it('keeps the admin sidebar in the app shell around routed content', async () => {
    configure(false);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    expect(nativeElement.querySelector('aside')?.textContent).toContain('Friendly');
    expect(nativeElement.querySelector('app-session-bar')).not.toBeNull();
    expect(nativeElement.querySelector('router-outlet')).not.toBeNull();
  });

  it('hides the shop navigation without a session', async () => {
    configure(false);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    expect(nativeElement.querySelectorAll('a[href="/shop"]')).toHaveLength(0);
    expect(nativeElement.textContent).not.toContain('Mi tienda');
  });

  it('shows the shop navigation in both menus with a session', async () => {
    configure(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    const shopLinks = nativeElement.querySelectorAll('a[href="/shop"]');

    expect(shopLinks).toHaveLength(2);
    shopLinks.forEach((link) => expect(link.textContent).toContain('Mi tienda'));
  });

  it('opens the shop route with its document title', async () => {
    configure(false);

    await RouterTestingHarness.create('/shop');

    expect(document.title).toBe('Mi tienda | Friendly E-Shop');
    expect(document.body.textContent).toContain('Iniciá sesión para gestionar tu tienda.');
  });

  it('hides the categories navigation without a session', async () => {
    configure(false);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    expect(nativeElement.querySelectorAll('a[href="/categories"]')).toHaveLength(0);
    expect(nativeElement.textContent).not.toContain('Categorías');
  });

  it('shows the categories navigation in both menus with a session', async () => {
    configure(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    const categoriesLinks = nativeElement.querySelectorAll('a[href="/categories"]');

    expect(categoriesLinks).toHaveLength(2);
    categoriesLinks.forEach((link) => expect(link.textContent).toContain('Categorías'));
  });

  it('navigates to the categories route from the navigation link', async () => {
    configure(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const link = fixture.nativeElement.querySelector(
      'aside a[href="/categories"]',
    ) as HTMLAnchorElement;
    link.click();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/categories');
  });

  it('opens the categories route with its Spanish document title', async () => {
    configure(false);

    await RouterTestingHarness.create('/categories');

    expect(document.title).toBe('Categorías | Friendly E-Shop');
    expect(document.body.textContent).toContain('Iniciá sesión para gestionar tus categorías.');
  });

  it('opens the authentication route with its Spanish document title', async () => {
    configure(false);

    const harness = await RouterTestingHarness.create('/auth');

    expect(document.title).toBe('Iniciar sesión | Friendly E-Shop');
    expect(harness.routeNativeElement?.textContent).toContain('Iniciar sesión');
  });

  it('opens the email verification route with its Spanish document title', async () => {
    configure(false);

    const harness = await RouterTestingHarness.create('/auth/verify-email?token=abc');

    expect(document.title).toBe('Verificar email | Friendly E-Shop');
    expect(harness.routeNativeElement?.textContent).toContain('Verificar email');
  });

  it('opens the password reset route with its Spanish document title', async () => {
    configure(false);

    const harness = await RouterTestingHarness.create('/auth/reset-password?token=abc');

    expect(document.title).toBe('Restablecer contraseña | Friendly E-Shop');
    expect(harness.routeNativeElement?.textContent).toContain('Restablecer contraseña');
  });

  it('hides the admin shell on full-screen authentication routes', async () => {
    configure(false);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/auth');
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    expect(nativeElement.querySelector('aside')).toBeNull();
    expect(nativeElement.querySelector('app-session-bar')).toBeNull();
    expect(nativeElement.querySelector('button[aria-label="Abrir menú"]')).toBeNull();
    expect(nativeElement.querySelector('router-outlet')).not.toBeNull();
    expect(nativeElement.querySelector('app-toast-outlet')).not.toBeNull();
  });

  it('opens the authentication screen from the mobile header login button', async () => {
    configure(false);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector(
      'header button[aria-label="Iniciar sesión"]',
    ) as HTMLButtonElement;

    expect(button).not.toBeNull();
    button.click();

    expect(openAuthentication).toHaveBeenCalledTimes(1);
  });

  it('hides the admin shell on every full-screen authentication path', async () => {
    configure(false);
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    await fixture.whenStable();

    for (const path of ['/auth', '/auth/verify-email', '/auth/reset-password']) {
      await router.navigateByUrl(path);
      fixture.detectChanges();
      await fixture.whenStable();
      const nativeElement: HTMLElement = fixture.nativeElement;
      expect(nativeElement.querySelector('aside')).toBeNull();
      expect(nativeElement.querySelector('app-session-bar')).toBeNull();
      expect(nativeElement.querySelector('router-outlet')).not.toBeNull();
      expect(nativeElement.querySelector('app-toast-outlet')).not.toBeNull();
    }
  });

  it('hides the sales and shop settings navigation without a session', async () => {
    configure(false);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    expect(nativeElement.querySelectorAll('a[href="/ventas"]')).toHaveLength(0);
    expect(nativeElement.querySelectorAll('a[href="/shop-settings"]')).toHaveLength(0);
    expect(nativeElement.textContent).not.toContain('Ventas realizadas');
    expect(nativeElement.textContent).not.toContain('Configuraciones de tienda');
  });

  it('shows the sales and shop settings navigation in both menus with a session', async () => {
    configure(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    const salesLinks = nativeElement.querySelectorAll('a[href="/ventas"]');
    const settingsLinks = nativeElement.querySelectorAll('a[href="/shop-settings"]');

    expect(salesLinks).toHaveLength(2);
    salesLinks.forEach((link) => expect(link.textContent).toContain('Ventas realizadas'));
    expect(settingsLinks).toHaveLength(2);
    settingsLinks.forEach((link) =>
      expect(link.textContent).toContain('Configuraciones de tienda'),
    );
  });

  it('opens the sales list route with its Spanish document title and sign-in notice', async () => {
    configure(false);

    await RouterTestingHarness.create('/ventas');

    expect(document.title).toBe('Ventas realizadas | Friendly E-Shop');
    expect(document.body.textContent).toContain(
      'Iniciá sesión para ver las ventas realizadas de tu tienda.',
    );
  });

  it('opens the sale detail route with its Spanish document title and sign-in notice', async () => {
    configure(false);

    await RouterTestingHarness.create('/ventas/order-1');

    expect(document.title).toBe('Detalle de venta | Friendly E-Shop');
    expect(document.body.textContent).toContain(
      'Iniciá sesión para ver el detalle de esta venta.',
    );
  });

  it('opens the shop settings route with its Spanish document title and sign-in notice', async () => {
    configure(false);

    await RouterTestingHarness.create('/shop-settings');

    expect(document.title).toBe('Configuraciones de tienda | Friendly E-Shop');
    expect(document.body.textContent).toContain(
      'Iniciá sesión para gestionar la configuración de tu tienda.',
    );
  });

  it('navigates to the sales and shop settings routes from the navigation links', async () => {
    configure(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const salesLink = fixture.nativeElement.querySelector(
      'aside a[href="/ventas"]',
    ) as HTMLAnchorElement;
    salesLink.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/ventas');

    const settingsLink = fixture.nativeElement.querySelector(
      'aside a[href="/shop-settings"]',
    ) as HTMLAnchorElement;
    settingsLink.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/shop-settings');
  });

  it('keeps the admin shell around every new operational route', async () => {
    configure(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const router = TestBed.inject(Router);

    for (const path of ['/ventas', '/ventas/order-1', '/shop-settings']) {
      await router.navigateByUrl(path);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('aside')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('app-session-bar')).not.toBeNull();
    }
  });

  it('keeps the admin shell around the new operational routes', async () => {
    configure(true);

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    await TestBed.inject(Router).navigateByUrl('/ventas');
    fixture.detectChanges();
    await fixture.whenStable();

    const nativeElement: HTMLElement = fixture.nativeElement;
    expect(nativeElement.querySelector('aside')).not.toBeNull();
    expect(nativeElement.querySelector('app-session-bar')).not.toBeNull();
  });

  it('marks authentication routes as full-screen in route data', () => {
    for (const path of ['auth', 'auth/verify-email', 'auth/reset-password']) {
      const route = routes.find((candidate) => candidate.path === path);
      expect(route?.data).toEqual({ fullScreen: true });
    }
  });
});
