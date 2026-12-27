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
  let openAuthentication: ReturnType<typeof vi.fn>;

  const baseUrl = `${environment.apiBaseUrl}/panel/categories`;

  const loadCategories = (categories: Category[]): void => {
    store.load();
    httpTesting.expectOne(baseUrl).flush(categories);
  };

  const persistedItem = {
    id: 'c1',
    name: 'Mates',
    order: 1,
    backgroundColor: '#ffffff',
    borderColor: '#d9d3cd',
    backgroundColorEnabled: true,
    borderColorEnabled: true,
  };

  beforeEach(() => {
    sessionStorage.clear();
    authenticated = signal(true);
    openAuthentication = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: Session,
          useValue: { authenticated, openAuthentication },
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

  it('persists normalized categories, updates the list and blocks duplicate savings', () => {
    loadCategories([
      { id: 'c1', name: 'Mates', order: 1 },
      { id: 'c2', name: 'Termos', order: 2 },
    ]);
    let saved: Category[] | undefined;

    store
      .persist([
        {
          id: 'c2',
          name: '  Termos  ',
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
      ])
      .subscribe((result) => (saved = result));
    expect(store.saving()).toBe(true);

    store.persist([persistedItem]).subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/persist`);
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
    ];
    request.flush(response);

    expect(saved).toEqual(response);
    expect(store.saving()).toBe(false);
    expect(store.orderedCategories().map((category) => category.id)).toEqual(['c2', 'c1']);
  });

  it('sends null id for new categories when persisting the visible state', () => {
    loadCategories([]);

    store
      .persist([
        {
          id: null,
          name: '  Nueva  ',
          order: 1,
          backgroundColor: '#ffffff',
          borderColor: '#d9d3cd',
          backgroundColorEnabled: true,
          borderColorEnabled: true,
        },
      ])
      .subscribe();

    const request = httpTesting.expectOne(`${baseUrl}/persist`);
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
      {
        id: 'c3',
        name: 'Nueva',
        order: 1,
        backgroundColor: '#ffffff',
        borderColor: '#d9d3cd',
        backgroundColorEnabled: true,
        borderColorEnabled: true,
      },
    ]);
  });

  it('propagates persist errors keeping categories unchanged', () => {
    loadCategories([persistedItem]);
    let failed = false;

    store.persist([persistedItem]).subscribe({ error: () => (failed = true) });
    httpTesting.expectOne(`${baseUrl}/persist`).flush('error', {
      status: 500,
      statusText: 'Error',
    });

    expect(failed).toBe(true);
    expect(store.saving()).toBe(false);
    expect(store.orderedCategories()).toEqual([persistedItem]);
  });

  it('keeps the list and exposes a Spanish error when loading fails', () => {
    loadCategories([{ id: 'c1', name: 'Mates' }]);

    store.load();
    httpTesting.expectOne(baseUrl).flush('error', { status: 503, statusText: 'Unavailable' });

    expect(store.loading()).toBe(false);
    expect(store.loadError()).toBe(CATEGORIES_LOAD_ERROR_MESSAGE);
    expect(store.sortedCategories()).toEqual([{ id: 'c1', name: 'Mates' }]);
  });

  it('exposes the backend message when loading fails', () => {
    store.load();
    httpTesting.expectOne(baseUrl).flush(
      {
        error: 'no_autenticado',
        message: 'Debes iniciar sesión para gestionar las categorías.',
      },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(store.loadError()).toBe('Debes iniciar sesión para gestionar las categorías.');
    expect(store.loading()).toBe(false);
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

  it('upserts categories from a saved product without duplicating by id or name', () => {
    loadCategories([{ id: 'c1', name: 'Mates' }]);

    store.upsert({ id: 'c2', name: 'mates' });

    expect(store.sortedCategories()).toEqual([{ id: 'c2', name: 'mates' }]);

    store.upsert({ id: 'c3', name: 'Termos' });

    expect(store.sortedCategories().map((category) => category.id)).toEqual(['c2', 'c3']);
  });

  it('remembers a 401, opens authentication and retries persist once when the session returns', () => {
    loadCategories([]);

    let failed = false;
    store.persist([persistedItem]).subscribe({ error: () => (failed = true) });
    httpTesting.expectOne(`${baseUrl}/persist`).flush('unauthorized', {
      status: 401,
      statusText: 'Unauthorized',
    });

    expect(failed).toBe(true);
    expect(openAuthentication).toHaveBeenCalled();
    expect(store.saving()).toBe(false);
    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toContain('Mates');

    authenticated.set(false);
    TestBed.flushEffects();
    authenticated.set(true);
    TestBed.flushEffects();

    const retry = httpTesting.expectOne(`${baseUrl}/persist`);
    expect(retry.request.method).toBe('PUT');
    expect(retry.request.body).toEqual([persistedItem]);
    retry.flush([persistedItem]);

    httpTesting.expectOne(baseUrl).flush([persistedItem]);

    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();
    expect(store.sortedCategories()).toEqual([persistedItem]);
  });

  it('clears the pending operation when the retry after 401 fails again', () => {
    loadCategories([]);

    store.persist([persistedItem]).subscribe({ error: () => undefined });
    httpTesting.expectOne(`${baseUrl}/persist`).flush('unauthorized', {
      status: 401,
      statusText: 'Unauthorized',
    });
    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toContain('Mates');

    authenticated.set(false);
    TestBed.flushEffects();
    authenticated.set(true);
    TestBed.flushEffects();

    const retry = httpTesting.expectOne(`${baseUrl}/persist`);
    expect(retry.request.method).toBe('PUT');
    retry.flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();

    authenticated.set(false);
    TestBed.flushEffects();
    authenticated.set(true);
    TestBed.flushEffects();
    httpTesting.expectNone(baseUrl);
  });

  it('replays a pending operation without categories as an error', () => {
    sessionStorage.setItem(
      CATEGORY_STORAGE_KEYS.pendingOperation,
      JSON.stringify({ kind: 'persist' }),
    );

    authenticated.set(false);
    TestBed.flushEffects();
    authenticated.set(true);
    TestBed.flushEffects();

    expect(sessionStorage.getItem(CATEGORY_STORAGE_KEYS.pendingOperation)).toBeNull();
  });
});
