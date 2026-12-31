import { SaleDetail, SaleDraftItem, SaleItem } from '../models/sale';
import {
  SALE_ITEM_ERROR_MESSAGES,
  addProductToDraft,
  buildSaleItemsUpdateRequest,
  canRemoveDraftItem,
  draftFromSaleItems,
  hasDuplicateProduct,
  hasUnsavedChanges,
  validateDraft,
  validateSaleQuantity,
} from './sale-items';

describe('sale-items', () => {
  const items: SaleItem[] = [
    {
      id: 'item-1',
      productId: 'product-1',
      name: 'Mate',
      unitPrice: 1500,
      currency: 'ARS',
      quantity: 2,
      subtotal: 3000,
    },
    {
      id: 'item-2',
      productId: 'product-2',
      name: 'Termo',
      unitPrice: 25,
      currency: 'USD',
      quantity: 1,
      subtotal: 25,
    },
  ];

  const detail: SaleDetail = {
    orderId: 'order-1',
    number: '000123',
    createdAt: '2026-03-15T14:30:00.000Z',
    status: 'PREPARING',
    items,
    totalsByCurrency: [
      { currency: 'ARS', total: 3000 },
      { currency: 'USD', total: 25 },
    ],
    deliveryAddress: 'Calle 123',
    deliveryNotes: null,
    permissions: ['edit', 'ship'],
    timeline: [],
  };

  const draft = (): SaleDraftItem[] => draftFromSaleItems(items);

  it('normalizes the editable draft from the saved items preserving mixed currencies', () => {
    const result = draftFromSaleItems(items);

    expect(result).toEqual([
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
    ]);
  });

  it('validates integer quantities greater than or equal to 1', () => {
    expect(validateSaleQuantity(1)).toBeNull();
    expect(validateSaleQuantity(5)).toBeNull();
    expect(validateSaleQuantity(0)).toBe(SALE_ITEM_ERROR_MESSAGES.invalidQuantity);
    expect(validateSaleQuantity(-1)).toBe(SALE_ITEM_ERROR_MESSAGES.invalidQuantity);
    expect(validateSaleQuantity(1.5)).toBe(SALE_ITEM_ERROR_MESSAGES.invalidQuantity);
    expect(validateSaleQuantity(Number.NaN)).toBe(SALE_ITEM_ERROR_MESSAGES.invalidQuantity);
  });

  it('accepts a valid draft with mixed currencies', () => {
    expect(validateDraft(draft()).valid).toBe(true);
  });

  it('reports invalid quantities by index', () => {
    const edited = draft();
    edited[0] = { ...edited[0], quantity: 0 };

    const validation = validateDraft(edited);

    expect(validation.valid).toBe(false);
    expect(validation.itemErrors[0]).toBe(SALE_ITEM_ERROR_MESSAGES.invalidQuantity);
  });

  it('prevents leaving the order without items', () => {
    const validation = validateDraft([]);

    expect(validation.valid).toBe(false);
    expect(validation.formError).toBe(SALE_ITEM_ERROR_MESSAGES.emptyOrder);
  });

  it('blocks removing the last remaining item', () => {
    const single = draft().slice(0, 1);

    expect(canRemoveDraftItem(single, 0)).toBe(false);
    expect(canRemoveDraftItem(draft(), 0)).toBe(true);
    expect(canRemoveDraftItem(draft(), 5)).toBe(false);
  });

  it('detects duplicate products', () => {
    const edited = draft();
    edited.push({
      productId: 'product-1',
      name: 'Mate',
      unitPrice: 1500,
      currency: 'ARS',
      quantity: 1,
    });

    expect(hasDuplicateProduct(edited, 'product-1')).toBe(true);
    expect(validateDraft(edited).valid).toBe(false);
    expect(validateDraft(edited).formError).toBe(SALE_ITEM_ERROR_MESSAGES.duplicateProduct);
    expect(validateDraft(edited).duplicates).toEqual(['product-1']);
  });

  it('blocks adding a duplicate product from the catalog', () => {
    const result = addProductToDraft(draft(), {
      id: 'product-1',
      name: 'Mate',
      price: 1500,
      currency: 'ARS',
    });

    expect(result.added).toBe(false);
    expect(result.message).toBe(SALE_ITEM_ERROR_MESSAGES.duplicateProduct);
    expect(result.draft).toHaveLength(2);
  });

  it('adds a new catalog product with quantity 1 and its read-only price', () => {
    const result = addProductToDraft(draft(), {
      id: 'product-3',
      name: 'Yerba',
      price: 900,
      currency: 'ARS',
    });

    expect(result.added).toBe(true);
    expect(result.message).toBeNull();
    expect(result.draft[2]).toEqual({
      productId: 'product-3',
      name: 'Yerba',
      unitPrice: 900,
      currency: 'ARS',
      quantity: 1,
    });
  });

  it('builds the update payload without prices', () => {
    const edited = draft().map((item) =>
      item.itemId === 'item-1' ? { ...item, quantity: 4 } : item,
    );
    const payload = buildSaleItemsUpdateRequest(
      [
        edited[0],
        {
          productId: 'product-3',
          name: 'Yerba',
          unitPrice: 900,
          currency: 'ARS',
          quantity: 2,
        },
      ],
      detail,
    );

    expect(payload).toEqual({
      quantities: [{ itemId: 'item-1', quantity: 4 }],
      removedItemIds: ['item-2'],
      addedItems: [{ productId: 'product-3', quantity: 2 }],
    });
    expect(JSON.stringify(payload)).not.toContain('unitPrice');
    expect(JSON.stringify(payload)).not.toContain('price');
  });

  it('detects unsaved quantity, add and remove changes', () => {
    expect(hasUnsavedChanges(draft(), detail)).toBe(false);

    const quantityChanged = draft();
    quantityChanged[0] = { ...quantityChanged[0], quantity: 3 };
    expect(hasUnsavedChanges(quantityChanged, detail)).toBe(true);

    const removed = draft().slice(0, 1);
    expect(hasUnsavedChanges(removed, detail)).toBe(true);

    const added = [
      ...draft(),
      {
        productId: 'product-3',
        name: 'Yerba',
        unitPrice: 900,
        currency: 'ARS',
        quantity: 1,
      },
    ];
    expect(hasUnsavedChanges(added, detail)).toBe(true);
  });
});
