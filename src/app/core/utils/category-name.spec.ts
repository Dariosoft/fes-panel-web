import { Category } from '../models/category';
import {
  categoryNamesEqual,
  isBlankCategoryName,
  isCategoryNameTooLong,
  matchesCategoryName,
  normalizeCategoryName,
  sortCategoriesByName,
} from './category-name';

describe('category-name utilities', () => {
  it('trims outer spaces', () => {
    expect(normalizeCategoryName('  Mates  ')).toBe('Mates');
    expect(normalizeCategoryName('\tTermos\n')).toBe('Termos');
  });

  it('detects blank names after trimming', () => {
    expect(isBlankCategoryName('')).toBe(true);
    expect(isBlankCategoryName('   ')).toBe(true);
    expect(isBlankCategoryName('Mate')).toBe(false);
  });

  it('detects names longer than 30 characters after trimming', () => {
    expect(isCategoryNameTooLong('a'.repeat(30))).toBe(false);
    expect(isCategoryNameTooLong(`  ${'a'.repeat(30)}  `)).toBe(false);
    expect(isCategoryNameTooLong('a'.repeat(31))).toBe(true);
    expect(isCategoryNameTooLong(`  ${'a'.repeat(31)}  `)).toBe(true);
  });

  it('matches names by containment ignoring case and outer spaces', () => {
    expect(matchesCategoryName('Mates', 'mat')).toBe(true);
    expect(matchesCategoryName('Mates', '  MAT  ')).toBe(true);
    expect(matchesCategoryName('  Mates  ', 'ma')).toBe(true);
    expect(matchesCategoryName('Mates', 'termo')).toBe(false);
    expect(matchesCategoryName('Mates', '')).toBe(true);
    expect(matchesCategoryName('Mates', '   ')).toBe(true);
  });

  it('compares names ignoring case and outer spaces', () => {
    expect(categoryNamesEqual('  Mates  ', 'MATES')).toBe(true);
    expect(categoryNamesEqual('Mates', 'Mates imperiales')).toBe(false);
  });

  it('sorts categories alphabetically ascending ignoring case', () => {
    const categories: Category[] = [
      { id: '1', name: 'Zapatos' },
      { id: '2', name: 'mochila' },
      { id: '3', name: 'Camisa' },
      { id: '4', name: 'bolso' },
    ];

    expect(sortCategoriesByName(categories).map((category) => category.name)).toEqual([
      'bolso',
      'Camisa',
      'mochila',
      'Zapatos',
    ]);
    expect(categories.map((category) => category.id)).toEqual(['1', '2', '3', '4']);
  });
});
