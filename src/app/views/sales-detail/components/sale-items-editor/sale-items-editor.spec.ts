import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { PRODUCT_ORIGIN } from '../../../../core/constants/product-origin';
import { PRODUCT_STAGE } from '../../../../core/constants/product-stage';
import { CatalogProduct } from '../../../../core/models/catalog-product';
import { SaleDraftItem } from '../../../../core/models/sale';
import { PanelCatalog } from '../../../../core/services/catalog/panel-catalog';
import { formatSaleMoney } from '../../../../core/utils/sale-format';
import { SaleItemsEditor } from './sale-items-editor';

describe('SaleItemsEditor', () => {
  let fixture: ComponentFixture<SaleItemsEditor>;
  let panelCatalog: { list: ReturnType<typeof vi.fn> };
  let emitted: SaleDraftItem[][];

  const product = (overrides: Partial<CatalogProduct> = {}): CatalogProduct => ({
    id: 'product-1',
    name: 'Mate',
    price: 1500,
    currency: 'ARS',
    description: null,
    category: null,
    stage: PRODUCT_STAGE.published,
    owned: true,
    origin: PRODUCT_ORIGIN.server,
    images: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  });

  const draft = (): SaleDraftItem[] => [
    {
      itemId: 'item-1',
      productId: 'product-1',
      name: 'Mate',
      unitPrice: 1500,
      currency: 'ARS',
      quantity: 2,
    },
    {
      itemId: 'item-2',
      productId: 'product-2',
      name: 'Termo',
      unitPrice: 25,
      currency: 'USD',
      quantity: 1,
    },
  ];

  const createEditor = async (items: SaleDraftItem[]): Promise<void> => {
    panelCatalog.list.mockReturnValue(
      of({
        items: [
          product({ id: 'product-1', name: 'Mate' }),
          product({ id: 'product-2', name: 'Termo', price: 25, currency: 'USD' }),
          product({ id: 'product-3', name: 'Yerba', stage: PRODUCT_STAGE.draft }),
          product({ id: 'product-4', name: 'Ajeno', owned: false }),
          product({ id: 'product-5', name: 'Bolso', price: 3000 }),
        ],
        page: 1,
        size: 100,
        totalItems: 5,
        totalPages: 1,
      }),
    );
    fixture = TestBed.createComponent(SaleItemsEditor);
    fixture.componentRef.setInput('draft', items);
    emitted = [];
    fixture.componentInstance.draftChange.subscribe((value) => emitted.push(value));
    await fixture.whenStable();
  };

  beforeEach(() => {
    panelCatalog = { list: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: PanelCatalog, useValue: panelCatalog }],
    });
  });

  it('renders each item with an editable quantity and a read-only price', async () => {
    await createEditor(draft());

    const rows = fixture.nativeElement.querySelectorAll('li');
    expect(rows).toHaveLength(2);
    const prices = fixture.nativeElement.querySelectorAll('[data-role="price"]');
    expect(prices[0].textContent).toContain(formatSaleMoney(1500, 'ARS'));
    expect(prices[1].textContent).toContain(formatSaleMoney(25, 'USD'));
    expect(fixture.nativeElement.querySelectorAll('input[data-role="price"]')).toHaveLength(0);
    const quantities = fixture.nativeElement.querySelectorAll(
      'input[data-role="quantity"]',
    ) as NodeListOf<HTMLInputElement>;
    expect(quantities[0].value).toBe('2');
    expect(quantities[1].type).toBe('number');
    expect(quantities[1].getAttribute('min')).toBe('1');
    expect(quantities[1].getAttribute('step')).toBe('1');
  });

  it('emits an updated draft when a quantity changes', async () => {
    await createEditor(draft());
    const input = fixture.nativeElement.querySelector(
      'input[data-role="quantity"]',
    ) as HTMLInputElement;

    input.value = '4';
    input.dispatchEvent(new Event('input'));

    expect(emitted).toHaveLength(1);
    expect(emitted[0][0].quantity).toBe(4);
  });

  it('shows a Spanish validation message for invalid quantities', async () => {
    await createEditor([{ ...draft()[0], quantity: 0 }]);

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain(
      'La cantidad debe ser un número entero mayor o igual a 1.',
    );
  });

  it('disables removing the last remaining item', async () => {
    await createEditor([draft()[0]]);

    const remove = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(remove.disabled).toBe(true);
    remove.click();
    expect(emitted).toHaveLength(0);
  });

  it('removes an item while another remains', async () => {
    await createEditor(draft());

    const remove = fixture.nativeElement.querySelector(
      'button',
    ) as HTMLButtonElement;
    remove.click();

    expect(emitted).toHaveLength(1);
    expect(emitted[0].map((item) => item.productId)).toEqual(['product-2']);
  });

  it('offers only owned published products not already present', async () => {
    await createEditor(draft());

    const options = fixture.componentInstance.productOptions();
    expect(options.map((option) => option.value)).toEqual(['product-5']);
  });

  it('loads every catalog page', async () => {
    panelCatalog.list
      .mockReturnValueOnce(
        of({
          items: [product({ id: 'product-1' })],
          page: 1,
          size: 100,
          totalItems: 2,
          totalPages: 2,
        }),
      )
      .mockReturnValueOnce(
        of({
          items: [product({ id: 'product-6', name: 'Libro' })],
          page: 2,
          size: 100,
          totalItems: 2,
          totalPages: 2,
        }),
      );
    fixture = TestBed.createComponent(SaleItemsEditor);
    fixture.componentRef.setInput('draft', []);
    await fixture.whenStable();

    expect(panelCatalog.list).toHaveBeenCalledWith({ page: 1, size: 100 });
    expect(panelCatalog.list).toHaveBeenCalledWith({ page: 2, size: 100 });
    expect(fixture.componentInstance.productOptions().map((option) => option.value)).toEqual([
      'product-1',
      'product-6',
    ]);
  });

  it('adds a catalog product with quantity 1', async () => {
    await createEditor(draft());

    fixture.componentInstance.addProduct('product-5');

    expect(emitted).toHaveLength(1);
    const added = emitted[0][emitted[0].length - 1];
    expect(added).toMatchObject({
      productId: 'product-5',
      name: 'Bolso',
      unitPrice: 3000,
      currency: 'ARS',
      quantity: 1,
    });
  });

  it('blocks duplicate products with a Spanish message', async () => {
    await createEditor(draft());

    fixture.componentInstance.addProduct('product-1');
    fixture.detectChanges();

    expect(emitted).toHaveLength(0);
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('No podés agregar el mismo producto dos veces.');
  });

  it('blocks products outside the seller catalog', async () => {
    await createEditor(draft());

    fixture.componentInstance.addProduct('product-4');
    fixture.componentInstance.addProduct('product-3');
    fixture.detectChanges();

    expect(emitted).toHaveLength(0);
    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Solo podés agregar productos de tu catálogo.');
  });

  it('adds the selected product from the selector', async () => {
    await createEditor(draft());

    fixture.componentInstance.onProductSelected('product-5');
    fixture.componentInstance.addSelectedProduct();

    expect(emitted).toHaveLength(1);
    expect(fixture.componentInstance.selectedProductId()).toBe('');
  });
});
