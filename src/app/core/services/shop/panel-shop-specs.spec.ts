import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { ShopSpec, ShopSpecUpdate } from '../../models/shop-spec';
import { PanelShopSpecs } from './panel-shop-specs';

describe('PanelShopSpecs', () => {
  let panelShopSpecs: PanelShopSpecs;
  let httpTesting: HttpTestingController;

  const specsUrl = `${environment.apiBaseUrl}/panel/shop/specs`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    panelShopSpecs = TestBed.inject(PanelShopSpecs);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('gets the single shop spec object with credentials', () => {
    let spec: ShopSpec | undefined;
    panelShopSpecs.get().subscribe((result) => (spec = result));

    const request = httpTesting.expectOne(specsUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({
      id: 'spec-1',
      shopId: 'shop-1',
      whatsappPhone: '+5491123456789',
      contactEmail: 'ventas@tienda.com',
      contactMethod: 'whatsapp',
    });

    expect(spec).toEqual({
      id: 'spec-1',
      shopId: 'shop-1',
      whatsappPhone: '+5491123456789',
      contactEmail: 'ventas@tienda.com',
      contactMethod: 'whatsapp',
    });
  });

  it('normalizes null fields from the API', () => {
    let spec: ShopSpec | undefined;
    panelShopSpecs.get().subscribe((result) => (spec = result));

    httpTesting.expectOne(specsUrl).flush({
      id: 'spec-1',
      shopId: 'shop-1',
      whatsappPhone: null,
      contactEmail: null,
      contactMethod: null,
    });

    expect(spec?.whatsappPhone).toBeNull();
    expect(spec?.contactEmail).toBeNull();
    expect(spec?.contactMethod).toBeNull();
  });

  it('updates the shop spec with PUT and only the three editable fields', () => {
    const input: ShopSpecUpdate = {
      whatsappPhone: '+5491123456789',
      contactEmail: 'ventas@tienda.com',
      contactMethod: 'whatsapp',
    };
    let spec: ShopSpec | undefined;
    panelShopSpecs.save(input).subscribe((result) => (spec = result));

    const request = httpTesting.expectOne(specsUrl);
    expect(request.request.method).toBe('PUT');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual(input);
    expect(Object.keys(request.request.body).sort()).toEqual([
      'contactEmail',
      'contactMethod',
      'whatsappPhone',
    ]);
    request.flush({
      id: 'spec-1',
      shopId: 'shop-1',
      ...input,
    });

    expect(spec).toEqual({ id: 'spec-1', shopId: 'shop-1', ...input });
  });

  it('keeps the sent values when the response does not echo them', () => {
    const input: ShopSpecUpdate = {
      whatsappPhone: null,
      contactEmail: 'ventas@tienda.com',
      contactMethod: 'email',
    };
    let spec: ShopSpec | undefined;
    panelShopSpecs.save(input).subscribe((result) => (spec = result));

    httpTesting.expectOne(specsUrl).flush({});

    expect(spec).toEqual({
      id: '',
      shopId: '',
      whatsappPhone: null,
      contactEmail: 'ventas@tienda.com',
      contactMethod: 'email',
    });
  });
});
