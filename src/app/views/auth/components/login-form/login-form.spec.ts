import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { AuthReturnRoute } from '../../../../core/services/auth/auth-return-route';
import { PanelSession } from '../../../../core/services/session/panel-session';
import { Session } from '../../../../core/services/session/session';
import { AUTH_ERROR_MESSAGES } from '../../../../core/utils/auth-error';
import { LoginForm } from './login-form';

describe('LoginForm', () => {
  let fixture: ComponentFixture<LoginForm>;
  let panelSession: {
    login: ReturnType<typeof vi.fn>;
    resendVerification: ReturnType<typeof vi.fn>;
  };
  let session: { refresh: ReturnType<typeof vi.fn> };
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let returnPath: string;

  const configure = async (): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [LoginForm],
      providers: [
        { provide: PanelSession, useValue: panelSession },
        { provide: Session, useValue: session },
        { provide: Router, useValue: router },
        { provide: AuthReturnRoute, useValue: { current: () => returnPath } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LoginForm);
    fixture.detectChanges();
    await fixture.whenStable();
  };

  const text = (): string => fixture.nativeElement.textContent as string;

  const setInput = (selector: string, value: string): void => {
    const input = fixture.nativeElement.querySelector(selector) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const submit = (): void => {
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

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

  const httpError = (status: number, body: unknown, statusText = 'Error'): HttpErrorResponse =>
    new HttpErrorResponse({ status, statusText, error: body });

  beforeEach(() => {
    returnPath = '/catalog?page=2';
    panelSession = {
      login: vi.fn(() => of(undefined)),
      resendVerification: vi.fn(() => of(undefined)),
    };
    session = { refresh: vi.fn(() => of({ authenticated: true })) };
    router = { navigateByUrl: vi.fn(() => Promise.resolve(true)) };
  });

  it('toggles password visibility', async () => {
    await configure();

    const password = fixture.nativeElement.querySelector('#login-password') as HTMLInputElement;
    const toggle = fixture.nativeElement.querySelector(
      'button[aria-controls="login-password"]',
    ) as HTMLButtonElement;

    expect(password.type).toBe('password');
    expect(toggle.getAttribute('aria-label')).toBe('Mostrar contraseña');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    toggle.click();
    fixture.detectChanges();

    expect(password.type).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar contraseña');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');

    toggle.click();
    fixture.detectChanges();

    expect(password.type).toBe('password');
  });

  it('renders the email and password fields with labels', async () => {
    await configure();

    const email = fixture.nativeElement.querySelector('#login-email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#login-password') as HTMLInputElement;

    expect(email).not.toBeNull();
    expect(password).not.toBeNull();
    expect(fixture.nativeElement.querySelector('label[for="login-email"]')?.textContent).toContain(
      'Correo electrónico',
    );
    expect(
      fixture.nativeElement.querySelector('label[for="login-password"]')?.textContent,
    ).toContain('Contraseña');
  });

  it('blocks submission and shows Spanish validation messages when fields are empty', async () => {
    await configure();

    submit();

    expect(panelSession.login).not.toHaveBeenCalled();
    expect(text()).toContain('Este campo es obligatorio.');
    expect(
      fixture.nativeElement.querySelector('#login-email')?.getAttribute('aria-invalid'),
    ).toBe('true');
  });

  it('blocks submission and shows a Spanish message for an invalid email', async () => {
    await configure();

    setInput('#login-email', 'ada@');
    setInput('#login-password', 'secreta123');
    submit();

    expect(panelSession.login).not.toHaveBeenCalled();
    expect(text()).toContain('Ingresá un correo electrónico válido.');
  });

  it('logs in without return_to, refreshes the session and returns to the remembered route', async () => {
    const loginSubject = new Subject<void>();
    panelSession.login = vi.fn(() => loginSubject);
    await configure();

    setInput('#login-email', '  ada@example.com  ');
    setInput('#login-password', 'secreta123');
    submit();

    expect(panelSession.login).toHaveBeenCalledWith({
      email: 'ada@example.com',
      password: 'secreta123',
    });
    expect(panelSession.login.mock.calls[0][0]).not.toHaveProperty('return_to');
    expect(findButton('Ingresando…').disabled).toBe(true);
    expect(text()).toContain('Verificando tus datos…');

    loginSubject.next();
    loginSubject.complete();

    expect(session.refresh).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/catalog?page=2');
  });

  it('ignores duplicate submissions while a login request is in progress', async () => {
    panelSession.login = vi.fn(() => new Subject<void>());
    await configure();

    setInput('#login-email', 'ada@example.com');
    setInput('#login-password', 'secreta123');
    submit();
    fixture.componentInstance['submit']();
    fixture.detectChanges();

    expect(panelSession.login).toHaveBeenCalledTimes(1);
  });

  it('shows invalid credentials and keeps the entered email', async () => {
    panelSession.login = vi.fn(() =>
      throwError(() => httpError(401, { error: 'INVALID_CREDENTIALS' }, 'Unauthorized')),
    );
    await configure();

    setInput('#login-email', 'ada@example.com');
    setInput('#login-password', 'incorrecta');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
    expect(
      (fixture.nativeElement.querySelector('#login-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');
    expect(session.refresh).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(findButton('Iniciar sesión').disabled).toBe(false);
  });

  it('shows the unverified email message and offers to resend verification', async () => {
    panelSession.login = vi.fn(() =>
      throwError(() => httpError(403, { error: 'EMAIL_NOT_VERIFIED' }, 'Forbidden')),
    );
    await configure();

    setInput('#login-email', 'ada@example.com');
    setInput('#login-password', 'secreta123');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.EMAIL_NOT_VERIFIED);
    expect(findButton('Reenviar verificación')).toBeDefined();
    expect(
      (fixture.nativeElement.querySelector('#login-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');
    expect(session.refresh).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement.querySelector('#resend-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');

    const resendForm = fixture.nativeElement.querySelector(
      'app-resend-verification form',
    ) as HTMLFormElement;
    resendForm.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(panelSession.resendVerification).toHaveBeenCalledWith({
      email: 'ada@example.com',
      return_to: '/catalog?page=2',
    });
  });

  it('shows the backend message on 503 and keeps the entered email', async () => {
    panelSession.login = vi.fn(() =>
      throwError(() =>
        httpError(
          503,
          {
            error: 'servicio_no_disponible',
            message: 'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.',
          },
          'Service Unavailable',
        ),
      ),
    );
    await configure();

    setInput('#login-email', 'ada@example.com');
    setInput('#login-password', 'secreta123');
    submit();

    expect(text()).toContain(
      'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.',
    );
    expect(
      (fixture.nativeElement.querySelector('#login-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');
  });

  it('emits a request to open password recovery', async () => {
    await configure();
    const recoverySpy = vi.fn();
    fixture.componentInstance.recoveryRequested.subscribe(recoverySpy);

    findButton('Recuperar contraseña').click();

    expect(recoverySpy).toHaveBeenCalled();
  });

  it('shows a general error when the session refresh fails after login', async () => {
    session.refresh = vi.fn(() => throwError(() => new Error('boom')));
    await configure();

    setInput('#login-email', 'ada@example.com');
    setInput('#login-password', 'secreta123');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.GENERAL);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(findButton('Iniciar sesión').disabled).toBe(false);
  });
});
