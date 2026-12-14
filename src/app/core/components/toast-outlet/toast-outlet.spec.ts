import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '../../services/toast/toast.service';
import { ToastOutlet } from './toast-outlet';

describe('ToastOutlet', () => {
  let toastService: ToastService;

  beforeEach(() => {
    vi.useFakeTimers();
    toastService = new ToastService();

    TestBed.configureTestingModule({
      providers: [{ provide: ToastService, useValue: toastService }],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('renders success and error toasts with accessible roles', () => {
    const fixture = TestBed.createComponent(ToastOutlet);

    toastService.success('Guardado');
    toastService.error('Falló');
    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;

    expect(status.textContent).toContain('Guardado');
    expect(status.classList.contains('border-accent')).toBe(true);
    expect(alert.textContent).toContain('Falló');
    expect(alert.classList.contains('border-destructive')).toBe(true);
  });

  it('removes a toast when it expires', () => {
    const fixture = TestBed.createComponent(ToastOutlet);

    toastService.success('Guardado');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Guardado');

    vi.advanceTimersByTime(2000);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Guardado');
  });
});
