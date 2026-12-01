import {
  formatAmount,
  formatDateTime,
  formatRelativeTime,
  shortId,
} from './sales-format';

describe('sales formatting', () => {
  it('formats amounts with the currency code', () => {
    expect(formatAmount(1500, 'ARS')).toContain('ARS');
    expect(formatAmount(1500, null)).not.toContain('ARS');
  });

  it('shows a dash when the amount is missing or invalid', () => {
    expect(formatAmount(null, 'ARS')).toBe('—');
    expect(formatAmount(undefined, 'ARS')).toBe('—');
    expect(formatAmount(Number.NaN, 'ARS')).toBe('—');
  });

  it('returns an empty relative time for invalid dates', () => {
    expect(formatRelativeTime('not-a-date')).toBe('');
  });

  it('describes recent events in minutes, hours and days', () => {
    const now = Date.parse('2026-12-01T12:00:00.000Z');
    expect(formatRelativeTime('2026-12-01T12:00:00.000Z', now)).toBe('Ahora');
    expect(formatRelativeTime('2026-12-01T11:58:00.000Z', now)).toBe('Hace 2 min');
    expect(formatRelativeTime('2026-12-01T09:00:00.000Z', now)).toBe('Hace 3 h');
    expect(formatRelativeTime('2026-11-28T12:00:00.000Z', now)).toBe('Hace 3 d');
  });

  it('never returns a negative relative time for future dates', () => {
    const now = Date.parse('2026-12-01T12:00:00.000Z');
    expect(formatRelativeTime('2026-12-01T13:00:00.000Z', now)).toBe('Ahora');
  });

  it('formats a date time and rejects invalid values', () => {
    expect(formatDateTime('not-a-date')).toBe('');
    expect(formatDateTime('2026-12-01T12:00:00.000Z')).not.toBe('');
  });

  it('shortens identifiers to the first eight characters', () => {
    expect(shortId('1234567890')).toBe('12345678');
  });
});
