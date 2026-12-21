import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { CATEGORY_STORAGE_KEYS } from '../../constants/category-storage-keys';
import { PendingCategoryOperation } from '../../models/pending-category-operation';
import { Session } from '../session/session';
import { ToastService } from '../toast/toast.service';
import { CategoryRecovery } from './category-recovery';

describe('CategoryRecovery', () => {
  let recovery: CategoryRecovery;
  let authenticated: boolean;
  let toastService: { error: ReturnType<typeof vi.fn> };

  const operation: PendingCategoryOperation = {
    kind: 'persist',
    categories: [
      {
        id: 'c1',
        name: 'Mates',
        order: 1,
        backgroundColor: '#ffffff',
        borderColor: '#d9d3cd',
        backgroundColorEnabled: true,
        borderColorEnabled: true,
      },
    ],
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
    recovery = TestBed.inject(CategoryRecovery);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('persists the intention in sessionStorage under the categories key', () => {
    recovery.remember(operation);

    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toContain('Mates');
  });

  it('retries a pending operation once and clears it', () => {
    recovery.remember(operation);
    const replayed: PendingCategoryOperation[] = [];
    const replay = (pending: PendingCategoryOperation): Observable<unknown> => {
      replayed.push(pending);
      return of(undefined);
    };

    recovery.resumeIfPending(replay);

    expect(replayed).toEqual([operation]);
    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('does nothing while there is no session', () => {
    authenticated = false;
    recovery.remember(operation);
    const replay = vi.fn(() => of(undefined));

    recovery.resumeIfPending(replay);

    expect(replay).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).not.toBeNull();
  });

  it('discards the intention and shows the backend error when the retry fails again', () => {
    recovery.remember(operation);

    recovery.resumeIfPending(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              error: 'conflicto_de_categoria',
              message: 'Ya existe una categoría con ese nombre',
            },
          }),
      ),
    );

    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();
    expect(toastService.error).toHaveBeenCalledWith('Ya existe una categoría con ese nombre');
  });

  it('clears a stored intention that cannot be parsed', () => {
    sessionStorage.setItem(CATEGORY_STORAGE_KEYS.pendingOperation, '{broken');
    const replay = vi.fn(() => of(undefined));

    recovery.resumeIfPending(replay);

    expect(replay).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();
  });
});
