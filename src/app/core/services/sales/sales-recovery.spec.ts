import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { SALES_STORAGE_KEYS } from '../../constants/sales-storage-keys';
import { PendingSaleOperation } from '../../models/pending-sale-operation';
import { Session } from '../session/session';
import { ToastService } from '../toast/toast.service';
import { SalesRecovery } from './sales-recovery';

describe('SalesRecovery', () => {
  let recovery: SalesRecovery;
  let authenticated: boolean;
  let toastService: { error: ReturnType<typeof vi.fn> };

  const operation: PendingSaleOperation = {
    kind: 'accept',
    orderId: 'order-1',
  };

  beforeEach(() => {
    sessionStorage.clear();
    authenticated = true;
    toastService = { error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: Session, useValue: { authenticated: () => authenticated } },
        { provide: ToastService, useValue: toastService },
      ],
    });
    recovery = TestBed.inject(SalesRecovery);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('persists the pending operation in sessionStorage', () => {
    recovery.remember(operation);

    expect(sessionStorage.getItem(SALES_STORAGE_KEYS.pendingOperation)).toContain('order-1');
  });

  it('replays a pending operation once and clears it', () => {
    recovery.remember(operation);
    const replayed: PendingSaleOperation[] = [];

    recovery.resumeIfPending((pending) => {
      replayed.push(pending);
      return of(undefined);
    });

    expect(replayed).toEqual([operation]);
    expect(sessionStorage.getItem(SALES_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('does nothing while there is no session', () => {
    authenticated = false;
    recovery.remember(operation);
    const replay = vi.fn(() => of(undefined));

    recovery.resumeIfPending(replay);

    expect(replay).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(SALES_STORAGE_KEYS.pendingOperation)).not.toBeNull();
  });

  it('discards invalid pending payloads', () => {
    sessionStorage.setItem(SALES_STORAGE_KEYS.pendingOperation, '{invalid');
    const replay = vi.fn(() => of(undefined));

    recovery.resumeIfPending(replay);

    expect(replay).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(SALES_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('discards operations with an unknown kind or missing order id', () => {
    sessionStorage.setItem(
      SALES_STORAGE_KEYS.pendingOperation,
      JSON.stringify({ kind: 'unknown', orderId: 'order-1' }),
    );
    recovery.resumeIfPending(() => of(undefined));

    sessionStorage.setItem(
      SALES_STORAGE_KEYS.pendingOperation,
      JSON.stringify({ kind: 'ship' }),
    );
    recovery.resumeIfPending(() => of(undefined));

    expect(sessionStorage.getItem(SALES_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('clears the operation and shows the error when the retry fails', () => {
    recovery.remember(operation);

    recovery.resumeIfPending(() => throwError(() => new Error('boom')));

    expect(sessionStorage.getItem(SALES_STORAGE_KEYS.pendingOperation)).toBeNull();
    expect(toastService.error).toHaveBeenCalledWith(
      'No pudimos completar la operación pendiente. Intentá de nuevo.',
    );
  });
});
