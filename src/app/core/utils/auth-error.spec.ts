import { HttpErrorResponse } from '@angular/common/http';
import {
  AUTH_ERROR_MESSAGES,
  isAuthError,
  isPasswordRecoveryNotFound,
  readAuthErrorCode,
  resolveAuthErrorMessage,
} from './auth-error';

const errorWith = (
  status: number,
  body: unknown,
  statusText = 'Error',
): HttpErrorResponse =>
  new HttpErrorResponse({
    status,
    statusText,
    error: body,
  });

describe('auth-error', () => {
  it.each([
    ['EMAIL_ALREADY_EXISTS', 409, AUTH_ERROR_MESSAGES.EMAIL_ALREADY_EXISTS],
    ['EMAIL_NOT_VERIFIED', 403, AUTH_ERROR_MESSAGES.EMAIL_NOT_VERIFIED],
    ['INVALID_CREDENTIALS', 401, AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS],
    ['INVALID_TOKEN', 400, AUTH_ERROR_MESSAGES.INVALID_TOKEN],
    ['EXPIRED_TOKEN', 400, AUTH_ERROR_MESSAGES.EXPIRED_TOKEN],
  ] as const)(
    'translates %s into its Spanish message',
    (code, status, expectedMessage) => {
      const error = errorWith(status, { error: code });

      expect(readAuthErrorCode(error)).toBe(code);
      expect(isAuthError(error, code)).toBe(true);
      expect(resolveAuthErrorMessage(error)).toBe(expectedMessage);
    },
  );

  it('detects the 404 of password recovery', () => {
    const error = errorWith(404, { error: 'not_found' });

    expect(isPasswordRecoveryNotFound(error)).toBe(true);
    expect(isPasswordRecoveryNotFound(errorWith(503, {}))).toBe(false);
    expect(isPasswordRecoveryNotFound(new Error('boom'))).toBe(false);
  });

  it('returns a general Spanish message for 503 without backend message', () => {
    const error = errorWith(503, { error: 'servicio_no_disponible' });

    expect(resolveAuthErrorMessage(error)).toBe(AUTH_ERROR_MESSAGES.GENERAL);
  });

  it('uses the backend message as fallback when there is no translated code', () => {
    const error = errorWith(
      503,
      {
        error: 'servicio_no_disponible',
        message: 'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.',
      },
      'Service Unavailable',
    );

    expect(resolveAuthErrorMessage(error)).toBe(
      'El servicio de cuentas no está disponible. Inténtalo de nuevo más tarde.',
    );
  });

  it('translates known codes even when the backend sends a message', () => {
    const error = errorWith(401, {
      error: 'INVALID_CREDENTIALS',
      message: 'invalid credentials',
    });

    expect(resolveAuthErrorMessage(error)).toBe(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
  });

  it('falls back to the general message for unknown errors', () => {
    expect(resolveAuthErrorMessage(new Error('network'))).toBe(AUTH_ERROR_MESSAGES.GENERAL);
    expect(resolveAuthErrorMessage(errorWith(500, { error: 'unknown' }))).toBe(
      AUTH_ERROR_MESSAGES.GENERAL,
    );
    expect(resolveAuthErrorMessage(errorWith(500, 'plain text'))).toBe(
      AUTH_ERROR_MESSAGES.GENERAL,
    );
  });

  it('does not report a code for non HTTP errors or non string codes', () => {
    expect(readAuthErrorCode(new Error('boom'))).toBeNull();
    expect(readAuthErrorCode(errorWith(500, null))).toBeNull();
    expect(readAuthErrorCode(errorWith(500, { error: 42 }))).toBeNull();
  });
});
