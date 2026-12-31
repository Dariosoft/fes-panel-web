import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ShopSpec, ShopSpecUpdate } from '../../core/models/shop-spec';
import { Session } from '../../core/services/session/session';
import { ShopSpecsStore } from '../../core/services/shop/shop-specs-store';
import { ToastService } from '../../core/services/toast/toast.service';
import { WHATSAPP_PLACEHOLDER } from '../../core/utils/shop-specs';
import { ShopSettingsView } from './shop-settings';

describe('ShopSettingsView', () => {
  let fixture: ComponentFixture<ShopSettingsView>;
  let authenticated: ReturnType<typeof signal<boolean>>;
  let openAuthentication: ReturnType<typeof vi.fn>;
  let toast: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };
  let store: {
    spec: ReturnType<typeof signal<ShopSpec | null>>;
    loading: ReturnType<typeof signal<boolean>>;
    loadError: ReturnType<typeof signal<string | null>>;
    saving: ReturnType<typeof signal<boolean>>;
    saveError: ReturnType<typeof signal<string | null>>;
    saved: ReturnType<typeof signal<boolean>>;
    load: ReturnType<typeof vi.fn>;
    retry: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };

  const spec = (overrides: Partial<ShopSpec> = {}): ShopSpec => ({
    id: 'spec-1',
    shopId: 'shop-1',
    whatsappPhone: '+5491123456789',
    contactEmail: 'ventas@tienda.com',
    contactMethod: 'email',
    ...overrides,
  });

  const createView = async (): Promise<void> => {
    fixture = TestBed.createComponent(ShopSettingsView);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const input = (selector: string): HTMLInputElement =>
    fixture.nativeElement.querySelector(selector) as HTMLInputElement;

  const setValue = (selector: string, value: string): void => {
    const element = input(selector);
    element.value = value;
    element.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>);

  const buttonByText = (label: string): HTMLButtonElement | null =>
    buttons().find((button) => button.textContent?.trim() === label) ?? null;

  beforeEach(() => {
    authenticated = signal(true);
    openAuthentication = vi.fn();
    toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
    store = {
      spec: signal<ShopSpec | null>(spec()),
      loading: signal(false),
      loadError: signal<string | null>(null),
      saving: signal(false),
      saveError: signal<string | null>(null),
      saved: signal(false),
      load: vi.fn(),
      retry: vi.fn(),
      save: vi.fn((update: ShopSpecUpdate) => of({ id: 'spec-1', shopId: 'shop-1', ...update })),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: Session, useValue: { authenticated, openAuthentication } },
        { provide: ShopSpecsStore, useValue: store },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  it('asks to sign in without a session and does not load or render the form', async () => {
    authenticated.set(false);

    await createView();

    expect(fixture.nativeElement.textContent).toContain(
      'Iniciá sesión para gestionar la configuración de tu tienda.',
    );
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    (buttonByText('Iniciar sesión') as HTMLButtonElement).click();
    expect(openAuthentication).toHaveBeenCalledTimes(1);
    expect(store.load).not.toHaveBeenCalled();
  });

  it('loads the shop specs when authenticated', async () => {
    await createView();

    expect(store.load).toHaveBeenCalledTimes(1);
  });

  it('renders the fixed three-control form with defined labels, types and help hints', async () => {
    await createView();

    expect(fixture.nativeElement.textContent).toContain('Número WhatsApp');
    expect(fixture.nativeElement.textContent).toContain('Email de contacto');
    expect(fixture.nativeElement.textContent).toContain('Método de contacto');

    const whatsapp = input('#shop-spec-whatsapp');
    const email = input('#shop-spec-email');
    expect(whatsapp.type).toBe('tel');
    expect(whatsapp.getAttribute('placeholder')).toBe(WHATSAPP_PLACEHOLDER);
    expect(email.type).toBe('email');

    const radios = Array.from(
      fixture.nativeElement.querySelectorAll('input[type="radio"]') as NodeListOf<HTMLInputElement>,
    );
    expect(radios.map((radio) => radio.value)).toEqual(['whatsapp', 'email']);
    expect(radios[0].name).toBe('contactMethod');
    expect(radios[1].name).toBe('contactMethod');

    const helpButtons = fixture.nativeElement.querySelectorAll('app-help-hint button');
    expect(helpButtons).toHaveLength(3);

    const whatsappHelp = fixture.nativeElement.querySelector(
      'button[aria-label="Más información sobre Número WhatsApp"]',
    ) as HTMLButtonElement;
    whatsappHelp.click();
    fixture.detectChanges();
    const tooltip = fixture.nativeElement.querySelector('[role="tooltip"]');
    expect(tooltip?.textContent).toContain('Es el número al que el cliente enviará los pedidos');
  });

  it('preloads the stored values into the fixed form', async () => {
    await createView();

    expect(input('#shop-spec-whatsapp').value).toBe('+5491123456789');
    expect(input('#shop-spec-email').value).toBe('ventas@tienda.com');
    const emailRadio = input('input[type="radio"][value="email"]');
    expect(emailRadio.checked).toBe(true);
  });

  it('shows the initial values with email method when the store has no values', async () => {
    store.spec.set(
      spec({ whatsappPhone: null, contactEmail: null, contactMethod: null }),
    );

    await createView();

    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect(input('#shop-spec-whatsapp').value).toBe('');
    expect(input('#shop-spec-email').value).toBe('');
    expect(input('input[type="radio"][value="email"]').checked).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('Todavía no');
  });

  it('does not render dynamic fields or parse extras metadata', async () => {
    store.spec.set({
      ...spec(),
      label: 'Campo dinámico',
      type: 'text',
      description: 'Descripción dinámica',
      extras: '{"options":["x"]}',
    } as ShopSpec);

    await createView();

    expect(Object.keys(fixture.componentInstance.form.controls).sort()).toEqual([
      'contactEmail',
      'contactMethod',
      'whatsappPhone',
    ]);
    expect(fixture.nativeElement.textContent).not.toContain('Campo dinámico');
    expect(fixture.nativeElement.textContent).not.toContain('Descripción dinámica');
    expect(fixture.nativeElement.querySelectorAll('form input, form textarea, form select')).toHaveLength(
      4,
    );
  });

  it('validates the required email with Spanish messages and blocks saving', async () => {
    await createView();
    setValue('#shop-spec-email', '');

    expect(fixture.nativeElement.textContent).toContain('Ingresá el email de contacto.');
    expect(buttonByText('Guardar')?.disabled).toBe(true);

    setValue('#shop-spec-email', 'no-es-email');
    expect(fixture.nativeElement.textContent).toContain(
      'Ingresá un email de contacto válido.',
    );
    expect(buttonByText('Guardar')?.disabled).toBe(true);
  });

  it('accepts an empty WhatsApp and rejects a non E.164 number', async () => {
    await createView();
    setValue('#shop-spec-whatsapp', '');
    expect(buttonByText('Guardar')?.disabled).toBe(false);

    setValue('#shop-spec-whatsapp', '1123456789');
    expect(fixture.nativeElement.textContent).toContain(
      'Ingresá el número de WhatsApp en formato internacional, por ejemplo +5491123456789.',
    );
    expect(buttonByText('Guardar')?.disabled).toBe(true);
  });

  it('requires a valid contact method and blocks saving', async () => {
    await createView();
    fixture.componentInstance.form.controls.contactMethod.setValue('');
    fixture.componentInstance.form.controls.contactMethod.markAsDirty();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Seleccioná un método de contacto.');
    expect(buttonByText('Guardar')?.disabled).toBe(true);

    fixture.componentInstance.save();
    expect(store.save).not.toHaveBeenCalled();
  });

  it('marks all controls as touched when saving an invalid form directly', async () => {
    await createView();
    setValue('#shop-spec-email', '');

    fixture.componentInstance.save();

    expect(store.save).not.toHaveBeenCalled();
    expect(fixture.componentInstance.form.controls.whatsappPhone.touched).toBe(true);
    expect(fixture.componentInstance.form.controls.contactEmail.touched).toBe(true);
    expect(fixture.componentInstance.form.controls.contactMethod.touched).toBe(true);
  });

  it('shows a loading state and hides the form while loading', async () => {
    store.loading.set(true);

    await createView();

    const status = fixture.nativeElement.querySelector('[role="status"]');
    expect(status.textContent).toContain('Cargando configuración de tu tienda…');
    expect(status.getAttribute('aria-busy')).toBe('true');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });

  it('shows a load error and retries without rendering the form', async () => {
    store.loadError.set('No pudimos cargar la configuración de tu tienda. Intentá de nuevo.');

    await createView();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain(
      'No pudimos cargar la configuración de tu tienda. Intentá de nuevo.',
    );
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    (buttonByText('Reintentar') as HTMLButtonElement).click();
    expect(store.retry).toHaveBeenCalledTimes(1);
  });

  it('saves the three editable fields with PUT and shows confirmation', async () => {
    store.save.mockImplementation((update: ShopSpecUpdate) => {
      store.spec.set({ id: 'spec-1', shopId: 'shop-1', ...update });
      return of({ id: 'spec-1', shopId: 'shop-1', ...update });
    });

    await createView();
    setValue('#shop-spec-whatsapp', ' +5491199998888 ');
    setValue('#shop-spec-email', ' nuevo@tienda.com ');
    const whatsappRadio = input('input[type="radio"][value="whatsapp"]');
    whatsappRadio.checked = true;
    whatsappRadio.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const saveButton = buttons().find((button) => button.getAttribute('form') === 'shop-settings-form') as HTMLButtonElement;
    expect(saveButton).not.toBeNull();
    expect(saveButton.disabled).toBe(false);
    saveButton.click();
    fixture.detectChanges();

    expect(store.save).toHaveBeenCalledWith({
      whatsappPhone: '+5491199998888',
      contactEmail: 'nuevo@tienda.com',
      contactMethod: 'whatsapp',
    });
    expect(Object.keys(store.save.mock.calls[0][0] as object).sort()).toEqual([
      'contactEmail',
      'contactMethod',
      'whatsappPhone',
    ]);
    expect(toast.success).toHaveBeenCalledWith('Configuración guardada correctamente.');
  });

  it('offers save actions in the desktop header and mobile footer', async () => {
    await createView();

    const actions = fixture.nativeElement.querySelector('[pageActions]');
    const footer = fixture.nativeElement.querySelector('[pageFooter]');
    expect(actions?.querySelector('button[type="submit"]')).not.toBeNull();
    expect(footer?.querySelector('button[type="submit"]')).not.toBeNull();
  });

  it('disables duplicate saves while saving', async () => {
    const response = new Subject<ShopSpec>();
    store.save.mockImplementation(() => {
      store.saving.set(true);
      return response.asObservable();
    });

    await createView();
    const saveButton = buttons().find((button) => button.getAttribute('form') === 'shop-settings-form') as HTMLButtonElement;
    saveButton.click();
    fixture.detectChanges();

    const savingButton = buttonByText('Guardando…') as HTMLButtonElement;
    expect(savingButton).not.toBeNull();
    expect(savingButton.disabled).toBe(true);
    savingButton.click();
    expect(store.save).toHaveBeenCalledTimes(1);

    store.saving.set(false);
    response.next(spec());
    response.complete();
  });

  it('keeps the edited values and shows an error when saving fails', async () => {
    store.save.mockReturnValue(throwError(() => new Error('boom')));

    await createView();
    setValue('#shop-spec-email', 'nuevo@tienda.com');
    (buttonByText('Guardar') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(toast.error).toHaveBeenCalledWith(
      'No pudimos guardar la configuración de tu tienda. Intentá de nuevo.',
    );
    expect(input('#shop-spec-email').value).toBe('nuevo@tienda.com');
    expect(store.spec()?.contactEmail).toBe('ventas@tienda.com');
  });

  it('associates labels, descriptions and focus styles with the fixed controls', async () => {
    await createView();

    expect(fixture.nativeElement.querySelector('label[for="shop-spec-whatsapp"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('label[for="shop-spec-email"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('fieldset legend')).not.toBeNull();

    const whatsapp = input('#shop-spec-whatsapp');
    const email = input('#shop-spec-email');
    expect(whatsapp.className).toContain('min-h-11');
    expect(whatsapp.className).toContain('focus-visible:inset-ring-2');
    expect(email.className).toContain('min-h-11');
    expect(email.className).toContain('focus-visible:inset-ring-2');

    const radios = Array.from(
      fixture.nativeElement.querySelectorAll('input[type="radio"]') as NodeListOf<HTMLInputElement>,
    );
    radios.forEach((radio) => {
      expect(radio.className).toContain('focus-visible:inset-ring-2');
      expect(radio.closest('label')).not.toBeNull();
    });

    setValue('#shop-spec-email', '');
    const describedBy = input('#shop-spec-email').getAttribute('aria-describedby');
    expect(describedBy).toBe('shop-spec-email-error');
    expect(fixture.nativeElement.querySelector('#shop-spec-email-error')?.textContent).toContain(
      'Ingresá el email de contacto.',
    );
  });

  it('wraps the save action on small screens in the page footer and header', async () => {
    await createView();

    const actions = fixture.nativeElement.querySelector('[pageActions]') as HTMLElement;
    const footer = fixture.nativeElement.querySelector('[pageFooter]') as HTMLElement;
    expect(actions.className).toContain('hidden');
    expect(actions.className).toContain('sm:flex');
    expect(footer.className).toContain('sm:hidden');
  });
});
