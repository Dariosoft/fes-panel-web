import { ShopSpec } from '../models/shop-spec';
import {
  CONTACT_METHOD_LABELS,
  E164_PATTERN,
  SHOP_CONTACT_METHODS,
  SHOP_SPEC_ERROR_MESSAGES,
  SHOP_SPEC_HELP_HINTS,
  SHOP_SPEC_LABELS,
  WHATSAPP_PLACEHOLDER,
  buildShopSpecUpdate,
  hasShopSpecErrors,
  initialShopSpecForm,
  validateShopSpecForm,
} from './shop-specs';

describe('shop-specs', () => {
  const spec: ShopSpec = {
    id: 'spec-1',
    shopId: 'shop-1',
    whatsappPhone: '+5491123456789',
    contactEmail: 'ventas@tienda.com',
    contactMethod: 'whatsapp',
  };

  it('exposes the fixed labels, help hints, options and placeholder', () => {
    expect(SHOP_SPEC_LABELS).toEqual({
      whatsappPhone: 'Número WhatsApp',
      contactEmail: 'Email de contacto',
      contactMethod: 'Método de contacto',
    });
    expect(SHOP_SPEC_HELP_HINTS.whatsappPhone).toBe(
      'Es el número al que el cliente enviará los pedidos',
    );
    expect(SHOP_CONTACT_METHODS).toEqual(['whatsapp', 'email']);
    expect(CONTACT_METHOD_LABELS).toEqual({ whatsapp: 'WhatsApp', email: 'Email' });
    expect(WHATSAPP_PLACEHOLDER).toBe('Ej.: +5491123456789');
    expect(E164_PATTERN.test('+5491123456789')).toBe(true);
  });

  it('builds the initial form from the stored spec', () => {
    expect(initialShopSpecForm(spec)).toEqual({
      whatsappPhone: '+5491123456789',
      contactEmail: 'ventas@tienda.com',
      contactMethod: 'whatsapp',
    });
  });

  it('uses defaults when there is no stored spec', () => {
    expect(initialShopSpecForm(null)).toEqual({
      whatsappPhone: '',
      contactEmail: '',
      contactMethod: 'email',
    });
    expect(
      initialShopSpecForm({
        ...spec,
        whatsappPhone: null,
        contactEmail: null,
        contactMethod: null,
      }),
    ).toEqual({
      whatsappPhone: '',
      contactEmail: '',
      contactMethod: 'email',
    });
  });

  it('falls back to email when the stored method is unknown', () => {
    expect(initialShopSpecForm({ ...spec, contactMethod: 'phone' }).contactMethod).toBe('email');
  });

  it('accepts a valid form with optional whatsapp', () => {
    expect(
      validateShopSpecForm({
        whatsappPhone: '',
        contactEmail: 'ventas@tienda.com',
        contactMethod: 'email',
      }),
    ).toEqual({});
    expect(hasShopSpecErrors({})).toBe(false);
  });

  it('accepts a valid E.164 whatsapp number', () => {
    expect(
      validateShopSpecForm({
        whatsappPhone: ' +5491123456789 ',
        contactEmail: 'ventas@tienda.com',
        contactMethod: 'whatsapp',
      }),
    ).toEqual({});
  });

  it('requires a valid email', () => {
    expect(
      validateShopSpecForm({
        whatsappPhone: '',
        contactEmail: '   ',
        contactMethod: 'email',
      }).contactEmail,
    ).toBe(SHOP_SPEC_ERROR_MESSAGES.emailRequired);
    expect(
      validateShopSpecForm({
        whatsappPhone: '',
        contactEmail: 'no-es-email',
        contactMethod: 'email',
      }).contactEmail,
    ).toBe(SHOP_SPEC_ERROR_MESSAGES.emailInvalid);
  });

  it('rejects a whatsapp number that is not E.164', () => {
    expect(
      validateShopSpecForm({
        whatsappPhone: '1123456789',
        contactEmail: 'ventas@tienda.com',
        contactMethod: 'whatsapp',
      }).whatsappPhone,
    ).toBe(SHOP_SPEC_ERROR_MESSAGES.whatsappInvalid);
  });

  it('requires a valid contact method', () => {
    expect(
      validateShopSpecForm({
        whatsappPhone: '',
        contactEmail: 'ventas@tienda.com',
        contactMethod: '',
      }).contactMethod,
    ).toBe(SHOP_SPEC_ERROR_MESSAGES.contactMethodRequired);
    expect(
      validateShopSpecForm({
        whatsappPhone: '',
        contactEmail: 'ventas@tienda.com',
        contactMethod: 'phone',
      }).contactMethod,
    ).toBe(SHOP_SPEC_ERROR_MESSAGES.contactMethodRequired);
    expect(
      hasShopSpecErrors(
        validateShopSpecForm({
          whatsappPhone: 'abc',
          contactEmail: '',
          contactMethod: '',
        }),
      ),
    ).toBe(true);
  });

  it('builds the update body with only the three editable fields', () => {
    const update = buildShopSpecUpdate({
      whatsappPhone: '  +5491123456789  ',
      contactEmail: '  ventas@tienda.com  ',
      contactMethod: 'whatsapp',
    });

    expect(update).toEqual({
      whatsappPhone: '+5491123456789',
      contactEmail: 'ventas@tienda.com',
      contactMethod: 'whatsapp',
    });
    expect(Object.keys(update).sort()).toEqual([
      'contactEmail',
      'contactMethod',
      'whatsappPhone',
    ]);
  });

  it('sends null for an empty whatsapp number', () => {
    expect(
      buildShopSpecUpdate({
        whatsappPhone: '   ',
        contactEmail: 'ventas@tienda.com',
        contactMethod: 'email',
      }),
    ).toEqual({
      whatsappPhone: null,
      contactEmail: 'ventas@tienda.com',
      contactMethod: 'email',
    });
  });
});
