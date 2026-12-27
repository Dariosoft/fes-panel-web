import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { PanelSession } from '../../core/services/session/panel-session';
import { Session } from '../../core/services/session/session';
import { AUTH_ERROR_MESSAGES } from '../../core/utils/auth-error';
import { VerifyEmailView } from './verify-email';

describe('VerifyEmailView', () => {
  let fixture: ComponentFixture<VerifyEmailView>;
  let panelSession: { verifyEmail: ReturnType<typeof vi.fn> };
  let session: { refresh: ReturnType<typeof vi.fn> };
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let token: string | null;

  const configure = async (): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [VerifyEmailView],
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
    fixture = TestBed.createComponent(VerifyEmailView);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const text = (): string => fixture.nativeElement.textContent as string;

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
    token = 'verify-token';
    panelSession = { verifyEmail: vi.fn(() => of({ return_to: '/catalog' })) };
    session = { refresh: vi.fn(() => of({ authenticated: true })) };
    router = { navigateByUrl: vi.fn(() => Promise.resolve(true)) };
  });

  it('shows an invalid link without calling the API when the token is missing', async () => {
    token = null;
    await configure();

    expect(panelSession.verifyEmail).not.toHaveBeenCalled();
    expect(text()).toContain(AUTH_ERROR_MESSAGES.INVALID_TOKEN);
    expect(findButton('Ir a autenticación')).toBeDefined();

    findButton('Ir a autenticación').click();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth');
    expect(session.refresh).not.toHaveBeenCalled();
  });

  it('verifies automatically with the token showing a loading state', async () => {
    const subject = new Subject<{ return_to?: string }>();
    panelSession.verifyEmail = vi.fn(() => subject);
    await configure();

    expect(panelSession.verifyEmail).toHaveBeenCalledWith('verify-token');
    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement | null;
    expect(status?.textContent).toContain('Verificando tu correo…');
    expect(status?.getAttribute('aria-busy')).toBe('true');

    subject.next({ return_to: '/catalog?page=2' });
    subject.complete();
    fixture.detectChanges();

    expect(session.refresh).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/catalog?page=2');
    expect(panelSession.verifyEmail).toHaveBeenCalledTimes(1);
  });

  it('navigates to the panel root when the response has no return_to', async () => {
    panelSession.verifyEmail = vi.fn(() => of({}));
    await configure();

    expect(session.refresh).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('converts a same-origin absolute return_to into a panel path', async () => {
    panelSession.verifyEmail = vi.fn(() =>
      of({ return_to: `${globalThis.location.origin}/shop?tab=1` }),
    );
    await configure();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/shop?tab=1');
  });

  it('shows an expired link message, does not refresh and offers authentication', async () => {
    panelSession.verifyEmail = vi.fn(() =>
      throwError(() => httpError(400, { error: 'EXPIRED_TOKEN' }, 'Bad Request')),
    );
    await configure();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.EXPIRED_TOKEN);
    expect(session.refresh).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    findButton('Ir a autenticación').click();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth');
  });

  it('shows an invalid link message without opening a session', async () => {
    panelSession.verifyEmail = vi.fn(() =>
      throwError(() => httpError(400, { error: 'INVALID_TOKEN' }, 'Bad Request')),
    );
    await configure();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.INVALID_TOKEN);
    expect(session.refresh).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('shows a general error and does not open a session on other failures', async () => {
    panelSession.verifyEmail = vi.fn(() =>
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

    expect(text()).toContain(
      'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.',
    );
    expect(session.refresh).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('offers to retry the session refresh without resending the token', async () => {
    panelSession.verifyEmail = vi.fn(() => of({ return_to: '/shop' }));
    session.refresh = vi
      .fn()
      .mockReturnValueOnce(throwError(() => new Error('boom')))
      .mockReturnValueOnce(of({ authenticated: true }));
    await configure();

    expect(text()).toContain(AUTH_ERROR_MESSAGES.GENERAL);
    expect(router.navigateByUrl).not.toHaveBeenCalled();

    findButton('Reintentar').click();
    fixture.detectChanges();

    expect(panelSession.verifyEmail).toHaveBeenCalledTimes(1);
    expect(session.refresh).toHaveBeenCalledTimes(2);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/shop');
  });
});
