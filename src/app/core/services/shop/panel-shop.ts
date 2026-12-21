import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DEFAULT_SHOP_THEME, SHOP_COLOR_KEYS, ShopColorKey } from '../../constants/shop-theme';
import { Shop, ShopTheme } from '../../models/shop';

export interface ServerShop {
  name: string;
  description?: string | null;
  theme?: Partial<ShopTheme> | null;
  logoUrl?: string | null;
  slug?: string | null;
  publicId?: string | null;
  headerBackground?: string | null;
  headerBorder?: string | null;
  primary?: string | null;
  accent?: string | null;
  componentBorder?: string | null;
}

export interface ShopSaveInput {
  name: string;
  description: string | null;
  theme: ShopTheme;
  logoFile: File | null;
  removeLogo: boolean;
  slug: string;
  publicId: string | null;
}

@Injectable({ providedIn: 'root' })
export class PanelShop {
  private readonly http = inject(HttpClient);
  private readonly shopUrl = `${environment.apiBaseUrl}/panel/shop`;

  get(): Observable<Shop | null> {
    return this.http.get<ServerShop>(this.shopUrl, { withCredentials: true }).pipe(
      map((server) => this.toShop(server)),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          return of(null);
        }
        return throwError(() => error);
      }),
    );
  }

  save(input: ShopSaveInput): Observable<Shop> {
    const formData = new FormData();
    formData.append('name', input.name);
    formData.append('description', input.description ?? '');
    formData.append('slug', input.slug);
    if (input.publicId !== null) {
      formData.append('publicId', input.publicId);
    }
    for (const key of SHOP_COLOR_KEYS) {
      formData.append(key, input.theme[key]);
    }

    if (input.logoFile) {
      formData.append('logo', input.logoFile, input.logoFile.name);
    } else if (input.removeLogo) {
      formData.append('removeLogo', 'true');
    }

    return this.http
      .put<ServerShop>(this.shopUrl, formData, { withCredentials: true })
      .pipe(map((server) => this.toShop(server)));
  }

  private toShop(server: ServerShop): Shop {
    return {
      name: server.name,
      description: server.description ?? null,
      theme: this.toTheme(server),
      logoUrl: server.logoUrl ?? null,
      slug: server.slug ?? '',
      publicId: server.publicId ?? null,
    };
  }

  private toTheme(server: ServerShop): ShopTheme {
    return {
      headerBackground: this.colorValue(server, 'headerBackground'),
      headerBorder: this.colorValue(server, 'headerBorder'),
      primary: this.colorValue(server, 'primary'),
      accent: this.colorValue(server, 'accent'),
      componentBorder: this.colorValue(server, 'componentBorder'),
    };
  }

  private colorValue(server: ServerShop, key: ShopColorKey): string {
    return server.theme?.[key] ?? server[key] ?? DEFAULT_SHOP_THEME[key];
  }
}
