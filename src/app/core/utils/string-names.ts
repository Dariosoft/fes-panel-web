export interface Named {
  readonly name: string;
}

export interface OrderedNamed extends Named {
  readonly order?: number;
}

export function normalizeName(name: string): string {
  return name.trim();
}

export function isBlankName(name: string): boolean {
  return normalizeName(name).length === 0;
}

export function isNameTooLong(name: string, maxLength: number): boolean {
  return normalizeName(name).length > maxLength;
}

export function matchesName(name: string, term: string): boolean {
  const normalizedTerm = normalizeName(term).toLowerCase();
  if (normalizedTerm.length === 0) {
    return true;
  }
  return normalizeName(name).toLowerCase().includes(normalizedTerm);
}

export function namesEqual(left: string, right: string): boolean {
  return normalizeName(left).toLowerCase() === normalizeName(right).toLowerCase();
}

function compareNames(left: Named, right: Named): number {
  return normalizeName(left.name).localeCompare(normalizeName(right.name), undefined, {
    sensitivity: 'base',
  });
}

export function sortByName<T extends Named>(items: readonly T[]): T[] {
  return [...items].sort(compareNames);
}

export function sortByOrder<T extends OrderedNamed>(items: readonly T[]): T[] {
  return [...items].sort((left, right) => {
    const leftOrder = left.order ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.order ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }
    return compareNames(left, right);
  });
}
