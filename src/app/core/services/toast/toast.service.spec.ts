import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('dismisses success toasts after two seconds', () => {
    vi.useFakeTimers();
    const service = new ToastService();

    service.success('Guardado');

    expect(service.toasts()).toEqual([
      { id: 1, message: 'Guardado', type: 'success' },
    ]);

    vi.advanceTimersByTime(1999);
    expect(service.toasts()).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(service.toasts()).toHaveLength(0);
  });

  it('dismisses error toasts after four seconds', () => {
    vi.useFakeTimers();
    const service = new ToastService();

    service.error('Falló');

    vi.advanceTimersByTime(3999);
    expect(service.toasts()).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(service.toasts()).toHaveLength(0);
  });

  it('dismisses a toast manually', () => {
    const service = new ToastService();

    service.info('Aviso');
    service.dismiss(1);

    expect(service.toasts()).toHaveLength(0);
  });
});
