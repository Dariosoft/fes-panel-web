import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { PanelSession } from '../../core/services/session/panel-session';
import { Session } from '../../core/services/session/session';
import { AUTH_ERROR_MESSAGES } from '../../core/utils/auth-error';
import { ResetPasswordView } from './reset-password';

describe('ResetPasswordView', () => {
  let fixture: ComponentFixture<ResetPasswordView>;
  let panelSession: { resetPassword: ReturnType<typeof vi.fn> };
  let session: { refresh: ReturnType<typeof vi.fn> };
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let token: string | null;

  const configure = async (): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [ResetPasswordView],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: { get: (key: string) => (key === 'token' ? token : null) } },
          },
        },
        { provide: Router, useValue: router },
        { provide: PanelSession, useValue: panelSession },
        { provide: Session, useValue: session },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ResetPasswordView);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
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
    token = 'reset-token';
    panelSession = { resetPassword: vi.fn(() => of({ return_to: '/catalog' })) };
    session = { refresh: vi.fn(() => of({ authenticated: true })) };
    router = { navigateByUrl: vi.fn(() => Promise.resolve(true)) };
  });

  it('shows an invalid link and offers a new recovery when the token is missing', async () => {
    token = null;
    await configure();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.INVALID_TOKEN);
    expect(panelSession.resetPassword).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#reset-password')).toBeNull();

    findButton('Solicitar nueva recuperación').click();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth?mode=recovery');
    expect(session.refresh).not.toHaveBeenCalled();
  });

  it('shows the new password and confirmation fields when there is a token', async () => {
    await configure();

    expect(fixture.nativeElement.querySelector('#reset-password')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#reset-confirm')).not.toBeNull();
    expect(text()).toContain('Contraseña nueva');
    expect(text()).toContain('Repetir contraseña');
  });

  it('toggles password and confirmation visibility independently', async () => {
    await configure();

    const password = fixture.nativeElement.querySelector(
      '#reset-password',
    ) as HTMLInputElement;
    const confirmation = fixture.nativeElement.querySelector(
      '#reset-confirm',
    ) as HTMLInputElement;
    const passwordToggle = fixture.nativeElement.querySelector(
      'button[aria-controls="reset-password"]',
    ) as HTMLButtonElement;
    const confirmationToggle = fixture.nativeElement.querySelector(
      'button[aria-controls="reset-confirm"]',
    ) as HTMLButtonElement;

    expect(password.type).toBe('password');
    expect(confirmation.type).toBe('password');

    passwordToggle.click();
    fixture.detectChanges();

    expect(password.type).toBe('text');
    expect(confirmation.type).toBe('password');

    confirmationToggle.click();
    fixture.detectChanges();

    expect(confirmation.type).toBe('text');
    expect(confirmationToggle.getAttribute('aria-label')).toBe(
      'Ocultar confirmación de contraseña',
    );

    confirmationToggle.click();
    fixture.detectChanges();

    expect(confirmation.type).toBe('password');
  });

  it('validates required fields, minimum length and confirmation match', async () => {
    await configure();

    submit();
    expect(panelSession.resetPassword).not.toHaveBeenCalled();
    expect(text()).toContain('Este campo es obligatorio.');

    setInput('#reset-password', 'corta');
    setInput('#reset-confirm', 'corta');
    submit();
    expect(panelSession.resetPassword).not.toHaveBeenCalled();
    expect(text()).toContain('La contraseña debe tener al menos 8 caracteres.');

    setInput('#reset-password', 'nuevaClave1');
    setInput('#reset-confirm', 'otraClave1');
    submit();
    expect(panelSession.resetPassword).not.toHaveBeenCalled();
    expect(text()).toContain('Las contraseñas no coinciden.');
  });

  it('resets the password with token and password only, refreshing the session and returning', async () => {
    const subject = new Subject<{ return_to?: string }>();
    panelSession.resetPassword = vi.fn(() => subject);
    await configure();

    setInput('#reset-password', 'nuevaClave1');
    setInput('#reset-confirm', 'nuevaClave1');
    submit();

    expect(panelSession.resetPassword).toHaveBeenCalledWith({
      token: 'reset-token',
      password: 'nuevaClave1',
    });
    const body = panelSession.resetPassword.mock.calls[0][0];
    expect(body).not.toHaveProperty('confirm');
    expect(body).not.toHaveProperty('return_to');
    expect(findButton('Restableciendo…').disabled).toBe(true);
    expect(text()).toContain('Restableciendo tu contraseña…');

    fixture.componentInstance['submit']();
    expect(panelSession.resetPassword).toHaveBeenCalledTimes(1);

    subject.next({ return_to: '/catalog?page=2' });
    subject.complete();
    fixture.detectChanges();

    expect(session.refresh).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/catalog?page=2');
  });

  it('navigates to the panel root when reset response has no return_to', async () => {
    panelSession.resetPassword = vi.fn(() => of({}));
    await configure();

    setInput('#reset-password', 'nuevaClave1');
    setInput('#reset-confirm', 'nuevaClave1');
    submit();

    expect(session.refresh).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('shows an invalid token message without opening a session', async () => {
    panelSession.resetPassword = vi.fn(() =>
      throwError(() => httpError(400, { error: 'INVALID_TOKEN' }, 'Bad Request')),
    );
    await configure();

    setInput('#reset-password', 'nuevaClave1');
    setInput('#reset-confirm', 'nuevaClave1');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.INVALID_TOKEN);
    expect(session.refresh).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('shows an expired token message and offers a new recovery without opening a session', async () => {
    panelSession.resetPassword = vi.fn(() =>
      throwError(() => httpError(400, { error: 'EXPIRED_TOKEN' }, 'Bad Request')),
    );
    await configure();

    setInput('#reset-password', 'nuevaClave1');
    setInput('#reset-confirm', 'nuevaClave1');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.EXPIRED_TOKEN);
    expect(session.refresh).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    findButton('Solicitar nueva recuperación').click();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth?mode=recovery');
  });

  it('shows a general error on 503 without opening a session', async () => {
    panelSession.resetPassword = vi.fn(() =>
      throwError(() => httpError(503, { error: 'servicio_no_disponible' }, 'Unavailable')),
    );
    await configure();

    setInput('#reset-password', 'nuevaClave1');
    setInput('#reset-confirm', 'nuevaClave1');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.GENERAL);
    expect(session.refresh).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(findButton('Restablecer contraseña').disabled).toBe(false);
  });

  it('offers to retry the session refresh without resending the reset token', async () => {
    panelSession.resetPassword = vi.fn(() => of({ return_to: '/shop' }));
    session.refresh = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('boom')))
      .mockReturnValueOnce(of({ authenticated: true }));
    await configure();

    setInput('#reset-password', 'nuevaClave1');
    setInput('#reset-confirm', 'nuevaClave1');
    submit();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.GENERAL);
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    findButton('Reintentar').click();
    fixture.detectChanges();

    expect(panelSession.resetPassword).toHaveBeenCalledTimes(1);
    expect(session.refresh).toHaveBeenCalledTimes(2);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/shop');
  });
});
