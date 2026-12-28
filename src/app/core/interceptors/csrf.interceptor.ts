import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { environment } from '../../../environments/environment';

const XSRF_COOKIE_NAME = 'XSRF-TOKEN';
const XSRF_HEADER_NAME = 'X-XSRF-TOKEN';
const UNSAFE_METHODS: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const IDENTITY_BASE_URL = `${environment.apiBaseUrl}/panel/identity/`;
const SHOP_URL = `${environment.apiBaseUrl}/panel/shop`;

export const csrfInterceptor: HttpInterceptorFn = (request, next) => {
  if (!requiresXsrfHeader(request)) {
    return next(request);
  }

  const token = readCookie(XSRF_COOKIE_NAME);
  if (token === null) {
    return next(request);
  }

  return next(request.clone({ setHeaders: { [XSRF_HEADER_NAME]: token } }));
};

function requiresXsrfHeader(request: HttpRequest<unknown>): boolean {
  return UNSAFE_METHODS.has(request.method.toUpperCase()) && isProtectedUrl(request.url);
}

function isProtectedUrl(url: string): boolean {
  return url.startsWith(IDENTITY_BASE_URL) || url === SHOP_URL || url.startsWith(`${SHOP_URL}/`);
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const entry = document.cookie
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix));

  if (!entry) {
    return null;
  }

  const encodedValue = entry.slice(prefix.length);
  if (!encodedValue) {
    return null;
  }

  return decodeCookieValue(encodedValue);
}

function decodeCookieValue(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch (error: unknown) {
    if (error instanceof URIError) {
      return null;
    }
    throw error;
  }
}
