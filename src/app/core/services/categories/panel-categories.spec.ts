import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { Category } from '../../models/category';
import { PanelCategories } from './panel-categories';

describe('PanelCategories', () => {
  let panelCategories: PanelCategories;
  let httpTesting: HttpTestingController;

  const baseUrl = `${environment.apiBaseUrl}/panel/categories`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    panelCategories = TestBed.inject(PanelCategories);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('lists categories under the panel boundary with credentials', () => {
    let categories: Category[] | undefined;
    panelCategories.list().subscribe((result) => (categories = result));

    const request = httpTesting.expectOne(baseUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.url.startsWith(`${environment.apiBaseUrl}/panel/categories`)).toBe(true);
    request.flush([{ id: 'category-1', name: 'Mates' }]);

    expect(categories).toEqual([{ id: 'category-1', name: 'Mates' }]);
  });

  it('persists the category state under the persist path with credentials', () => {
    let saved: Category[] | undefined;
    const items = [
      {
        id: 'category-2',
        name: 'Termos',
        order: 1,
        backgroundColor: '#ffffff',
        borderColor: '#d9d3cd',
        backgroundColorEnabled: true,
        borderColorEnabled: true,
      },
      {
        id: 'category-1',
        name: 'Mates',
        order: 2,
        backgroundColor: '#f8f6f3',
        borderColor: '#123456',
        backgroundColorEnabled: true,
        borderColorEnabled: true,
      },
    ];

    panelCategories.persist(items).subscribe((result) => (saved = result));

    const request = httpTesting.expectOne(`${baseUrl}/persist`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual(items);
    request.flush(items);

    expect(saved).toEqual(items);
  });
});
