import { ShopSpec, ShopSpecUpdate } from '../models/shop-spec';

export const SHOP_CONTACT_METHODS = ['whatsapp', 'email'] as const;

export type ShopContactMethod = (typeof SHOP_CONTACT_METHODS)[number];

export const CONTACT_METHOD_LABELS: Record<ShopContactMethod, string> = {
  whatsapp: 'WhatsApp',
  email: 'Email',
};

export const SHOP_SPEC_LABELS = {
  whatsappPhone: 'Número WhatsApp',
  contactEmail: 'Email de contacto',
  contactMethod: 'Método de contacto',
} as const;

export const SHOP_SPEC_HELP_HINTS = {
  whatsappPhone: 'Es el número al que el cliente enviará los pedidos',
  contactEmail: 'Es el email donde el cliente podrá comunicarse con tu tienda.',
  contactMethod: 'Elegí el medio por el que preferís que te contacten.',
} as const;

export const WHATSAPP_PLACEHOLDER = 'Ej.: +5491123456789';
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const E164_PATTERN = /^\+[1-9]\d{1,14}$/;

export interface ShopSpecFormValue {
  whatsappPhone: string;
  contactEmail: string;
  contactMethod: string;
}

export interface ShopSpecFormErrors {
  whatsappPhone?: string;
  contactEmail?: string;
  contactMethod?: string;
}

export const SHOP_SPEC_ERROR_MESSAGES = {
  emailRequired: 'Ingresá el email de contacto.',
  emailInvalid: 'Ingresá un email de contacto válido.',
  whatsappInvalid:
    'Ingresá el número de WhatsApp en formato internacional, por ejemplo +5491123456789.',
  contactMethodRequired: 'Seleccioná un método de contacto.',
} as const;

export function isShopContactMethod(value: string): value is ShopContactMethod {
  return (SHOP_CONTACT_METHODS as readonly string[]).includes(value);
}

export function initialShopSpecForm(spec: ShopSpec | null | undefined): ShopSpecFormValue {
  const storedMethod = spec?.contactMethod ?? '';
  return {
    whatsappPhone: spec?.whatsappPhone ?? '',
    contactEmail: spec?.contactEmail ?? '',
    contactMethod: isShopContactMethod(storedMethod) ? storedMethod : 'email',
  };
}

export function validateShopSpecForm(value: ShopSpecFormValue): ShopSpecFormErrors {
  const errors: ShopSpecFormErrors = {};
  const email = value.contactEmail.trim();
  if (email === '') {
    errors.contactEmail = SHOP_SPEC_ERROR_MESSAGES.emailRequired;
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.contactEmail = SHOP_SPEC_ERROR_MESSAGES.emailInvalid;
  }

  const whatsappPhone = value.whatsappPhone.trim();
  if (whatsappPhone !== '' && !E164_PATTERN.test(whatsappPhone)) {
    errors.whatsappPhone = SHOP_SPEC_ERROR_MESSAGES.whatsappInvalid;
  }

  if (!isShopContactMethod(value.contactMethod)) {
    errors.contactMethod = SHOP_SPEC_ERROR_MESSAGES.contactMethodRequired;
  }

  return errors;
}

export function hasShopSpecErrors(errors: ShopSpecFormErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function buildShopSpecUpdate(value: ShopSpecFormValue): ShopSpecUpdate {
  return {
    whatsappPhone: value.whatsappPhone.trim() || null,
    contactEmail: value.contactEmail.trim(),
    contactMethod: value.contactMethod,
  };
}
