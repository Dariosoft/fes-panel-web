import { CATEGORY_NAME_MAX_LENGTH } from '../constants/category-limits';
import { Category } from '../models/category';

export function normalizeCategoryName(name: string): string {
  return name.trim();
}

export function isBlankCategoryName(name: string): boolean {
  return normalizeCategoryName(name).length === 0;
}

export function isCategoryNameTooLong(name: string): boolean {
  return normalizeCategoryName(name).length > CATEGORY_NAME_MAX_LENGTH;
}

export function matchesCategoryName(name: string, term: string): boolean {
  const normalizedTerm = normalizeCategoryName(term).toLowerCase();
  if (normalizedTerm.length === 0) {
    return true;
  }
  return normalizeCategoryName(name).toLowerCase().includes(normalizedTerm);
}

export function categoryNamesEqual(left: string, right: string): boolean {
  return (
    normalizeCategoryName(left).toLowerCase() === normalizeCategoryName(right).toLowerCase()
  );
}

export function sortCategoriesByName(categories: readonly Category[]): Category[] {
  return [...categories].sort((left, right) =>
    normalizeCategoryName(left.name).localeCompare(normalizeCategoryName(right.name), undefined, {
      sensitivity: 'base',
    }),
  );
}

export function sortCategoriesByOrder(categories: readonly Category[]): Category[] {
  return [...categories].sort((left, right) => {
    const leftOrder = left.order ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.order ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }
    return normalizeCategoryName(left.name).localeCompare(normalizeCategoryName(right.name), undefined, {
      sensitivity: 'base',
    });
  });
}
