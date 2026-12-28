import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { AuthReturnRoute } from '../../../../core/services/auth/auth-return-route';
import { PanelSession } from '../../../../core/services/session/panel-session';
import { AUTH_ERROR_MESSAGES } from '../../../../core/utils/auth-error';
import { RegisterForm } from './register-form';

describe('RegisterForm', () => {
  let fixture: ComponentFixture<RegisterForm>;
  let panelSession: {
    register: ReturnType<typeof vi.fn>;
    resendVerification: ReturnType<typeof vi.fn>;
  };
  let returnPath: string;

  const configure = async (): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [RegisterForm],
      providers: [
        { provide: PanelSession, useValue: panelSession },
        { provide: AuthReturnRoute, useValue: { current: () => returnPath } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RegisterForm);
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

  const fillValidForm = (): void => {
    setInput('#register-email', 'ada@example.com');
    setInput('#register-password', 'secreta123');
    setInput('#register-confirm', 'secreta123');
    setInput('#register-name', 'Ada');
    setInput('#register-surname', 'Lovelace');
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
      register: vi.fn(() => of({})),
      resendVerification: vi.fn(() => of(undefined)),
    };
  });

  it('renders all registration fields with Spanish labels', async () => {
    await configure();

    expect(fixture.nativeElement.querySelector('#register-email')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#register-password')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#register-confirm')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#register-name')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#register-surname')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#register-phone')).not.toBeNull();
    expect(text()).toContain('Teléfono');
    expect(text()).toContain('(opcional)');
  });

  it('toggles password and confirmation visibility independently', async () => {
    await configure();

    const password = fixture.nativeElement.querySelector(
      '#register-password',
    ) as HTMLInputElement;
    const confirmation = fixture.nativeElement.querySelector(
      '#register-confirm',
    ) as HTMLInputElement;
    const passwordToggle = fixture.nativeElement.querySelector(
      'button[aria-controls="register-password"]',
    ) as HTMLButtonElement;
    const confirmationToggle = fixture.nativeElement.querySelector(
      'button[aria-controls="register-confirm"]',
    ) as HTMLButtonElement;

    expect(password.type).toBe('password');
    expect(confirmation.type).toBe('password');

    passwordToggle.click();
    fixture.detectChanges();

    expect(password.type).toBe('text');
    expect(confirmation.type).toBe('password');
    expect(passwordToggle.getAttribute('aria-label')).toBe('Ocultar contraseña');

    confirmationToggle.click();
    fixture.detectChanges();

    expect(confirmation.type).toBe('text');
    expect(confirmationToggle.getAttribute('aria-label')).toBe(
      'Ocultar confirmación de contraseña',
    );

    passwordToggle.click();
    fixture.detectChanges();

    expect(password.type).toBe('password');
  });

  it('blocks submission with Spanish messages when required fields are missing', async () => {
    await configure();

    submit();

    expect(panelSession.register).not.toHaveBeenCalled();
    expect(text()).toContain('Este campo es obligatorio.');
  });

  it('validates password length, confirmation match and phone length', async () => {
    await configure();

    fillValidForm();
    setInput('#register-email', 'ada@');
    submit();
    expect(panelSession.register).not.toHaveBeenCalled();
    expect(text()).toContain('Ingresá un correo electrónico válido.');

    setInput('#register-email', 'ada@example.com');
    setInput('#register-password', 'corta');
    setInput('#register-confirm', 'corta');
    submit();
    expect(panelSession.register).not.toHaveBeenCalled();
    expect(text()).toContain('La contraseña debe tener al menos 8 caracteres.');

    setInput('#register-password', 'secreta123');
    setInput('#register-confirm', 'secreta456');
    submit();
    expect(panelSession.register).not.toHaveBeenCalled();
    expect(text()).toContain('Las contraseñas no coinciden.');

    setInput('#register-confirm', 'secreta123');
    setInput('#register-phone', '1'.repeat(31));
    submit();
    expect(panelSession.register).not.toHaveBeenCalled();
    expect(text()).toContain('El teléfono no puede superar los 30 caracteres.');
  });

  it('registers with return_to, optional phone and without the confirmation field', async () => {
    const subject = new Subject<{ return_to?: string }>();
    panelSession.register = vi.fn(() => subject);
    await configure();

    fillValidForm();
    setInput('#register-phone', '  +54 (11) 1234-5678  ');
    submit();

    expect(panelSession.register).toHaveBeenCalledWith({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      password: 'secreta123',
      phone: '+54 (11) 1234-5678',
      return_to: '/catalog?page=2',
    });
    const body = panelSession.register.mock.calls[0][0];
    expect(body).not.toHaveProperty('confirm');
    expect(findButton('Creando cuenta…').disabled).toBe(true);
    expect(text()).toContain('Creando tu cuenta…');

    fixture.componentInstance['submit']();
    expect(panelSession.register).toHaveBeenCalledTimes(1);

    subject.next({ return_to: '/catalog' });
    subject.complete();
    fixture.detectChanges();

    expect(text()).toContain(
      'Tu cuenta quedó creada. Verificá tu correo antes de iniciar sesión.',
    );
  });

  it('omits phone when it is empty', async () => {
    await configure();

    fillValidForm();
    submit();

    const body = panelSession.register.mock.calls[0][0];
    expect(body).not.toHaveProperty('phone');
    expect(body.return_to).toBe('/catalog?page=2');
  });

  it('offers to resend verification after a successful registration', async () => {
    await configure();

    fillValidForm();
    submit();
    fixture.detectChanges();

    expect(
      (fixture.nativeElement.querySelector('#resend-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');
    expect(text()).not.toContain('Crear cuenta');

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

  it('warns about an existing account and offers login and recovery keeping the data', async () => {
    panelSession.register = vi.fn(() =>
      throwError(() => httpError(409, { error: 'EMAIL_ALREADY_EXISTS' }, 'Conflict')),
    );
    await configure();
    const loginSpy = vi.fn();
    const recoverySpy = vi.fn();
    fixture.componentInstance.loginRequested.subscribe(loginSpy);
    fixture.componentInstance.recoveryRequested.subscribe(recoverySpy);

    fillValidForm();
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.EMAIL_ALREADY_EXISTS);
    expect(
      (fixture.nativeElement.querySelector('#register-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');
    expect(
      (fixture.nativeElement.querySelector('#register-name') as HTMLInputElement).value,
    ).toBe('Ada');

    findButton('Iniciar sesión').click();
    findButton('Recuperar contraseña').click();
    expect(loginSpy).toHaveBeenCalled();
    expect(recoverySpy).toHaveBeenCalled();
  });

  it('shows the backend message on 503 and preserves the entered data', async () => {
    panelSession.register = vi.fn(() =>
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

    fillValidForm();
    submit();

    expect(text()).toContain(
      'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.',
    );
    expect(
      (fixture.nativeElement.querySelector('#register-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');
    expect(
      (fixture.nativeElement.querySelector('#register-surname') as HTMLInputElement).value,
    ).toBe('Lovelace');
    expect(findButton('Crear cuenta').disabled).toBe(false);
  });
});
