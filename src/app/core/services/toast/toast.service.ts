import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

const SUCCESS_DURATION_MS = 2000;

const ERROR_DURATION_MS = 4000;

const INFO_DURATION_MS = 3000;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;
  private readonly toastsSignal = signal<readonly ToastMessage[]>([]);

  readonly toasts = this.toastsSignal.asReadonly();

  success(message: string): void {
    this.show(message, 'success', SUCCESS_DURATION_MS);
  }

  error(message: string): void {
    this.show(message, 'error', ERROR_DURATION_MS);
  }

  info(message: string): void {
    this.show(message, 'info', INFO_DURATION_MS);
  }

  show(message: string, type: ToastType = 'info', durationMs = INFO_DURATION_MS): void {
    const id = ++this.nextId;
    this.toastsSignal.update((toasts) => [...toasts, { id, message, type }]);

    setTimeout(() => this.dismiss(id), durationMs);
  }

  dismiss(id: number): void {
    this.toastsSignal.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}
