import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ShopSpec, ShopSpecUpdate } from '../../models/shop-spec';

interface ServerShopSpec {
  id?: string | null;
  shopId?: string | null;
  whatsappPhone?: string | null;
  contactEmail?: string | null;
  contactMethod?: string | null;
}

@Injectable({ providedIn: 'root' })
export class PanelShopSpecs {
  private readonly http = inject(HttpClient);
  private readonly specsUrl = `${environment.apiBaseUrl}/panel/shop/specs`;

  get(): Observable<ShopSpec> {
    return this.http
      .get<ServerShopSpec>(this.specsUrl, { withCredentials: true })
      .pipe(map((server) => this.toShopSpec(server)));
  }

  save(input: ShopSpecUpdate): Observable<ShopSpec> {
    const body: ShopSpecUpdate = {
      whatsappPhone: input.whatsappPhone,
      contactEmail: input.contactEmail,
      contactMethod: input.contactMethod,
    };
    return this.http
      .put<ServerShopSpec | null>(this.specsUrl, body, { withCredentials: true })
      .pipe(map((server) => this.toShopSpec(server, input)));
  }

  private toShopSpec(server: ServerShopSpec | null, fallback?: ShopSpecUpdate): ShopSpec {
    return {
      id: server?.id ?? '',
      shopId: server?.shopId ?? '',
      whatsappPhone: this.resolveField(server?.whatsappPhone, fallback?.whatsappPhone),
      contactEmail: this.resolveField(server?.contactEmail, fallback?.contactEmail),
      contactMethod: this.resolveField(server?.contactMethod, fallback?.contactMethod),
    };
  }

  private resolveField(
    serverValue: string | null | undefined,
    fallbackValue: string | null | undefined,
  ): string | null {
    if (serverValue !== undefined) {
      return serverValue;
    }
    return fallbackValue ?? null;
  }
}
