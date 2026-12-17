import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Category, CategoryOrderItem } from '../../models/category';

@Injectable({ providedIn: 'root' })
export class PanelCategories {
  private readonly http = inject(HttpClient);
  private readonly categoriesUrl = `${environment.apiBaseUrl}/panel/categories`;

  list(): Observable<Category[]> {
    return this.http.get<Category[]>(this.categoriesUrl, { withCredentials: true });
  }

  create(name: string): Observable<Category> {
    return this.http.post<Category>(
      this.categoriesUrl,
      { name },
      { withCredentials: true },
    );
  }

  rename(id: string, name: string): Observable<Category> {
    return this.http.put<Category>(
      `${this.categoriesUrl}/${id}`,
      { name },
      { withCredentials: true },
    );
  }

  saveOrder(categories: readonly CategoryOrderItem[]): Observable<Category[]> {
    return this.http.put<Category[]>(`${this.categoriesUrl}/order`, categories, {
      withCredentials: true,
    });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.categoriesUrl}/${id}`, {
      withCredentials: true,
    });
  }
}
