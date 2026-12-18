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

  persist(categories: readonly CategoryOrderItem[]): Observable<Category[]> {
    return this.http.put<Category[]>(`${this.categoriesUrl}/persist`, categories, {
      withCredentials: true,
    });
  }
}
