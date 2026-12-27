import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { AuthReturnRoute } from '../../../../core/services/auth/auth-return-route';
import { PanelSession } from '../../../../core/services/session/panel-session';
import { AUTH_ERROR_MESSAGES } from '../../../../core/utils/auth-error';
import { RecoveryForm } from './recovery-form';

describe('RecoveryForm', () => {
  let fixture: ComponentFixture<RecoveryForm>;
  let panelSession: { requestPasswordRecovery: ReturnType<typeof vi.fn> };
  let returnPath: string;

  const configure = async (): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [RecoveryForm],
      providers: [
        { provide: PanelSession, useValue: panelSession },
        { provide: AuthReturnRoute, useValue: { current: () => returnPath } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RecoveryForm);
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
    panelSession = { requestPasswordRecovery: vi.fn(() => of(undefined)) };
  });

  it('renders the email field with its Spanish label', async () => {
    await configure();

    expect(fixture.nativeElement.querySelector('#recovery-email')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('label[for="recovery-email"]')?.textContent).toContain(
      'Correo electrónico',
    );
  });

  it('blocks the request and shows a Spanish message for an invalid email', async () => {
    await configure();

    setInput('#recovery-email', 'ada@');
    submit();

    expect(panelSession.requestPasswordRecovery).not.toHaveBeenCalled();
    expect(text()).toContain('Ingresá un correo electrónico válido.');
  });

  it('requests recovery with email and return_to blocking duplicate submissions', async () => {
    const subject = new Subject<void>();
    panelSession.requestPasswordRecovery = vi.fn(() => subject);
    await configure();

    setInput('#recovery-email', '  ada@example.com  ');
    submit();

    expect(panelSession.requestPasswordRecovery).toHaveBeenCalledWith({
      email: 'ada@example.com',
      return_to: '/catalog?page=2',
    });
    expect(findButton('Enviando…').disabled).toBe(true);
    fixture.componentInstance['submit']();
    expect(panelSession.requestPasswordRecovery).toHaveBeenCalledTimes(1);

    subject.next();
    subject.complete();
    fixture.detectChanges();

    expect(text()).toContain(
      'Se enviaron las instrucciones para restablecer la contraseña.',
    );
  });

  it('shows a small confirmation on 202 without waiting for email delivery', async () => {
    panelSession.requestPasswordRecovery = vi.fn(() => of(undefined));
    await configure();

    setInput('#recovery-email', 'ada@example.com');
    submit();

    expect(text()).toContain(
      'Se enviaron las instrucciones para restablecer la contraseña.',
    );
    expect(findButton('Volver a iniciar sesión')).toBeDefined();
  });

  it('shows the explicit message on 404 and keeps the entered email', async () => {
    panelSession.requestPasswordRecovery = vi.fn(() =>
      throwError(() => httpError(404, { error: 'not_found' }, 'Not Found')),
    );
    await configure();

    setInput('#recovery-email', 'nadie@example.com');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.PASSWORD_RECOVERY_NOT_FOUND);
    expect(
      (fixture.nativeElement.querySelector('#recovery-email') as HTMLInputElement).value,
    ).toBe('nadie@example.com');
    expect(findButton('Enviar instrucciones').disabled).toBe(false);
  });

  it('shows a general error on 503 keeping the email', async () => {
    panelSession.requestPasswordRecovery = vi.fn(() =>
      throwError(() => httpError(503, { error: 'servicio_no_disponible' }, 'Unavailable')),
    );
    await configure();

    setInput('#recovery-email', 'ada@example.com');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.GENERAL);
    expect(
      (fixture.nativeElement.querySelector('#recovery-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');
  });

  it('uses the backend message on 503 keeping the email', async () => {
    panelSession.requestPasswordRecovery = vi.fn(() =>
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

    setInput('#recovery-email', 'ada@example.com');
    submit();

    expect(text()).toContain(
      'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.',
    );
  });

  it('emits back to login from the recovery form and its confirmation', async () => {
    await configure();
    const backSpy = vi.fn();
    fixture.componentInstance.backToLogin.subscribe(backSpy);

    findButton('Volver a iniciar sesión').click();
    expect(backSpy).toHaveBeenCalledTimes(1);

    setInput('#recovery-email', 'ada@example.com');
    submit();
    findButton('Volver a iniciar sesión').click();
    expect(backSpy).toHaveBeenCalledTimes(2);
  });
});
