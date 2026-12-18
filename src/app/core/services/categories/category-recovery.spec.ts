import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { CATEGORY_STORAGE_KEYS } from '../../constants/category-storage-keys';
import { PendingCategoryOperation } from '../../models/pending-category-operation';
import { Session } from '../session/session';
import { CategoryRecovery } from './category-recovery';

describe('CategoryRecovery', () => {
  let recovery: CategoryRecovery;
  let authenticated: boolean;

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
    TestBed.configureTestingModule({
      providers: [{ provide: Session, useValue: { authenticated: () => authenticated } }],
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

  it('discards the intention when the retry fails again', () => {
    recovery.remember(operation);

    recovery.resumeIfPending(() => throwError(() => new Error('unauthorized')));

    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();
  });

  it('clears a stored intention that cannot be parsed', () => {
    sessionStorage.setItem(CATEGORY_STORAGE_KEYS.pendingOperation, '{broken');
    const replay = vi.fn(() => of(undefined));

    recovery.resumeIfPending(replay);

    expect(replay).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();
  });
});
