import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Copy, LucideAngularModule, Trash2 } from 'lucide-angular';
import { QuillEditorComponent, type QuillModules } from 'ngx-quill';
import { map, startWith } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ConfirmDialog } from '../../core/components/confirm-dialog/confirm-dialog';
import { HelpHint } from '../../core/components/help-hint/help-hint';
import {
  SHOP_LOGO_ACCEPTED_TYPES,
  SHOP_LOGO_MAX_BYTES,
} from '../../core/constants/shop-limits';
import {
  DEFAULT_SHOP_THEME,
  SHOP_COLOR_KEYS,
  ShopColorKey,
} from '../../core/constants/shop-theme';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import { Shop, ShopTheme } from '../../core/models/shop';
import { Session } from '../../core/services/session/session';
import { SHOP_SAVE_ERROR_MESSAGE, ShopStore } from '../../core/services/shop/shop-store';
import { ToastService } from '../../core/services/toast/toast.service';
import { resolveBackendErrorMessage } from '../../core/utils/backend-error-message';
import { shopPublicPath, slugifyShopName } from '../../core/utils/shop-slug';
import { ShopPreview } from './components/shop-preview/shop-preview';
import { ShopThemePresets } from './components/theme-presets/theme-presets';
import { hexColorValidator, shopNameValidator } from './shop-form.validators';

interface ShopFormValue {
  name: string | null;
  description: string | null;
  slug: string | null;
  theme: ShopTheme;
}

const LOGO_TYPE_ERROR = 'El logo debe ser un archivo PNG, JPG o WebP.';
const LOGO_SIZE_ERROR = 'El logo no puede superar los 10 MB.';
const HEX_COLOR_ERROR =
  'Usá un color hexadecimal de seis dígitos, por ejemplo #5b544e.';

const EMPTY_SHOP: Shop = {
  name: '',
  description: null,
  theme: DEFAULT_SHOP_THEME,
  logoUrl: null,
  slug: '',
  publicId: null,
};

function normalizeTheme(theme: ShopTheme): ShopTheme {
  return {
    headerBackground: theme.headerBackground.trim().toLowerCase(),
    background: theme.background.trim().toLowerCase(),
    primary: theme.primary.trim().toLowerCase(),
    highlight: theme.highlight.trim().toLowerCase(),
    card: theme.card.trim().toLowerCase(),
  };
}

function sameTheme(left: ShopTheme, right: ShopTheme): boolean {
  return SHOP_COLOR_KEYS.every((key) => left[key] === right[key]);
}

