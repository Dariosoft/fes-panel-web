import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthReturnRoute } from '../../core/services/auth/auth-return-route';
import { Session } from '../../core/services/session/session';
import { AuthView } from './auth';

describe('AuthView', () => {
  let fixture: ComponentFixture<AuthView>;
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let returnRoute: AuthReturnRoute;
  let enterWithGoogle: ReturnType<typeof vi.fn>;
  let authenticated: boolean;
  let recoveryMode: string | null;

  const configure = async (rememberPath?: string): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: (key: string) => (key === 'mode' ? recoveryMode : null),
              },
            },
          },
        },
        { provide: Session, useValue: { authenticated: () => authenticated, enterWithGoogle } },
      ],
    });
    returnRoute = TestBed.inject(AuthReturnRoute);
    if (rememberPath) {
      returnRoute.remember(rememberPath);
    }
    fixture = TestBed.createComponent(AuthView);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const tabs = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]')) as HTMLButtonElement[];

  const findButton = (label: string): HTMLButtonElement => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const found = buttons.find((button) => button.textContent?.trim() === label);
    if (!found) {
      throw new Error(`No se encontró el botón ${label}`);
    }
    return found;
  };

  beforeEach(() => {
    authenticated = false;
    recoveryMode = null;
    enterWithGoogle = vi.fn();
    router = { navigateByUrl: vi.fn(() => Promise.resolve(true)) };
  });

  it('shows the Iniciar sesión and Crear cuenta tabs with login active by default', async () => {
    await configure();

    const [loginTab, registerTab] = tabs();
    expect(loginTab.textContent?.trim()).toBe('Iniciar sesión');
    expect(registerTab.textContent?.trim()).toBe('Crear cuenta');
    expect(loginTab.getAttribute('aria-selected')).toBe('true');
    expect(registerTab.getAttribute('aria-selected')).toBe('false');
    expect(fixture.nativeElement.querySelector('[role="tablist"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#auth-panel-login')?.getAttribute('role')).toBe(
      'tabpanel',
    );
  });

  it('switches the active tab and its form when clicking Crear cuenta', async () => {
    await configure();

    findButton('Crear cuenta').click();
    fixture.detectChanges();

    const [loginTab, registerTab] = tabs();
    expect(loginTab.getAttribute('aria-selected')).toBe('false');
    expect(registerTab.getAttribute('aria-selected')).toBe('true');
    expect(fixture.nativeElement.querySelector('#register-email')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#auth-panel-register')).not.toBeNull();
  });

  it('operates the tabs with arrow, Home and End keys', async () => {
    await configure();
    const [loginTab, registerTab] = tabs();

    registerTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    fixture.detectChanges();
    expect(loginTab.getAttribute('aria-selected')).toBe('true');

    loginTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(registerTab.getAttribute('aria-selected')).toBe('true');

    registerTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    fixture.detectChanges();
    expect(loginTab.getAttribute('aria-selected')).toBe('true');

    loginTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    fixture.detectChanges();
    expect(registerTab.getAttribute('aria-selected')).toBe('true');
  });

  it('exposes accessible tabs, associated labels and visible focus styles', async () => {
    await configure();

    const [loginTab, registerTab] = tabs();
    for (const tab of [loginTab, registerTab]) {
      expect(tab.getAttribute('aria-controls')).toBeTruthy();
      expect(tab.className).toContain('focus-visible:inset-ring-2');
      expect(tab.className).toContain('focus-visible:inset-ring-ring');
    }
    const emailInput = fixture.nativeElement.querySelector('#login-email') as HTMLInputElement;
    expect(fixture.nativeElement.querySelector('label[for="login-email"]')).not.toBeNull();
    expect(emailInput.className).toContain('min-h-11');
    expect(emailInput.className).toContain('focus-visible:inset-ring-2');
    for (const button of Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[]) {
      expect(button.className).toContain('focus-visible:inset-ring-2');
    }
  });

  it('returns to the remembered panel route when cancelling', async () => {
    await configure();
    returnRoute.remember('/catalog?page=2');

    findButton('Cancelar').click();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/catalog?page=2');
  });

  it('returns to the panel root when cancelling without a remembered route', async () => {
    await configure();

    findButton('Cancelar').click();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('continues with Google through the session', async () => {
    await configure();

    findButton('Continuar con Google').click();

    expect(enterWithGoogle).toHaveBeenCalled();
  });

  it('opens recovery mode directly from the query param', async () => {
    recoveryMode = 'recovery';
    await configure();

    expect(fixture.nativeElement.querySelector('#recovery-email')).not.toBeNull();
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
  });

  it('opens recovery from login and returns to the login form', async () => {
    await configure();

    findButton('Recuperar contraseña').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#recovery-email')).not.toBeNull();

    findButton('Volver a iniciar sesión').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#login-email')).not.toBeNull();
  });

  it('redirects to the remembered route without forms when a session is already active', async () => {
    authenticated = true;
    await configure('/shop');

    expect(router.navigateByUrl).toHaveBeenCalledWith('/shop', { replaceUrl: true });
    expect(fixture.nativeElement.querySelector('[role="tablist"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Redirigiendo…');
  });

  it('redirects to the panel root without forms when a session is active and no route was remembered', async () => {
    authenticated = true;
    await configure();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/', { replaceUrl: true });
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });
});
