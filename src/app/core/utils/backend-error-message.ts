import { HttpErrorResponse } from '@angular/common/http';

function readBackendMessage(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }

  if (typeof error.error !== 'object' || error.error === null) {
    return null;
  }

  const message = (error.error as Record<string, unknown>)['message'];
  if (typeof message !== 'string') {
    return null;
  }

  const trimmed = message.trim();
  return trimmed === '' ? null : trimmed;
}

export function resolveBackendErrorMessage(error: unknown, fallback: string): string {
  return readBackendMessage(error) ?? fallback;
}
