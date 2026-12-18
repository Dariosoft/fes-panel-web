import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WritableSignal, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { CATEGORY_STORAGE_KEYS } from '../../constants/category-storage-keys';
import { Category } from '../../models/category';
import { Session } from '../session/session';
import { CATEGORIES_LOAD_ERROR_MESSAGE, CategoriesStore } from './categories-store';

describe('CategoriesStore', () => {
  let store: CategoriesStore;
  let httpTesting!: HttpTestingController;
  let authenticated: WritableSignal<boolean>;
  let enterWithGoogle: ReturnType<typeof vi.fn>;

  const baseUrl = `${environment.apiBaseUrl}/panel/categories`;

  const loadCategories = (categories: Category[]): void => {
    store.load();
    httpTesting.expectOne(baseUrl).flush(categories);
  };

  beforeEach(() => {
    sessionStorage.clear();
    authenticated = signal(true);
    enterWithGoogle = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Session,
          useValue: { authenticated, enterWithGoogle },
        },
      ],
    });
    store = TestBed.inject(CategoriesStore);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    sessionStorage.clear();
  });

  it('loads categories with credentials and exposes them sorted A-Z ignoring case', () => {
    store.load();

    expect(store.loading()).toBe(true);
    expect(store.loadError()).toBeNull();

    const request = httpTesting.expectOne(baseUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush([
      { id: 'c1', name: 'Zapatos' },
      { id: 'c2', name: 'mates' },
      { id: 'c3', name: 'Camisa' },
    ]);

    expect(store.loading()).toBe(false);
    expect(store.sortedCategories().map((category) => category.name)).toEqual([
      'Camisa',
      'mates',
      'Zapatos',
    ]);
  });

  it('exposes categories ordered by their stored order', () => {
    loadCategories([
      { id: 'c1', name: 'Zapatos', order: 3 },
      { id: 'c2', name: 'mates', order: 1 },
      { id: 'c3', name: 'Camisa', order: 2 },
    ]);

    expect(store.orderedCategories().map((category) => category.name)).toEqual([
      'mates',
      'Camisa',
      'Zapatos',
    ]);
  });

  it('saves normalized category order, updates the list and blocks duplicate saves', () => {
    loadCategories([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    let saved: Category[] | undefined;

    store
      .saveOrder([
        { id: 'c2', name: '  Termos  ', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
        { id: 'c1', name: 'Mates', order: 2, backgroundColor: '#f8f6f3', borderColor: '#123456', backgroundColorEnabled: true, borderColorEnabled: true },
      ])
      .subscribe((result) => (saved = result));
    expect(store.saving()).toBe(true);

    store
      .saveOrder([
        { id: 'c1', name: 'Mates', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
      ])
      .subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/order`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual([
      {
        id: 'c2',
        name: 'Termos',
        order: 1,
        backgroundColor: '#ffffff',
        borderColor: '#d9d3cd',
        backgroundColorEnabled: true,
        borderColorEnabled: true,
      },
      {
        id: 'c1',
        name: 'Mates',
        order: 2,
        backgroundColor: '#f8f6f3',
        borderColor: '#123456',
        backgroundColorEnabled: true,
        borderColorEnabled: true,
      },
    ]);
    const response = [
      { id: 'c2', name: 'Termos', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
      { id: 'c1', name: 'Mates', order: 2, backgroundColor: '#f8f6f3', borderColor: '#123456', backgroundColorEnabled: true, borderColorEnabled: true },
    ];
    request.flush(response);

    expect(saved).toEqual(response);
    expect(store.saving()).toBe(false);
    expect(store.orderedCategories().map((category) => category.id)).toEqual(['c2', 'c1']);
  });

  it('sends null id for new categories when saving the visible state', () => {
    loadCategories([]);

    store
      .saveOrder([
        { id: null, name: '  Nueva  ', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
      ])
      .subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/order`);
    expect(request.request.body).toEqual([
      {
        id: null,
        name: 'Nueva',
        order: 1,
        backgroundColor: '#ffffff',
        borderColor: '#d9d3cd',
        backgroundColorEnabled: true,
        borderColorEnabled: true,
      },
    ]);
    request.flush([
      { id: 'c3', name: 'Nueva', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
    ]);
  });

  it('propagates order save errors keeping categories unchanged', () => {
    loadCategories([{ id: 'c1', name: 'Mates', order: 1 }]);
    let failed = false;

    store
      .saveOrder([
        { id: 'c1', name: 'Mates', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
      ])
      .subscribe({ error: () => (failed = true) });
    httpTesting.expectOne(`${baseUrl}/order`).flush('error', {
      status: 500,
      statusText: 'Error',
    });

    expect(failed).toBe(true);
    expect(store.saving()).toBe(false);
    expect(store.orderedCategories()).toEqual([{ id: 'c1', name: 'Mates', order: 1 }]);
  });

  it('keeps the list and exposes a Spanish error when loading fails', () => {
    loadCategories([{ id: 'c1', name: 'Mates' }]);

    store.load();
    httpTesting.expectOne(baseUrl).flush('error', { status: 503, statusText: 'Unavailable' });

    expect(store.loading()).toBe(false);
    expect(store.loadError()).toBe(CATEGORIES_LOAD_ERROR_MESSAGE);
    expect(store.sortedCategories()).toEqual([{ id: 'c1', name: 'Mates' }]);
  });

  it('retries loading after an error', () => {
    store.load();
    httpTesting.expectOne(baseUrl).flush('error', { status: 503, statusText: 'Unavailable' });

    store.retry();
    expect(store.loadError()).toBeNull();
    expect(store.loading()).toBe(true);
    httpTesting.expectOne(baseUrl).flush([{ id: 'c1', name: 'Mates' }]);

    expect(store.loading()).toBe(false);
    expect(store.sortedCategories()).toEqual([{ id: 'c1', name: 'Mates' }]);
  });

  it('creates a normalized category and blocks duplicate submissions while creating', () => {
    loadCategories([]);

    let created: Category | undefined;
    store.create('  Mates  ').subscribe((category) => (created = category));
    expect(store.creating()).toBe(true);

    store.create('Termos').subscribe();
    const request = httpTesting.expectOne(baseUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ name: 'Mates' });
    request.flush({ id: 'c1', name: 'Mates' });

    expect(created).toEqual({ id: 'c1', name: 'Mates' });
    expect(store.creating()).toBe(false);
    expect(store.sortedCategories()).toEqual([{ id: 'c1', name: 'Mates' }]);
  });

  it('does not duplicate an existing category when creating a repeated name ignoring case', () => {
    loadCategories([{ id: 'c1', name: 'Mates' }]);

    store.create('MATES').subscribe();
    const request = httpTesting.expectOne(baseUrl);
    request.flush({ id: 'c2', name: 'Mates' });

    expect(store.sortedCategories()).toEqual([{ id: 'c2', name: 'Mates' }]);
  });

  it('propagates creation errors without discarding the current state', () => {
    loadCategories([{ id: 'c1', name: 'Mates' }]);
    let failed = false;

    store.create('Termos').subscribe({ error: () => (failed = true) });
    httpTesting.expectOne(baseUrl).flush('error', { status: 500, statusText: 'Error' });

    expect(failed).toBe(true);
    expect(store.creating()).toBe(false);
    expect(store.sortedCategories()).toEqual([{ id: 'c1', name: 'Mates' }]);
  });

  it('renames a category, reorders the list and blocks duplicate updates while updating', () => {
    loadCategories([
      { id: 'c1', name: 'Mates' },
      { id: 'c2', name: 'Termos' },
    ]);

    let renamed: Category | undefined;
    store.rename('c1', '  Zapatos  ').subscribe((category) => (renamed = category));
    expect(store.updatingId()).toBe('c1');

    store.rename('c2', 'Otro').subscribe();
    const request = httpTesting.expectOne(`${baseUrl}/c1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ name: 'Zapatos' });
    request.flush({ id: 'c1', name: 'Zapatos' });

    expect(renamed).toEqual({ id: 'c1', name: 'Zapatos' });
    expect(store.updatingId()).toBeNull();
    expect(store.sortedCategories().map((category) => category.name)).toEqual([
      'Termos',
      'Zapatos',
    ]);
  });

  it('propagates renaming errors and keeps the category unchanged', () => {
    loadCategories([{ id: 'c1', name: 'Mates' }]);
    let failed = false;

    store.rename('c1', 'Termos').subscribe({ error: () => (failed = true) });
    httpTesting.expectOne(`${baseUrl}/c1`).flush('error', {
      status: 500,
      statusText: 'Error',
    });

    expect(failed).toBe(true);
    expect(store.updatingId()).toBeNull();
    expect(store.sortedCategories()).toEqual([{ id: 'c1', name: 'Mates' }]);
  });

  it('removes a category and blocks duplicate deletions while removing', () => {
    loadCategories([
      { id: 'c1', name: 'Mates' },
      { id: 'c2', name: 'Termos' },
    ]);

    store.remove('c1').subscribe();
    expect(store.deletingId()).toBe('c1');

    store.remove('c2').subscribe();
    const request = httpTesting.expectOne(`${baseUrl}/c1`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.withCredentials).toBe(true);
    request.flush(null);

    expect(store.deletingId()).toBeNull();
    expect(store.sortedCategories()).toEqual([{ id: 'c2', name: 'Termos' }]);
  });

  it('propagates removal errors and keeps the category in the list', () => {
    loadCategories([{ id: 'c1', name: 'Mates' }]);
    let failed = false;

    store.remove('c1').subscribe({ error: () => (failed = true) });
    httpTesting.expectOne(`${baseUrl}/c1`).flush('error', {
      status: 500,
      statusText: 'Error',
    });

    expect(failed).toBe(true);
    expect(store.deletingId()).toBeNull();
    expect(store.sortedCategories()).toEqual([{ id: 'c1', name: 'Mates' }]);
  });

  it('upserts categories from a saved product without duplicating by id or name', () => {
    loadCategories([{ id: 'c1', name: 'Mates' }]);

    store.upsert({ id: 'c2', name: 'mates' });

    expect(store.sortedCategories()).toEqual([{ id: 'c2', name: 'mates' }]);

    store.upsert({ id: 'c3', name: 'Termos' });

    expect(store.sortedCategories().map((category) => category.id)).toEqual(['c2', 'c3']);
  });

  it('remembers a 401, starts login and retries once when the session returns', () => {
    loadCategories([]);

    let failed = false;
    store.create('Mates').subscribe({ error: () => (failed = true) });
    httpTesting.expectOne(baseUrl).flush('unauthorized', {
      status: 401,
      statusText: 'Unauthorized',
    });

    expect(failed).toBe(true);
    expect(enterWithGoogle).toHaveBeenCalled();
    expect(store.creating()).toBe(false);
    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toContain('Mates');

    authenticated.set(false);
    TestBed.flushEffects();
    authenticated.set(true);
    TestBed.flushEffects();

    const retry = httpTesting.expectOne(baseUrl);
    expect(retry.request.method).toBe('POST');
    expect(retry.request.body).toEqual({ name: 'Mates' });
    retry.flush({ id: 'c1', name: 'Mates' });

    httpTesting.expectOne(baseUrl).flush([{ id: 'c1', name: 'Mates' }]);

    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();
    expect(store.sortedCategories()).toEqual([{ id: 'c1', name: 'Mates' }]);
  });

  it('clears the pending operation when the retry after 401 fails again', () => {
    loadCategories([]);

    store.rename('c1', 'Termos').subscribe({ error: () => undefined });
    httpTesting.expectOne(`${baseUrl}/c1`).flush('unauthorized', {
      status: 401,
      statusText: 'Unauthorized',
    });
    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toContain('Termos');

    authenticated.set(false);
    TestBed.flushEffects();
    authenticated.set(true);
    TestBed.flushEffects();

    const retry = httpTesting.expectOne(`${baseUrl}/c1`);
    expect(retry.request.method).toBe('PUT');
    retry.flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();

    authenticated.set(false);
    TestBed.flushEffects();
    authenticated.set(true);
    TestBed.flushEffects();
    httpTesting.expectNone(baseUrl);
  });
});
