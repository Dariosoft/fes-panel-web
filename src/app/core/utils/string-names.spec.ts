import {
  isBlankName,
  isNameTooLong,
  matchesName,
  namesEqual,
  normalizeName,
  sortByName,
  sortByOrder,
} from './string-names';

interface Label {
  id: string;
  name: string;
}

interface OrderedLabel extends Label {
  order?: number;
}

describe('string-names utilities', () => {
  it('trims outer spaces', () => {
    expect(normalizeName('  Mates  ')).toBe('Mates');
    expect(normalizeName('\tTermos\n')).toBe('Termos');
  });

  it('detects blank names after trimming', () => {
    expect(isBlankName('')).toBe(true);
    expect(isBlankName('   ')).toBe(true);
    expect(isBlankName('Mate')).toBe(false);
  });

  it('detects names longer than the given maximum after trimming', () => {
    expect(isNameTooLong('a'.repeat(30), 30)).toBe(false);
    expect(isNameTooLong(`  ${'a'.repeat(30)}  `, 30)).toBe(false);
    expect(isNameTooLong('a'.repeat(31), 30)).toBe(true);
    expect(isNameTooLong(`  ${'a'.repeat(31)}  `, 30)).toBe(true);
  });

  it('matches names by containment ignoring case and outer spaces', () => {
    expect(matchesName('Mates', 'mat')).toBe(true);
    expect(matchesName('Mates', '  MAT  ')).toBe(true);
    expect(matchesName('  Mates  ', 'ma')).toBe(true);
    expect(matchesName('Mates', 'termo')).toBe(false);
    expect(matchesName('Mates', '')).toBe(true);
    expect(matchesName('Mates', '   ')).toBe(true);
  });

  it('compares names ignoring case and outer spaces', () => {
    expect(namesEqual('  Mates  ', 'MATES')).toBe(true);
    expect(namesEqual('Mates', 'Mates imperiales')).toBe(false);
  });

  it('sorts named items alphabetically ascending ignoring case', () => {
    const labels: Label[] = [
      { id: '1', name: 'Zapatos' },
      { id: '2', name: 'mochila' },
      { id: '3', name: 'Camisa' },
      { id: '4', name: 'bolso' },
    ];

    expect(sortByName(labels).map((label) => label.name)).toEqual([
      'bolso',
      'Camisa',
      'mochila',
      'Zapatos',
    ]);
    expect(labels.map((label) => label.id)).toEqual(['1', '2', '3', '4']);
  });

  it('sorts ordered named items by order and falls back to name', () => {
    const labels: OrderedLabel[] = [
      { id: '1', name: 'Zapatos', order: 2 },
      { id: '2', name: 'mochila', order: 1 },
      { id: '3', name: 'Camisa', order: 1 },
      { id: '4', name: 'bolso' },
    ];

    expect(sortByOrder(labels).map((label) => label.name)).toEqual([
      'Camisa',
      'mochila',
      'Zapatos',
      'bolso',
    ]);
    expect(labels.map((label) => label.id)).toEqual(['1', '2', '3', '4']);
  });
});
