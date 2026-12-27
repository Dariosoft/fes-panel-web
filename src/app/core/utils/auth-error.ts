import { HttpErrorResponse } from '@angular/common/http';
import { resolveBackendErrorMessage } from './backend-error-message';

export const AUTH_ERROR_MESSAGES = {
  EMAIL_ALREADY_EXISTS:
    'Ya existe una cuenta con ese correo. Podés iniciar sesión o recuperar tu contraseña.',
  EMAIL_NOT_VERIFIED:
    'Tu cuenta todavía no tiene el correo verificado. Verificá tu correo para poder iniciar sesión.',
  INVALID_CREDENTIALS: 'El correo o la contraseña son incorrectos.',
  INVALID_TOKEN: 'El enlace no es válido.',
  EXPIRED_TOKEN: 'El enlace expiró. Solicitá uno nuevo.',
  PASSWORD_RECOVERY_NOT_FOUND: 'No existe una cuenta con ese correo.',
  GENERAL: 'No pudimos completar la solicitud. Intentá de nuevo más tarde.',
} as const;

export type AuthErrorCode =
  | 'EMAIL_ALREADY_EXISTS'
  | 'EMAIL_NOT_VERIFIED'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_TOKEN'
  | 'EXPIRED_TOKEN';

const TRANSLATED_CODES: readonly AuthErrorCode[] = [
  'EMAIL_ALREADY_EXISTS',
  'EMAIL_NOT_VERIFIED',
  'INVALID_CREDENTIALS',
  'INVALID_TOKEN',
  'EXPIRED_TOKEN',
];

export function readAuthErrorCode(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }

  if (typeof error.error !== 'object' || error.error === null) {
    return null;
  }

  const code = (error.error as Record<string, unknown>)['error'];
  return typeof code === 'string' ? code : null;
}

export function isAuthError(error: unknown, code: string): boolean {
  return readAuthErrorCode(error) === code;
}

export function isPasswordRecoveryNotFound(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 404;
}

export function resolveAuthErrorMessage(error: unknown): string {
  const code = readAuthErrorCode(error) as AuthErrorCode | null;
  if (code && TRANSLATED_CODES.includes(code)) {
    return AUTH_ERROR_MESSAGES[code];
  }
  return resolveBackendErrorMessage(error, AUTH_ERROR_MESSAGES.GENERAL);
}
