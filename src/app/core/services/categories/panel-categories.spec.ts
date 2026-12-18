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

  it('creates categories with a JSON name body and credentials', () => {
    let created: Category | undefined;
    panelCategories.create('Mates').subscribe((result) => (created = result));

    const request = httpTesting.expectOne(baseUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ name: 'Mates' });
    request.flush({ id: 'category-1', name: 'Mates' });

    expect(created).toEqual({ id: 'category-1', name: 'Mates' });
  });

  it('renames categories under the category path with a JSON name body', () => {
    let renamed: Category | undefined;
    panelCategories.rename('category-1', 'Termos').subscribe((result) => (renamed = result));

    const request = httpTesting.expectOne(`${baseUrl}/category-1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ name: 'Termos' });
    request.flush({ id: 'category-1', name: 'Termos' });

    expect(renamed).toEqual({ id: 'category-1', name: 'Termos' });
  });

  it('saves the category order under the order path with credentials', () => {
    let saved: Category[] | undefined;
    const items = [
      { id: 'category-2', name: 'Termos', order: 1, backgroundColor: '#ffffff', borderColor: '#d9d3cd', backgroundColorEnabled: true, borderColorEnabled: true },
      { id: 'category-1', name: 'Mates', order: 2, backgroundColor: '#f8f6f3', borderColor: '#123456', backgroundColorEnabled: true, borderColorEnabled: true },
    ];

    panelCategories.saveOrder(items).subscribe((result) => (saved = result));

    const request = httpTesting.expectOne(`${baseUrl}/order`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual(items);
    request.flush(items);

    expect(saved).toEqual(items);
  });

  it('removes categories under the category path with credentials', () => {
    let completed = false;
    panelCategories.remove('category-1').subscribe(() => (completed = true));

    const request = httpTesting.expectOne(`${baseUrl}/category-1`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.withCredentials).toBe(true);
    request.flush(null);

    expect(completed).toBe(true);
  });
});
