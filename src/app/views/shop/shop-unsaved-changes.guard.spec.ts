import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { DEFAULT_SHOP_THEME } from '../../core/constants/shop-theme';
import { Shop } from '../../core/models/shop';
import { Session } from '../../core/services/session/session';
import { ShopStore } from '../../core/services/shop/shop-store';
import { ToastService } from '../../core/services/toast/toast.service';
import { ShopView } from './shop';
import { shopUnsavedChangesGuard } from './shop-unsaved-changes.guard';

describe('shopUnsavedChangesGuard', () => {
  const slugShop: Shop = {
    name: 'Mi tienda',
    description: null,
    theme: DEFAULT_SHOP_THEME,
    logoUrl: null,
    slug: 'mi-tienda',
    publicId: 'ab12',
  };

  const runGuard = (component: Pick<ShopView, 'confirmDiscard'>): unknown =>
    shopUnsavedChangesGuard(
      component as ShopView,
      {} as ActivatedRouteSnapshot,
      {} as RouterStateSnapshot,
      {} as RouterStateSnapshot,
    );

  const configureViewWithShop = async (): Promise<ShopView> => {
    const shopSignal = signal<Shop | null>(slugShop);
    const store = {
      shop: shopSignal.asReadonly(),
      loading: signal(false).asReadonly(),
      loadError: signal<string | null>(null).asReadonly(),
      notFound: signal(false).asReadonly(),
      saving: signal(false).asReadonly(),
      saveError: signal<string | null>(null).asReadonly(),
      saved: signal(false).asReadonly(),
      load: vi.fn(),
      retry: vi.fn(),
      save: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Session,
          useValue: { authenticated: () => true, openAuthentication: vi.fn() },
        },
        { provide: ShopStore, useValue: store },
        {
          provide: ToastService,
          useValue: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
        },
      ],
    });
    const fixture = TestBed.createComponent(ShopView);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  it('allows leaving when there are no changes', () => {
    const component = { confirmDiscard: () => true };

    expect(runGuard(component)).toBe(true);
  });

  it('allows leaving when the user confirms discarding changes', async () => {
    const component = { confirmDiscard: () => Promise.resolve(true) };

    await expect(runGuard(component)).resolves.toBe(true);
  });

  it('blocks leaving when the user cancels discarding changes', async () => {
    const component = { confirmDiscard: () => Promise.resolve(false) };

    await expect(runGuard(component)).resolves.toBe(false);
  });

  it('asks for confirmation when only the slug changed and allows leaving on confirm', async () => {
    const component = await configureViewWithShop();
    component.form.controls.slug.setValue('nuevo-slug');

    const decision = runGuard(component);
    expect(decision).toBeInstanceOf(Promise);
    expect(component.discardPromptOpen()).toBe(true);

    component.onDiscardConfirmed();
    await expect(decision).resolves.toBe(true);
    expect(component.form.controls.slug.value).toBe('mi-tienda');
  });

  it('blocks leaving when the slug change discard is cancelled', async () => {
    const component = await configureViewWithShop();
    component.form.controls.slug.setValue('nuevo-slug');

    const decision = runGuard(component) as Promise<boolean>;
    expect(component.discardPromptOpen()).toBe(true);

    component.onDiscardCancelled();
    await expect(decision).resolves.toBe(false);
    expect(component.form.controls.slug.value).toBe('nuevo-slug');
  });
});
