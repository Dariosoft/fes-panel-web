import { Signal, WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { SHOP_LOGO_MAX_BYTES } from '../../core/constants/shop-limits';
import { DEFAULT_SHOP_THEME } from '../../core/constants/shop-theme';
import { Shop } from '../../core/models/shop';
import { Session } from '../../core/services/session/session';
import {
  SHOP_LOAD_ERROR_MESSAGE,
  SHOP_SAVE_ERROR_MESSAGE,
  ShopStore,
} from '../../core/services/shop/shop-store';
import { ToastService } from '../../core/services/toast/toast.service';
import { ShopView } from './shop';

describe('ShopView', () => {
  let fixture: ComponentFixture<ShopView>;
  let shopSignal: WritableSignal<Shop | null>;
  let loadingSignal: WritableSignal<boolean>;
  let loadErrorSignal: WritableSignal<string | null>;
  let notFoundSignal: WritableSignal<boolean>;
  let savingSignal: WritableSignal<boolean>;
  let saveErrorSignal: WritableSignal<string | null>;
  let savedSignal: WritableSignal<boolean>;
  let store: {
    shop: Signal<Shop | null>;
    loading: Signal<boolean>;
    loadError: Signal<string | null>;
    notFound: Signal<boolean>;
    saving: Signal<boolean>;
    saveError: Signal<string | null>;
    saved: Signal<boolean>;
    load: ReturnType<typeof vi.fn>;
    retry: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let authenticated: boolean;
  let enterWithGoogle: ReturnType<typeof vi.fn>;
  let toastService: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };

  const shop: Shop = {
    name: 'Mi tienda',
    description: 'Productos artesanales',
    theme: DEFAULT_SHOP_THEME,
    logoUrl: null,
  };

  const configure = async (): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [
        { provide: Session, useValue: { authenticated: () => authenticated, enterWithGoogle } },
        { provide: ShopStore, useValue: store },
        { provide: ToastService, useValue: toastService },
      ],
    });
    fixture = TestBed.createComponent(ShopView);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const text = (): string => fixture.nativeElement.textContent as string;

  const selectLogo = async (file: File): Promise<void> => {
    await fixture.componentInstance.onLogoSelected({
      target: { files: [file], value: '' },
    } as unknown as Event);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const findButton = (label: string): HTMLButtonElement => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const found = buttons.find((button) => button.textContent?.trim() === label);
    if (!found) {
      throw new Error(`No se encontró el botón ${label}`);
    }
    return found;
  };

  beforeEach(() => {
    shopSignal = signal<Shop | null>(null);
    loadingSignal = signal(false);
    loadErrorSignal = signal<string | null>(null);
    notFoundSignal = signal(false);
    savingSignal = signal(false);
    saveErrorSignal = signal<string | null>(null);
    savedSignal = signal(false);
    store = {
      shop: shopSignal.asReadonly(),
      loading: loadingSignal.asReadonly(),
      loadError: loadErrorSignal.asReadonly(),
      notFound: notFoundSignal.asReadonly(),
      saving: savingSignal.asReadonly(),
      saveError: saveErrorSignal.asReadonly(),
      saved: savedSignal.asReadonly(),
      load: vi.fn(),
      retry: vi.fn(),
      save: vi.fn(() => of(shop)),
    };
    authenticated = true;
    enterWithGoogle = vi.fn();
    toastService = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
  });

  it('asks to sign in and skips loading without a session', async () => {
    authenticated = false;
    await configure();

    expect(store.load).not.toHaveBeenCalled();
    expect(text()).toContain('Iniciá sesión para gestionar tu tienda.');
    expect(fixture.nativeElement.querySelector('#shop-form')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-shop-preview')).toBeNull();

    findButton('Entrar con Google').click();
    expect(enterWithGoogle).toHaveBeenCalled();
  });

  it('shows an accessible loading state', async () => {
    loadingSignal.set(true);
    await configure();

    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement | null;
    expect(status?.textContent).toContain('Cargando tu tienda…');
    expect(status?.getAttribute('aria-busy')).toBe('true');
  });

  it('shows the empty state with the creation form when there is no shop', async () => {
    notFoundSignal.set(true);
    await configure();

    expect(text()).toContain('Todavía no tenés una tienda configurada');
    expect(fixture.nativeElement.querySelector('#shop-form')).not.toBeNull();
  });

  it('prefills the form with the loaded shop', async () => {
    shopSignal.set(shop);
    await configure();

    const name = fixture.nativeElement.querySelector('#shop-name') as HTMLInputElement;

    expect(name.value).toBe('Mi tienda');
    expect(fixture.componentInstance.form.controls.description.value).toBe(
      'Productos artesanales',
    );
    expect(fixture.nativeElement.querySelector('quill-editor')).not.toBeNull();
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('renders the live preview with a session and reflects edits without saving', async () => {
    shopSignal.set(shop);
    await configure();

    const preview = fixture.nativeElement.querySelector('app-shop-preview') as HTMLElement | null;
    expect(preview).not.toBeNull();
    expect(preview?.textContent).toContain('Mi tienda');

    fixture.componentInstance.form.controls.name.setValue('Nueva tienda');
    fixture.detectChanges();

    expect(preview?.textContent).toContain('Nueva tienda');
    expect(store.save).not.toHaveBeenCalled();
  });

  it('prefills the theme colors and the existing logo from the loaded shop', async () => {
    const themedShop: Shop = {
      ...shop,
      theme: { ...DEFAULT_SHOP_THEME, primary: '#123456' },
      logoUrl: '/logo.png',
    };
    shopSignal.set(themedShop);
    await configure();

    expect(fixture.componentInstance.form.controls.theme.controls.primary.value).toBe(
      '#123456',
    );
    expect(fixture.componentInstance.previewTheme().primary).toBe('#123456');
    expect(fixture.componentInstance.previewLogoUrl()).toBe('/logo.png');
  });

  it('shows the default theme colors in the empty state', async () => {
    notFoundSignal.set(true);
    await configure();

    expect(fixture.componentInstance.form.controls.theme.value).toEqual(DEFAULT_SHOP_THEME);
    expect(fixture.componentInstance.previewLogoUrl()).toBeNull();
  });

  it('validates the trimmed shop name between 1 and 80 characters', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;

    component.form.controls.name.setValue('   ');
    expect(component.form.controls.name.invalid).toBe(true);

    component.form.controls.name.setValue(`${'a'.repeat(78)}  `);
    expect(component.form.controls.name.valid).toBe(true);

    component.form.controls.name.setValue('a'.repeat(80));
    expect(component.form.controls.name.valid).toBe(true);

    component.form.controls.name.setValue('a'.repeat(81));
    expect(component.form.controls.name.invalid).toBe(true);
  });

  it('blocks saving an empty name and shows the Spanish validation message', async () => {
    notFoundSignal.set(true);
    await configure();

    fixture.componentInstance.form.controls.name.setValue('   ');
    fixture.componentInstance.save();
    fixture.detectChanges();

    expect(store.save).not.toHaveBeenCalled();
    expect(text()).toContain('Ingresá el nombre de tu tienda (entre 1 y 80 caracteres).');
  });

  it('accepts long descriptions', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;
    const description = 'a'.repeat(5000);

    component.form.patchValue({ name: 'Mi tienda', description });
    expect(component.form.controls.description.valid).toBe(true);

    component.save();

    expect(store.save).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Mi tienda', description }),
    );
  });

  it('blocks saving an invalid hex color and shows the Spanish message', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;

    component.form.patchValue({ name: 'Mi tienda' });
    component.form.controls.theme.controls.primary.setValue('red');
    component.save();
    fixture.detectChanges();

    expect(store.save).not.toHaveBeenCalled();
    expect(text()).toContain('Usá un color hexadecimal de seis dígitos');
  });

  it('restores all five theme colors with a single action', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;
    const theme = component.form.controls.theme;

    theme.setValue({
      headerBackground: '#000000',
      headerBorder: '#000000',
      primary: '#000000',
      accent: '#000000',
      componentBorder: '#000000',
    });
    component.restoreColors();

    expect(theme.value).toEqual(DEFAULT_SHOP_THEME);
  });

  it('renders ten pastel presets per color and applies the selected one', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;
    const presets = Array.from(
      fixture.nativeElement.querySelectorAll('button[title]'),
    ) as HTMLButtonElement[];

    expect(presets).toHaveLength(50);

    const headerPreset = presets.find((button) =>
      button.getAttribute('aria-label')?.includes('Fondo del encabezado'),
    );
    const presetColor = headerPreset?.getAttribute('title');
    headerPreset?.click();
    fixture.detectChanges();

    expect(component.form.controls.theme.controls.headerBackground.value).toBe(presetColor);
  });

  it('sets a color from the native color picker', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;

    component.onColorPicked('accent', {
      target: { value: '#abcdef' },
    } as unknown as Event);

    expect(component.form.controls.theme.controls.accent.value).toBe('#abcdef');
    expect(component.form.controls.theme.controls.accent.dirty).toBe(true);
  });

  it('opens the picker only from the choose-file button and shows a delete icon by the logo', async () => {
    shopSignal.set({ ...shop, logoUrl: '/logo.png' });
    await configure();

    const input = fixture.nativeElement.querySelector('#shop-logo') as HTMLInputElement;
    const clickSpy = vi.spyOn(input, 'click');
    const chooseButton = fixture.nativeElement.querySelector(
      'button[aria-label="Elegir archivo de logo"]',
    ) as HTMLButtonElement;

    chooseButton.click();

    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(
      fixture.nativeElement.querySelector('button[aria-label="Quitar logo"]'),
    ).not.toBeNull();
  });

  it('accepts a logo of exactly 2 MB and shows its preview before saving', async () => {
    notFoundSignal.set(true);
    await configure();
    const file = new File([new Uint8Array(SHOP_LOGO_MAX_BYTES)], 'logo.png', {
      type: 'image/png',
    });

    await selectLogo(file);

    expect(fixture.componentInstance.pendingLogoFile()).toBe(file);
    expect(fixture.componentInstance.logoError()).toBeNull();
    expect(fixture.componentInstance.logoPreviewUrl()).toContain('data:');
    expect(fixture.componentInstance.previewLogoUrl()).toContain('data:');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);

    const preview = fixture.nativeElement.querySelector(
      'img[alt="Vista previa del logo"]',
    ) as HTMLImageElement | null;
    expect(preview).not.toBeNull();
  });

  it('rejects a logo bigger than 2 MB without keeping the selection', async () => {
    notFoundSignal.set(true);
    await configure();
    const file = new File([new Uint8Array(SHOP_LOGO_MAX_BYTES + 1)], 'logo.png', {
      type: 'image/png',
    });

    await selectLogo(file);

    expect(fixture.componentInstance.pendingLogoFile()).toBeNull();
    expect(fixture.componentInstance.logoError()).toContain('2 MB');
    expect(fixture.componentInstance.previewLogoUrl()).toBeNull();
    expect(text()).toContain('El logo no puede superar los 2 MB.');
  });

  it('rejects an unsupported logo format with a Spanish message', async () => {
    notFoundSignal.set(true);
    await configure();
    const file = new File(['logo'], 'logo.txt', { type: 'text/plain' });

    await selectLogo(file);

    expect(fixture.componentInstance.pendingLogoFile()).toBeNull();
    expect(fixture.componentInstance.logoError()).toContain('PNG, JPG o WebP');
    expect(text()).toContain('El logo debe ser un archivo PNG, JPG o WebP.');
  });

  it('removes an existing logo and cancels the removal when a new file is chosen', async () => {
    shopSignal.set({ ...shop, logoUrl: '/logo.png' });
    await configure();
    const component = fixture.componentInstance;

    expect(component.previewLogoUrl()).toBe('/logo.png');
    expect(component.hasLogoOption()).toBe(true);

    component.removeLogo();
    fixture.detectChanges();

    expect(component.removeLogoRequested()).toBe(true);
    expect(component.previewLogoUrl()).toBeNull();
    expect(component.hasLogoOption()).toBe(false);

    await selectLogo(new File(['logo'], 'nuevo.png', { type: 'image/png' }));

    expect(component.removeLogoRequested()).toBe(false);
    expect(component.pendingLogoFile()).not.toBeNull();
  });

  it('saves the normalized name and description', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;

    component.form.patchValue({ name: '  Mi tienda  ', description: '  Hola  ' });
    component.save();

    expect(store.save).toHaveBeenCalledWith({
      name: 'Mi tienda',
      description: 'Hola',
      theme: DEFAULT_SHOP_THEME,
      logoFile: null,
      removeLogo: false,
    });
  });

  it('saves an empty description as null', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;

    component.form.patchValue({ name: 'Mi tienda', description: '   ' });
    component.save();

    expect(store.save).toHaveBeenCalledWith({
      name: 'Mi tienda',
      description: null,
      theme: DEFAULT_SHOP_THEME,
      logoFile: null,
      removeLogo: false,
    });
  });

  it('saves name, description, theme colors and the pending logo in one action', async () => {
    notFoundSignal.set(true);
    await configure();
    const component = fixture.componentInstance;
    const file = new File(['logo'], 'logo.png', { type: 'image/png' });
    const theme = {
      headerBackground: '#112233',
      headerBorder: '#223344',
      primary: '#334455',
      accent: '#445566',
      componentBorder: '#556677',
    };

    await selectLogo(file);
    component.form.patchValue({ name: '  Mi tienda  ', description: '  Hola  ', theme });
    component.save();

    expect(store.save).toHaveBeenCalledWith({
      name: 'Mi tienda',
      description: 'Hola',
      theme,
      logoFile: file,
      removeLogo: false,
    });
  });

  it('saves removeLogo=true when the existing logo was removed', async () => {
    shopSignal.set({ ...shop, logoUrl: '/logo.png' });
    await configure();
    const component = fixture.componentInstance;

    component.form.patchValue({ name: 'Mi tienda' });
    component.removeLogo();
    component.save();

    expect(store.save).toHaveBeenCalledWith(
      expect.objectContaining({ logoFile: null, removeLogo: true }),
    );
  });

  it('disables both save buttons and shows Guardando while saving', async () => {
    notFoundSignal.set(true);
    await configure();
    savingSignal.set(true);
    fixture.detectChanges();

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button[type="submit"]'),
    ) as HTMLButtonElement[];

    expect(buttons.length).toBeGreaterThanOrEqual(2);
    for (const button of buttons) {
      expect(button.textContent?.trim()).toBe('Guardando…');
      expect(button.disabled).toBe(true);
    }
  });

  it('keeps the entered theme colors and logo when the save fails', async () => {
    shopSignal.set(shop);
    await configure();
    const component = fixture.componentInstance;
    const file = new File(['logo'], 'logo.png', { type: 'image/png' });
    const theme = {
      headerBackground: '#101010',
      headerBorder: '#202020',
      primary: '#303030',
      accent: '#404040',
      componentBorder: '#505050',
    };

    await selectLogo(file);
    component.form.patchValue({ name: 'Tienda editada', description: 'Cambio', theme });
    store.save = vi.fn(() => throwError(() => new Error('boom')));
    component.save();

    saveErrorSignal.set(SHOP_SAVE_ERROR_MESSAGE);
    savingSignal.set(false);
    fixture.detectChanges();

    expect(component.form.controls.theme.value).toEqual(theme);
    expect(component.pendingLogoFile()).toBe(file);
    expect(component.previewLogoUrl()).toContain('data:');
    expect(toastService.error).toHaveBeenCalledWith(SHOP_SAVE_ERROR_MESSAGE);
  });

  it('shows a confirmation status after a successful save', async () => {
    notFoundSignal.set(true);
    await configure();

    store.save = vi.fn(() => {
      shopSignal.set(shop);
      notFoundSignal.set(false);
      savedSignal.set(true);
      return of(shop);
    });

    fixture.componentInstance.form.patchValue({ name: 'Mi tienda', description: 'Hola' });
    fixture.componentInstance.save();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(toastService.success).toHaveBeenCalledWith('Guardaste la apariencia de tu tienda.');
  });

  it('keeps the entered data when the save fails', async () => {
    shopSignal.set(shop);
    await configure();
    const component = fixture.componentInstance;

    component.form.patchValue({ name: 'Tienda editada', description: 'Cambio' });
    store.save = vi.fn(() => throwError(() => new Error('boom')));
    component.save();

    saveErrorSignal.set(SHOP_SAVE_ERROR_MESSAGE);
    savingSignal.set(false);
    fixture.detectChanges();

    expect(component.form.getRawValue()).toEqual({
      name: 'Tienda editada',
      description: 'Cambio',
      theme: DEFAULT_SHOP_THEME,
    });
    expect(toastService.error).toHaveBeenCalledWith(SHOP_SAVE_ERROR_MESSAGE);
  });

  it('shows the load error as a toast and retries', async () => {
    loadErrorSignal.set(SHOP_LOAD_ERROR_MESSAGE);
    await configure();

    expect(toastService.error).toHaveBeenCalledWith(SHOP_LOAD_ERROR_MESSAGE);
    expect(text()).not.toContain(SHOP_LOAD_ERROR_MESSAGE);
    findButton('Reintentar').click();

    expect(store.retry).toHaveBeenCalled();
  });

  it('allows leaving without changes', async () => {
    shopSignal.set(shop);
    await configure();

    expect(fixture.componentInstance.confirmDiscard()).toBe(true);
  });

  it('asks for confirmation and leaves when discarded', async () => {
    shopSignal.set(shop);
    await configure();
    const component = fixture.componentInstance;

    component.form.controls.name.setValue('Otra tienda');
    const decision = component.confirmDiscard() as Promise<boolean>;

    expect(decision).toBeInstanceOf(Promise);
    expect(component.discardPromptOpen()).toBe(true);

    component.onDiscardConfirmed();

    await expect(decision).resolves.toBe(true);
    expect(component.discardPromptOpen()).toBe(false);
  });

  it('stays on the screen when the discard is cancelled', async () => {
    shopSignal.set(shop);
    await configure();
    const component = fixture.componentInstance;

    component.form.controls.name.setValue('Otra tienda');
    const decision = component.confirmDiscard() as Promise<boolean>;

    component.onDiscardCancelled();

    await expect(decision).resolves.toBe(false);
  });

  it('asks for confirmation when a theme color changes', async () => {
    shopSignal.set(shop);
    await configure();
    const component = fixture.componentInstance;

    component.form.controls.theme.controls.primary.setValue('#000000');
    const decision = component.confirmDiscard() as Promise<boolean>;

    expect(decision).toBeInstanceOf(Promise);
    expect(component.discardPromptOpen()).toBe(true);

    component.onDiscardConfirmed();
    await expect(decision).resolves.toBe(true);
  });

  it('does not prompt when the colors return to the saved values', async () => {
    shopSignal.set(shop);
    await configure();
    const component = fixture.componentInstance;

    component.form.controls.theme.controls.primary.setValue('#000000');
    expect(component.hasUnsavedChanges()).toBe(true);

    component.form.controls.theme.controls.primary.setValue(DEFAULT_SHOP_THEME.primary);
    expect(component.hasUnsavedChanges()).toBe(false);
    expect(component.confirmDiscard()).toBe(true);
  });

  it('asks for confirmation when a logo selection is pending', async () => {
    shopSignal.set(shop);
    await configure();
    const component = fixture.componentInstance;

    await selectLogo(new File(['logo'], 'logo.png', { type: 'image/png' }));
    const decision = component.confirmDiscard() as Promise<boolean>;

    expect(component.discardPromptOpen()).toBe(true);

    component.onDiscardCancelled();
    await expect(decision).resolves.toBe(false);
  });

  it('asks for confirmation when the existing logo is being removed', async () => {
    shopSignal.set({ ...shop, logoUrl: '/logo.png' });
    await configure();
    const component = fixture.componentInstance;

    component.removeLogo();
    const decision = component.confirmDiscard() as Promise<boolean>;

    expect(component.discardPromptOpen()).toBe(true);

    component.onDiscardConfirmed();
    await expect(decision).resolves.toBe(true);
  });

  it('reuses the pending discard confirmation instead of opening twice', async () => {
    shopSignal.set(shop);
    await configure();
    const component = fixture.componentInstance;

    component.form.controls.name.setValue('Otra tienda');
    const first = component.confirmDiscard() as Promise<boolean>;
    const second = component.confirmDiscard() as Promise<boolean>;

    expect(second).toBe(first);

    component.onDiscardConfirmed();
    await expect(first).resolves.toBe(true);
  });
});
