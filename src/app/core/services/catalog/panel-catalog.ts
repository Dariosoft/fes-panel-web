import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CATALOG_SEARCH_PARAMS } from '../../constants/catalog-pagination';
import { PRODUCT_ORIGIN } from '../../constants/product-origin';
import { CatalogPage, CatalogListQuery } from '../../models/catalog-page';
import { CatalogProduct, EditableProduct, ServerProduct } from '../../models/catalog-product';

@Injectable({ providedIn: 'root' })
export class PanelCatalog {
  private readonly http = inject(HttpClient);
  private readonly catalogBaseUrl = `${environment.apiBaseUrl}/panel/catalog`;

  list(query: CatalogListQuery = {}): Observable<CatalogPage<CatalogProduct>> {
    let params = new HttpParams();
    const name = query.name?.trim();
    if (name) {
      params = params.set(CATALOG_SEARCH_PARAMS.name, name);
    }
    if (query.page !== undefined) {
      params = params.set(CATALOG_SEARCH_PARAMS.page, String(query.page));
    }
    if (query.size !== undefined) {
      params = params.set(CATALOG_SEARCH_PARAMS.size, String(query.size));
    }
    return this.http
      .get<CatalogPage<ServerProduct>>(`${this.catalogBaseUrl}/products`, {
        withCredentials: true,
        params,
      })
      .pipe(
        map((page) => ({
          items: page.items.map((product) => this.toCatalogProduct(product)),
          page: page.page,
          size: page.size,
          totalItems: page.totalItems,
          totalPages: page.totalPages,
        })),
      );
  }

  create(product: EditableProduct): Observable<CatalogProduct> {
    return this.http
      .post<ServerProduct>(`${this.catalogBaseUrl}/products`, this.toFormData(product), {
        withCredentials: true,
      })
      .pipe(map((created) => this.toCatalogProduct(created)));
  }

  update(product: EditableProduct): Observable<CatalogProduct> {
    return this.http
      .put<ServerProduct>(
        `${this.catalogBaseUrl}/products/${product.id}`,
        this.toFormData(product),
        { withCredentials: true },
      )
      .pipe(map((updated) => this.toCatalogProduct(updated)));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.catalogBaseUrl}/products/${id}`, {
      withCredentials: true,
    });
  }

  publish(id: string): Observable<CatalogProduct> {
    return this.http
      .post<ServerProduct>(`${this.catalogBaseUrl}/products/${id}/publish`, null, {
        withCredentials: true,
      })
      .pipe(map((published) => this.toCatalogProduct(published)));
  }

  unpublish(id: string): Observable<CatalogProduct> {
    return this.http
      .post<ServerProduct>(`${this.catalogBaseUrl}/products/${id}/unpublish`, null, {
        withCredentials: true,
      })
      .pipe(map((unpublished) => this.toCatalogProduct(unpublished)));
  }

  publishCatalog(): Observable<void> {
    return this.http.post<void>(`${this.catalogBaseUrl}/publish`, {}, { withCredentials: true });
  }

  private toCatalogProduct(product: ServerProduct): CatalogProduct {
    return {
      id: product.id,
      name: product.name,
      price: product.price,
      currency: product.currency,
      stock: product.stock ?? undefined,
      description: product.description ?? null,
      category: product.category ?? null,
      stage: product.stage,
      owned: product.ownerAccountId != null,
      origin: PRODUCT_ORIGIN.server,
      images: (product.images ?? []).map((image) => ({ id: image.id, url: image.url })),
      createdAt: product.createdAt,
    };
  }

  private toFormData(product: EditableProduct): FormData {
    const formData = new FormData();
    formData.append('name', product.name);
    formData.append('price', String(product.price));
    formData.append('currency', product.currency);
    formData.append('description', product.description ?? '');
    if (product.stock !== undefined) {
      formData.append('stock', String(product.stock));
    }
    const categoryId = product.categoryId?.trim();
    if (categoryId) {
      formData.append('categoryId', categoryId);
    }
    const categoryName = product.categoryName?.trim();
    if (categoryName) {
      formData.append('categoryName', categoryName);
    }
    for (const image of product.images) {
      if (image.file) {
        formData.append('images', image.file, image.name ?? image.file.name);
      }
    }
    for (const imageId of product.removeImageIds ?? []) {
      formData.append('removeImageIds', imageId);
    }
    return formData;
  }
}
