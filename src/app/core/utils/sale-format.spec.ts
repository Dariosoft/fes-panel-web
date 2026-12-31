import {
  formatSaleDate,
  formatSaleMoney,
  formatSaleTotals,
  saleDisplayNumber,
} from './sale-format';

describe('sale-format', () => {
  it('formats the sale number with a leading hash and six digits', () => {
    expect(saleDisplayNumber({ number: '123', orderId: 'order-1' })).toBe('#000123');
    expect(saleDisplayNumber({ number: '000456', orderId: 'order-1' })).toBe('#000456');
    expect(saleDisplayNumber({ number: '#789012', orderId: 'order-1' })).toBe('#789012');
  });

  it('falls back to the order id when the number is missing', () => {
    expect(saleDisplayNumber({ number: null, orderId: '42' })).toBe('#000042');
    expect(saleDisplayNumber({ number: '', orderId: 'ABC-9' })).toBe('#ABC-9');
    expect(saleDisplayNumber({})).toBe('#');
  });

  it('formats date and time in Spanish', () => {
    const formatted = formatSaleDate('2026-03-15T14:30:00.000Z');

    expect(formatted).toContain('2026');
    expect(formatted).toMatch(/\d{2}:\d{2}/);
  });

  it('keeps the original value when the date is invalid', () => {
    expect(formatSaleDate('not-a-date')).toBe('not-a-date');
  });

  it('formats money per currency', () => {
    const ars = formatSaleMoney(1500, 'ARS');
    const usd = formatSaleMoney(20, 'USD');

    expect(ars).toContain('1.500');
    expect(usd).toContain('20');
    expect(ars).not.toBe(usd);
  });

  it('falls back to amount and currency for unknown currency codes', () => {
    expect(formatSaleMoney(10, 'INVALID_CODE')).toBe('10 INVALID_CODE');
  });

  it('returns one formatted line per currency without calculating totals', () => {
    const lines = formatSaleTotals([
      { currency: 'ARS', total: 1500 },
      { currency: 'USD', total: 20 },
    ]);

    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(formatSaleMoney(1500, 'ARS'));
    expect(lines[1]).toBe(formatSaleMoney(20, 'USD'));
  });

  it('returns no lines when there are no totals', () => {
    expect(formatSaleTotals([])).toEqual([]);
  });
});
