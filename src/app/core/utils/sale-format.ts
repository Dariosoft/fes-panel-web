import { SaleTotalsByCurrency } from '../models/sale';

const SALE_NUMBER_LENGTH = 6;
const SALE_DATE_FORMATTER = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export interface SaleNumberSource {
  number?: string | null;
  orderId?: string | null;
}

export function saleDisplayNumber(order: SaleNumberSource): string {
  const raw = (order.number?.trim() || order.orderId?.trim() || '').replace(/^#/, '');
  if (raw === '') {
    return '#';
  }
  const display = /^\d+$/.test(raw) ? raw.padStart(SALE_NUMBER_LENGTH, '0') : raw;
  return `#${display}`;
}

export function formatSaleDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return SALE_DATE_FORMATTER.format(date);
}

export function formatSaleMoney(total: number, currency: string): string {
  try {
    return new Intl.NumberFormat('es-AR', { style: 'currency', currency }).format(total);
  } catch (error) {
    if (error instanceof RangeError) {
      return `${total} ${currency}`;
    }
    throw error;
  }
}

export function formatSaleTotals(totals: readonly SaleTotalsByCurrency[]): string[] {
  return totals.map((entry) => formatSaleMoney(entry.total, entry.currency));
}
