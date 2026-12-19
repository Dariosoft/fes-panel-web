import { HttpErrorResponse } from '@angular/common/http';
import { resolveBackendErrorMessage } from './backend-error-message';

describe('resolveBackendErrorMessage', () => {
  const fallback = 'No pudimos guardar tu tienda. Intentá de nuevo.';

  it('returns the backend message when the response includes one', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: {
        error: 'VALIDATION_ERROR',
        message: 'El slug solo puede tener minúsculas, números y guiones simples de hasta 80 caracteres.',
      },
    });

    expect(resolveBackendErrorMessage(error, fallback)).toBe(
      'El slug solo puede tener minúsculas, números y guiones simples de hasta 80 caracteres.',
    );
  });

  it('trims the backend message', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { message: '  Slug inválido.  ' },
    });

    expect(resolveBackendErrorMessage(error, fallback)).toBe('Slug inválido.');
  });

  it('uses the fallback when the error has no backend message', () => {
    expect(resolveBackendErrorMessage(new Error('boom'), fallback)).toBe(fallback);
    expect(
      resolveBackendErrorMessage(new HttpErrorResponse({ status: 500, error: 'failure' }), fallback),
    ).toBe(fallback);
    expect(
      resolveBackendErrorMessage(
        new HttpErrorResponse({ status: 400, error: { message: '   ' } }),
        fallback,
      ),
    ).toBe(fallback);
  });
});