function normalizeDescription(value: string | null | undefined): string | null {
  const html = (value ?? '').trim();

  if (html === '') {
    return null;
  }

  const text = html.replace(/<[^<>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim();

  return text.length > 0 ? html : null;
}

function normalizeShop(value: Partial<ShopFormValue> | null): Shop {
  const name = (value?.name ?? '').trim();

  return {
    name,
    description: normalizeDescription(value?.description),
    theme: normalizeTheme(value?.theme ?? DEFAULT_SHOP_THEME),
    logoUrl: null,
    slug: (value?.slug ?? '').trim(),
    publicId: null,
  };
}

function sameShop(left: Shop | null, right: Shop | null): boolean {
  const leftShop = left ?? EMPTY_SHOP;
  const rightShop = right ?? EMPTY_SHOP;

  return (
    leftShop.name === rightShop.name &&
    leftShop.description === rightShop.description &&
    leftShop.slug === rightShop.slug &&
    sameTheme(leftShop.theme, rightShop.theme)
  );
}

@Component({
  selector: 'app-shop-view',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageLayout,
    ConfirmDialog,
    HelpHint,
    ShopPreview,
    ShopThemePresets,
    LucideAngularModule,
    QuillEditorComponent,
  ],
  templateUrl: './shop.html',
  styleUrl: './shop.css',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class ShopView implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  readonly session = inject(Session);
  readonly store = inject(ShopStore);
  private readonly toast = inject(ToastService);

  readonly authenticated = this.session.authenticated;
  readonly discardPromptOpen = signal(false);
  readonly slugEdited = signal(false);
  readonly publicId = signal<string | null>(null);
  private readonly savedSnapshot = signal<Shop | null>(null);

  readonly form = this.formBuilder.group({
    name: ['', shopNameValidator],
    description: [''],
    slug: [''],
    theme: this.formBuilder.nonNullable.group({
      headerBackground: [DEFAULT_SHOP_THEME.headerBackground, hexColorValidator],
      background: [DEFAULT_SHOP_THEME.background, hexColorValidator],
      primary: [DEFAULT_SHOP_THEME.primary, hexColorValidator],
      highlight: [DEFAULT_SHOP_THEME.highlight, hexColorValidator],
      card: [DEFAULT_SHOP_THEME.card, hexColorValidator],
    }),
  });

  readonly colorFields: readonly { key: ShopColorKey; label: string }[] = [
    { key: 'headerBackground', label: 'Fondo del encabezado' },
    { key: 'background', label: 'Fondo de la tienda' },
    { key: 'primary', label: 'Color primario' },
    { key: 'highlight', label: 'Color destacado' },
    { key: 'card', label: 'Color tarjetas' },
  ];
  readonly colorHelpTexts: Record<ShopColorKey, string> = {
    headerBackground:
      'Cambia el fondo de la barra superior donde están el logo, la búsqueda y el carrito.',
    background:
      'Cambia el fondo general de la tienda y define el tono de las ventanas emergentes.',
    primary:
      'Define botones y acciones principales, reintentos, página actual y bordes de tarjetas e inputs.',
    highlight:
      'Define los componentes del encabezado y el borde resaltado al pasar sobre tarjetas y botones.',
    card: 'Define el fondo de tarjetas, inputs y secciones, con texto legible automáticamente.',
  };
  readonly hexColorError = HEX_COLOR_ERROR;
  readonly logoAccept = SHOP_LOGO_ACCEPTED_TYPES.join(',');
  readonly copyIcon = Copy;
  readonly trashIcon = Trash2;
  readonly slugHelpLabel = 'Más información sobre el slug';
  readonly slugHelpText =
    'El slug es el nombre corto que aparece en la URL de tu tienda. Sirve para que tus clientes reconozcan y compartan el link más fácilmente.';
  readonly publicIdHelpLabel = 'Más información sobre el id público';
  readonly publicIdHelpText = 'Se genera automáticamente y no se puede editar.';
  readonly descriptionPlaceholder = 'Contá de qué se trata tu tienda…';
  readonly descriptionModules: QuillModules = {
    toolbar: [
      [{ size: ['small', false, 'large', 'huge'] }],
      [{ align: [] }],
      ['bold', 'italic', 'underline'],
      [{ color: [] }, { background: [] }],
      [{ list: 'ordered' }, { list: 'bullet' }],
      ['link'],
      ['clean'],
    ],
  };

  readonly existingLogoUrl = signal<string | null>(null);
  readonly pendingLogoFile = signal<File | null>(null);
  readonly logoPreviewUrl = signal<string | null>(null);
  readonly removeLogoRequested = signal(false);
  readonly logoError = signal<string | null>(null);

  private readonly formValue = toSignal(
    this.form.valueChanges.pipe(
      startWith(this.form.getRawValue()),
      map(() => this.form.getRawValue()),
    ),
    { initialValue: this.form.getRawValue() },
  );

  readonly hasUnsavedChanges = computed(() => {
    const current = normalizeShop(this.formValue());
    const snapshot = this.savedSnapshot();
    const baseline = snapshot ?? EMPTY_SHOP;
    const basicsDirty = !sameShop({ ...current, logoUrl: baseline.logoUrl }, baseline);
    const pendingLogo = this.pendingLogoFile() !== null;
    const removingLogo =
      this.removeLogoRequested() && (snapshot?.logoUrl ?? null) !== null;

    return basicsDirty || pendingLogo || removingLogo;
  });

  readonly previewLogoUrl = computed(() => {
    const pending = this.logoPreviewUrl();
    if (pending) {
      return pending;
    }
    if (this.removeLogoRequested()) {
      return null;
    }
    return this.existingLogoUrl();
  });

  readonly hasLogoOption = computed(
    () =>
      !this.removeLogoRequested() &&
      (this.existingLogoUrl() !== null || this.pendingLogoFile() !== null),
  );

  readonly slugPreview = computed(() => (this.formValue().slug ?? '').trim());
  readonly publicUrlPreview = computed(() => {
    const path = shopPublicPath(this.slugPreview(), this.publicId());
    return path === null ? null : `${environment.storefrontBaseUrl}${path}`;
  });
  readonly publicIdPending = computed(
    () => this.slugPreview() !== '' && this.publicId() === null,
  );

  readonly previewName = computed(() => (this.formValue().name ?? '').trim());
  readonly previewDescription = computed(() =>
    normalizeDescription(this.formValue().description),
  );
  readonly previewTheme = computed<ShopTheme>(() =>
    normalizeTheme(this.formValue().theme ?? DEFAULT_SHOP_THEME),
  );

  readonly showForm = computed(
    () =>
      this.authenticated() &&
      !this.store.loading() &&
      !this.store.loadError() &&
      (this.store.notFound() || this.store.shop() !== null),
  );

  private pendingDiscard: Promise<boolean> | null = null;
  private resolveDiscard: ((confirmed: boolean) => void) | null = null;

  constructor() {
    this.form.controls.name.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((name) => {
        if (!this.slugEdited()) {
          this.form.controls.slug.setValue(slugifyShopName(name ?? ''));
        }
      });

    effect(() => {
      const shop = this.store.shop();
      const notFound = this.store.notFound();

      if (shop) {
        this.applyShop(shop);
        return;
      }
      if (notFound) {
        this.applyShop(null);
      }
    });

    effect(() => {
      const loadError = this.store.loadError();
      if (loadError) {
        this.toast.error(loadError);
      }
    });
  }

  ngOnInit(): void {
    if (this.session.authenticated()) {
      this.store.load();
    }
  }

  retry(): void {
    this.store.retry();
  }

  restoreColors(): void {
    this.form.controls.theme.patchValue({ ...DEFAULT_SHOP_THEME });
  }

  markSlugEdited(): void {
    this.slugEdited.set(true);
  }

  async copyPublicUrl(): Promise<void> {
    const url = this.publicUrlPreview();
    if (url === null) {
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      this.toast.success('Copiaste la URL de la tienda.');
    } catch {
      this.toast.error('No pudimos copiar la URL. Copiala manualmente.');
    }
  }

  onColorPicked(key: ShopColorKey, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.setThemeColor(key, value);
  }

  applyThemePreset(theme: ShopTheme): void {
    this.form.controls.theme.patchValue(theme);
    this.form.controls.theme.markAsDirty();
  }

  private setThemeColor(key: ShopColorKey, value: string): void {
    const control = this.form.controls.theme.controls[key];
    control.setValue(value);
    control.markAsDirty();
    control.markAsTouched();
  }

  async onLogoSelected(event: Event): Promise<void> {
    const inputElement = event.target as HTMLInputElement;
    const file = inputElement.files?.[0] ?? null;
    inputElement.value = '';
    this.logoError.set(null);

    if (!file) {
      return;
    }
    if (!SHOP_LOGO_ACCEPTED_TYPES.includes(file.type)) {
      this.logoError.set(LOGO_TYPE_ERROR);
      return;
    }
    if (file.size > SHOP_LOGO_MAX_BYTES) {
      this.logoError.set(LOGO_SIZE_ERROR);
      return;
    }

    const dataUrl = await this.readAsDataUrl(file);
    this.pendingLogoFile.set(file);
    this.logoPreviewUrl.set(dataUrl);
    this.removeLogoRequested.set(false);
  }

  removeLogo(): void {
    this.pendingLogoFile.set(null);
    this.logoPreviewUrl.set(null);
    this.removeLogoRequested.set(true);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const normalized = normalizeShop(this.form.getRawValue());
    this.store
      .save({
        name: normalized.name,
        description: normalized.description,
        theme: normalized.theme,
        logoFile: this.pendingLogoFile(),
        removeLogo: this.removeLogoRequested() && this.pendingLogoFile() === null,
        slug: normalized.slug,
        publicId: this.publicId(),
      })
      .subscribe({
        next: () => this.toast.success('Guardaste la apariencia de tu tienda.'),
        error: (error: unknown) =>
          this.toast.error(resolveBackendErrorMessage(error, SHOP_SAVE_ERROR_MESSAGE)),
      });
  }

  confirmDiscard(): boolean | Promise<boolean> {
    if (!this.authenticated() || !this.hasUnsavedChanges()) {
      return true;
    }

    if (!this.pendingDiscard) {
      this.pendingDiscard = new Promise<boolean>((resolve) => {
        this.resolveDiscard = resolve;
        this.discardPromptOpen.set(true);
      });
    }

    return this.pendingDiscard;
  }

  onDiscardConfirmed(): void {
    this.applyShop(this.savedSnapshot());
    this.settleDiscard(true);
  }

  onDiscardCancelled(): void {
    this.settleDiscard(false);
  }

  private settleDiscard(confirmed: boolean): void {
    if (!this.pendingDiscard) {
      return;
    }

    this.discardPromptOpen.set(false);
    const resolve = this.resolveDiscard;
    this.pendingDiscard = null;
    this.resolveDiscard = null;
    resolve?.(confirmed);
  }

  private applyShop(shop: Shop | null): void {
    const normalized = shop ? normalizeShop(shop) : null;
    const snapshot = normalized
      ? {
          ...normalized,
          logoUrl: shop?.logoUrl ?? null,
          publicId: shop?.publicId ?? null,
        }
      : null;

    this.savedSnapshot.set(snapshot);
    this.slugEdited.set(shop !== null);
    this.publicId.set(shop?.publicId ?? null);
    this.form.setValue({
      name: normalized?.name ?? '',
      description: normalized?.description ?? '',
      slug: normalized?.slug ?? '',
      theme: shop?.theme ? normalizeTheme(shop.theme) : { ...DEFAULT_SHOP_THEME },
    });
    this.existingLogoUrl.set(shop?.logoUrl ?? null);
    this.pendingLogoFile.set(null);
    this.logoPreviewUrl.set(null);
    this.removeLogoRequested.set(false);
    this.logoError.set(null);
  }

  private readAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () =>
        reject(reader.error ?? new Error('Failed to read the selected file.'));
      reader.readAsDataURL(file);
    });
  }
}
