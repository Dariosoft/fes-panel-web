import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { csrfInterceptor } from '../../interceptors/csrf.interceptor';
import { ExternalNavigation } from '../navigation/external-navigation';
import { PanelSession } from './panel-session';

describe('PanelSession', () => {
  let panelSession: PanelSession;
  let httpTesting: HttpTestingController;
  let externalNavigation: { navigateTo: ReturnType<typeof vi.fn> };
  const identityBaseUrl = `${environment.apiBaseUrl}/panel/identity`;
  const sessionUrl = `${identityBaseUrl}/session`;

  beforeEach(() => {
    externalNavigation = { navigateTo: vi.fn() };
    document.cookie = 'XSRF-TOKEN=csrf-token; path=/';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([csrfInterceptor])),
        provideHttpClientTesting(),
        { provide: ExternalNavigation, useValue: externalNavigation },
      ],
    });
    panelSession = TestBed.inject(PanelSession);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('gets the current panel identity session with credentials without CSRF header', () => {
    panelSession.getSession().subscribe();

    const request = httpTesting.expectOne(sessionUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.has('X-XSRF-TOKEN')).toBe(false);
    request.flush({ authenticated: false });
  });

  it('deletes the current panel identity session with credentials and CSRF header', () => {
    panelSession.logout().subscribe();

    const request = httpTesting.expectOne(sessionUrl);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-token');
    request.flush({ authenticated: false });
  });

  it('logs in with email and password without return_to', () => {
    panelSession.login({ email: 'ada@example.com', password: 'secreta123' }).subscribe();

    const request = httpTesting.expectOne(`${identityBaseUrl}/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-token');
    expect(request.request.body).toEqual({
      email: 'ada@example.com',
      password: 'secreta123',
    });
    expect(request.request.body).not.toHaveProperty('return_to');
    request.flush(null);
  });

  it('registers with return_to and does not send a confirmation field', () => {
    panelSession
      .register({
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        password: 'secreta123',
        phone: '+54 11 1234-5678',
        return_to: '/catalog',
      })
      .subscribe();

    const request = httpTesting.expectOne(`${identityBaseUrl}/register`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-token');
    expect(request.request.body).toEqual({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      password: 'secreta123',
      phone: '+54 11 1234-5678',
      return_to: '/catalog',
    });
    expect(request.request.body).not.toHaveProperty('confirm');
    request.flush({});
  });

  it('resends verification with email and return_to', () => {
    panelSession
      .resendVerification({ email: 'ada@example.com', return_to: '/shop' })
      .subscribe();

    const request = httpTesting.expectOne(`${identityBaseUrl}/verify-email/resend`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-token');
    expect(request.request.body).toEqual({
      email: 'ada@example.com',
      return_to: '/shop',
    });
    request.flush(null);
  });

  it('requests password recovery with email and return_to', () => {
    panelSession
      .requestPasswordRecovery({ email: 'ada@example.com', return_to: '/categories' })
      .subscribe();

    const request = httpTesting.expectOne(`${identityBaseUrl}/password/forgot`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-token');
    expect(request.request.body).toEqual({
      email: 'ada@example.com',
      return_to: '/categories',
    });
    request.flush(null, { status: 202, statusText: 'Accepted' });
  });

  it('verifies email sending only the token', () => {
    let returnTo: string | undefined;
    panelSession.verifyEmail('token-123').subscribe((response) => {
      returnTo = response.return_to;
    });

    const request = httpTesting.expectOne(`${identityBaseUrl}/verify-email`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-token');
    expect(request.request.body).toEqual({ token: 'token-123' });
    request.flush({ return_to: '/catalog' });

    expect(returnTo).toBe('/catalog');
  });

  it('resets the password sending only token and password', () => {
    let returnTo: string | undefined;
    panelSession
      .resetPassword({ token: 'token-123', password: 'nuevaClave1' })
      .subscribe((response) => {
        returnTo = response.return_to;
      });

    const request = httpTesting.expectOne(`${identityBaseUrl}/password/reset`);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-token');
    expect(request.request.body).toEqual({
      token: 'token-123',
      password: 'nuevaClave1',
    });
    expect(request.request.body).not.toHaveProperty('confirm');
    expect(request.request.body).not.toHaveProperty('return_to');
    request.flush({ return_to: '/shop' });

    expect(returnTo).toBe('/shop');
  });

  it('always includes the encoded return_to when navigating to Google login', () => {
    panelSession.enterWithGoogle('/catalog?page=1');

    expect(externalNavigation.navigateTo).toHaveBeenCalledWith(
      `${identityBaseUrl}/login/google?return_to=%2Fcatalog%3Fpage%3D1`,
    );
  });

  it('includes the panel root as return_to for Google login', () => {
    panelSession.enterWithGoogle('/');

    expect(externalNavigation.navigateTo).toHaveBeenCalledWith(
      `${identityBaseUrl}/login/google?return_to=%2F`,
    );
  });

  it('only calls URLs under the panel identity boundary', () => {
    panelSession.getSession().subscribe();
    panelSession.logout().subscribe();
    panelSession.login({ email: 'ada@example.com', password: 'secreta123' }).subscribe();
    panelSession
      .register({
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        password: 'secreta123',
        return_to: '/',
      })
      .subscribe();
    panelSession.resendVerification({ email: 'ada@example.com', return_to: '/' }).subscribe();
    panelSession
      .requestPasswordRecovery({ email: 'ada@example.com', return_to: '/' })
      .subscribe();
    panelSession.verifyEmail('token-123').subscribe();
    panelSession.resetPassword({ token: 'token-123', password: 'nuevaClave1' }).subscribe();
    panelSession.enterWithGoogle('/');

    const requests = httpTesting.match((candidate) =>
      candidate.url.startsWith(identityBaseUrl),
    );
    expect(requests.length).toBe(8);
    for (const request of requests) {
      expect(request.request.url.startsWith(`${identityBaseUrl}/`)).toBe(true);
      expect(request.request.url).not.toContain('fes-account-api');
      expect(request.request.url).not.toContain('fes-notifications-api');
      if (request.request.method === 'GET' || request.request.method === 'DELETE') {
        request.flush({ authenticated: false });
      } else {
        request.flush({});
      }
    }
    expect(externalNavigation.navigateTo).toHaveBeenCalledWith(
      expect.stringMatching(/^https?:\/\/.+\/panel\/identity\/login\/google\?return_to=/),
    );
    const googleUrl = externalNavigation.navigateTo.mock.calls[0][0] as string;
    expect(googleUrl).not.toContain('fes-account-api');
    expect(googleUrl).not.toContain('fes-notifications-api');
  });
});
