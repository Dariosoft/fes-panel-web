import { CatalogProduct } from '../models/catalog-product';
import {
  SaleAddedItem,
  SaleDetail,
  SaleDraftItem,
  SaleItem,
  SaleItemsUpdateRequest,
  SaleQuantityUpdate,
} from '../models/sale';

export const SALE_ITEM_ERROR_MESSAGES = {
  invalidQuantity: 'La cantidad debe ser un número entero mayor o igual a 1.',
  emptyOrder: 'El pedido debe tener al menos un ítem.',
  duplicateProduct: 'No podés agregar el mismo producto dos veces.',
} as const;

export interface SaleDraftValidation {
  valid: boolean;
  itemErrors: Record<number, string>;
  duplicates: string[];
  formError: string | null;
}

export function draftFromSaleItems(items: readonly SaleItem[]): SaleDraftItem[] {
  return items.map((item) => ({
    itemId: item.id,
    productId: item.productId,
    name: item.name,
    unitPrice: item.unitPrice,
    currency: item.currency,
    quantity: item.quantity,
  }));
}

export function isValidSaleQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1;
}

export function validateSaleQuantity(quantity: number): string | null {
  return isValidSaleQuantity(quantity) ? null : SALE_ITEM_ERROR_MESSAGES.invalidQuantity;
}

export function canRemoveDraftItem(draft: readonly SaleDraftItem[], index: number): boolean {
  return index >= 0 && index < draft.length && draft.length > 1;
}

export function hasDuplicateProduct(
  draft: readonly SaleDraftItem[],
  productId: string,
): boolean {
  return draft.some((item) => item.productId === productId);
}

export function validateDraft(draft: readonly SaleDraftItem[]): SaleDraftValidation {
  const itemErrors: Record<number, string> = {};
  const duplicates: string[] = [];
  const seenProducts = new Set<string>();

  draft.forEach((item, index) => {
    const quantityError = validateSaleQuantity(item.quantity);
    if (quantityError) {
      itemErrors[index] = quantityError;
    }
    if (seenProducts.has(item.productId)) {
      if (!duplicates.includes(item.productId)) {
        duplicates.push(item.productId);
      }
      itemErrors[index] = SALE_ITEM_ERROR_MESSAGES.duplicateProduct;
    }
    seenProducts.add(item.productId);
  });

  let formError: string | null = null;
  if (draft.length === 0) {
    formError = SALE_ITEM_ERROR_MESSAGES.emptyOrder;
  } else if (duplicates.length > 0) {
    formError = SALE_ITEM_ERROR_MESSAGES.duplicateProduct;
  }

  return {
    valid: Object.keys(itemErrors).length === 0 && formError === null,
    itemErrors,
    duplicates,
    formError,
  };
}

export interface AddProductResult {
  draft: SaleDraftItem[];
  added: boolean;
  message: string | null;
}

export function addProductToDraft(
  draft: readonly SaleDraftItem[],
  product: Pick<CatalogProduct, 'id' | 'name' | 'price' | 'currency'>,
): AddProductResult {
  if (hasDuplicateProduct(draft, product.id)) {
    return {
      draft: [...draft],
      added: false,
      message: SALE_ITEM_ERROR_MESSAGES.duplicateProduct,
    };
  }
  return {
    draft: [
      ...draft,
      {
        productId: product.id,
        name: product.name,
        unitPrice: product.price,
        currency: product.currency,
        quantity: 1,
      },
    ],
    added: true,
    message: null,
  };
}

export function buildSaleItemsUpdateRequest(
  draft: readonly SaleDraftItem[],
  detail: SaleDetail,
): SaleItemsUpdateRequest {
  const draftItemIds = new Set(
    draft
      .map((item) => item.itemId)
      .filter((itemId): itemId is string => itemId !== undefined),
  );

  const quantities: SaleQuantityUpdate[] = draft
    .filter((item): item is SaleDraftItem & { itemId: string } => item.itemId !== undefined)
    .map((item) => ({ itemId: item.itemId, quantity: item.quantity }));

  const removedItemIds = detail.items
    .filter((item) => !draftItemIds.has(item.id))
    .map((item) => item.id);

  const addedItems: SaleAddedItem[] = draft
    .filter((item) => item.itemId === undefined)
    .map((item) => ({ productId: item.productId, quantity: item.quantity }));

  return { quantities, removedItemIds, addedItems };
}

export function hasUnsavedChanges(draft: readonly SaleDraftItem[], detail: SaleDetail): boolean {
  const savedById = new Map(detail.items.map((item) => [item.id, item]));
  const draftExistingIds = new Set<string>();

  for (const item of draft) {
    if (item.itemId === undefined) {
      return true;
    }
    const saved = savedById.get(item.itemId);
    if (!saved || saved.quantity !== item.quantity) {
      return true;
    }
    draftExistingIds.add(item.itemId);
  }

  return detail.items.some((item) => !draftExistingIds.has(item.id));
}
