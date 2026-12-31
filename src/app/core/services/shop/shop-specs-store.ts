import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { EMPTY, Observable, catchError, finalize, tap, throwError } from 'rxjs';
import { ShopSpec, ShopSpecUpdate } from '../../models/shop-spec';
import { resolveBackendErrorMessage } from '../../utils/backend-error-message';
import { Session } from '../session/session';
import { PanelShopSpecs } from './panel-shop-specs';

export const SHOP_SPECS_LOAD_ERROR_MESSAGE =
  'No pudimos cargar la configuración de tu tienda. Intentá de nuevo.';
export const SHOP_SPECS_SAVE_ERROR_MESSAGE =
  'No pudimos guardar la configuración de tu tienda. Intentá de nuevo.';

@Injectable({ providedIn: 'root' })
export class ShopSpecsStore {
  private readonly panelShopSpecs = inject(PanelShopSpecs);
  private readonly session = inject(Session);

  private readonly specSignal = signal<ShopSpec | null>(null);
  private readonly loadingSignal = signal(false);
  private readonly loadErrorSignal = signal<string | null>(null);
  private readonly savingSignal = signal(false);
  private readonly saveErrorSignal = signal<string | null>(null);
  private readonly savedSignal = signal(false);

  readonly spec = this.specSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly loadError = this.loadErrorSignal.asReadonly();
  readonly saving = this.savingSignal.asReadonly();
  readonly saveError = this.saveErrorSignal.asReadonly();
  readonly saved = this.savedSignal.asReadonly();

  load(): void {
    this.loadingSignal.set(true);
    this.loadErrorSignal.set(null);
    this.savedSignal.set(false);

    this.panelShopSpecs.get().subscribe({
      next: (spec) => {
        this.specSignal.set(spec);
        this.loadingSignal.set(false);
      },
      error: (error: unknown) => {
        this.loadingSignal.set(false);
        this.loadErrorSignal.set(
          resolveBackendErrorMessage(error, SHOP_SPECS_LOAD_ERROR_MESSAGE),
        );
        this.openAuthenticationIfUnauthorized(error);
      },
    });
  }

  retry(): void {
    this.load();
  }

  save(input: ShopSpecUpdate): Observable<ShopSpec> {
    if (this.savingSignal()) {
      return EMPTY;
    }

    this.savingSignal.set(true);
    this.saveErrorSignal.set(null);
    this.savedSignal.set(false);

    return this.panelShopSpecs.save(input).pipe(
      tap((saved) => {
        this.specSignal.set(this.mergeSavedSpec(saved));
        this.savedSignal.set(true);
      }),
      catchError((error: unknown) => {
        this.saveErrorSignal.set(
          resolveBackendErrorMessage(error, SHOP_SPECS_SAVE_ERROR_MESSAGE),
        );
        this.openAuthenticationIfUnauthorized(error);
        return throwError(() => error);
      }),
      finalize(() => this.savingSignal.set(false)),
    );
  }

  private mergeSavedSpec(saved: ShopSpec): ShopSpec {
    const previous = this.specSignal();
    return {
      id: saved.id || previous?.id || '',
      shopId: saved.shopId || previous?.shopId || '',
      whatsappPhone: saved.whatsappPhone,
      contactEmail: saved.contactEmail,
      contactMethod: saved.contactMethod,
    };
  }

  private openAuthenticationIfUnauthorized(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.session.openAuthentication();
    }
  }
}
