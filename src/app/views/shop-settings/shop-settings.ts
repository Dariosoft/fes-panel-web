import { Component, OnInit, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { startWith } from 'rxjs';
import { HelpHint } from '../../core/components/help-hint/help-hint';
import { PageLayout } from '../../core/layouts/page-layout/page-layout';
import { Session } from '../../core/services/session/session';
import { ShopSpecsStore } from '../../core/services/shop/shop-specs-store';
import { ToastService } from '../../core/services/toast/toast.service';
import { resolveBackendErrorMessage } from '../../core/utils/backend-error-message';
import {
  CONTACT_METHOD_LABELS,
  SHOP_CONTACT_METHODS,
  SHOP_SPEC_HELP_HINTS,
  SHOP_SPEC_LABELS,
  ShopSpecFormValue,
  WHATSAPP_PLACEHOLDER,
  buildShopSpecUpdate,
  hasShopSpecErrors,
  initialShopSpecForm,
  validateShopSpecForm,
} from '../../core/utils/shop-specs';

type ShopSpecField = keyof ShopSpecFormValue;

@Component({
  selector: 'app-shop-settings-view',
  standalone: true,
  imports: [ReactiveFormsModule, PageLayout, HelpHint],
  templateUrl: './shop-settings.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class ShopSettingsView implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  readonly session = inject(Session);
  readonly store = inject(ShopSpecsStore);
  private readonly toast = inject(ToastService);

  readonly authenticated = this.session.authenticated;
  readonly labels = SHOP_SPEC_LABELS;
  readonly helpHints = SHOP_SPEC_HELP_HINTS;
  readonly placeholder = WHATSAPP_PLACEHOLDER;
  readonly contactMethods = SHOP_CONTACT_METHODS.map((value) => ({
    value,
    label: CONTACT_METHOD_LABELS[value],
  }));

  readonly form = this.formBuilder.nonNullable.group({
    whatsappPhone: [''],
    contactEmail: [''],
    contactMethod: ['email'],
  });

  private readonly formValue = toSignal(
    this.form.valueChanges.pipe(startWith(this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  readonly errors = computed(() =>
    validateShopSpecForm({
      whatsappPhone: this.formValue().whatsappPhone ?? '',
      contactEmail: this.formValue().contactEmail ?? '',
      contactMethod: this.formValue().contactMethod ?? '',
    }),
  );
  readonly hasErrors = computed(() => hasShopSpecErrors(this.errors()));
  readonly showForm = computed(
    () =>
      !this.store.loading() &&
      this.store.loadError() === null &&
      this.store.spec() !== null,
  );

  constructor() {
    effect(() => {
      this.form.reset(initialShopSpecForm(this.store.spec()));
    });
  }

  ngOnInit(): void {
    if (this.authenticated()) {
      this.store.load();
    }
  }

  fieldError(field: ShopSpecField): string | null {
    const control = this.form.controls[field];
    if (!control.touched && !control.dirty) {
      return null;
    }
    return this.errors()[field] ?? null;
  }

  markTouched(field: ShopSpecField): void {
    this.form.controls[field].markAsTouched();
  }

  retry(): void {
    this.store.retry();
  }

  save(): void {
    if (this.store.saving()) {
      return;
    }

    const value = this.form.getRawValue();
    if (hasShopSpecErrors(validateShopSpecForm(value))) {
      this.form.markAllAsTouched();
      return;
    }

    this.store.save(buildShopSpecUpdate(value)).subscribe({
      next: () => this.toast.success('Configuración guardada correctamente.'),
      error: (error: unknown) =>
        this.toast.error(
          resolveBackendErrorMessage(
            error,
            'No pudimos guardar la configuración de tu tienda. Intentá de nuevo.',
          ),
        ),
    });
  }
}
