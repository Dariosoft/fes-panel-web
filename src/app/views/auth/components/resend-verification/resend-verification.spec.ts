import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { AuthReturnRoute } from '../../../../core/services/auth/auth-return-route';
import { PanelSession } from '../../../../core/services/session/panel-session';
import { AUTH_ERROR_MESSAGES } from '../../../../core/utils/auth-error';
import { ResendVerification } from './resend-verification';

describe('ResendVerification', () => {
  let fixture: ComponentFixture<ResendVerification>;
  let panelSession: { resendVerification: ReturnType<typeof vi.fn> };
  let returnPath: string;

  const configure = async (email = 'ada@example.com'): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [ResendVerification],
      providers: [
        { provide: PanelSession, useValue: panelSession },
        { provide: AuthReturnRoute, useValue: { current: () => returnPath } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ResendVerification);
    fixture.componentRef.setInput('email', email);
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
    panelSession = { resendVerification: vi.fn(() => of(undefined)) };
  });

  it('preloads the email and allows editing it', async () => {
    await configure('ada@example.com');
    const input = fixture.nativeElement.querySelector('#resend-email') as HTMLInputElement;

    expect(input.value).toBe('ada@example.com');

    setInput('#resend-email', 'nueva@example.com');
    expect(input.value).toBe('nueva@example.com');
  });

  it('blocks the resend with a Spanish message when the email is invalid', async () => {
    await configure('');
    setInput('#resend-email', 'ada@');

    submit();

    expect(panelSession.resendVerification).not.toHaveBeenCalled();
    expect(text()).toContain('Ingresá un correo electrónico válido.');
  });

  it('resends verification with email and return_to while blocking duplicates', async () => {
    const subject = new Subject<void>();
    panelSession.resendVerification = vi.fn(() => subject);
    await configure('ada@example.com');

    submit();

    expect(panelSession.resendVerification).toHaveBeenCalledWith({
      email: 'ada@example.com',
      return_to: '/catalog?page=2',
    });
    expect(findButton('Enviando…').disabled).toBe(true);
    fixture.componentInstance['submit']();
    expect(panelSession.resendVerification).toHaveBeenCalledTimes(1);

    subject.next();
    subject.complete();
    fixture.detectChanges();

    expect(text()).toContain('Te enviamos un nuevo correo de verificación.');
  });

  it('shows a confirmation in Spanish after resending', async () => {
    await configure('ada@example.com');

    submit();

    expect(text()).toContain('Te enviamos un nuevo correo de verificación.');
    expect(findButton('Reenviar verificación').disabled).toBe(false);
  });

  it('shows a general error and keeps the email when resend fails', async () => {
    panelSession.resendVerification = vi.fn(() =>
      throwError(() => httpError(503, { error: 'servicio_no_disponible' }, 'Unavailable')),
    );
    await configure('ada@example.com');

    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.GENERAL);
    expect(
      (fixture.nativeElement.querySelector('#resend-email') as HTMLInputElement).value,
    ).toBe('ada@example.com');
  });

  it('uses the backend message on 503', async () => {
    panelSession.resendVerification = vi.fn(() =>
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
    await configure('ada@example.com');

    submit();

    expect(text()).toContain(
      'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.',
    );
  });
});
