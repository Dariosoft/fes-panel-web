const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatAmount(total: number | null | undefined, currency: string | null): string {
  if (total === null || total === undefined || Number.isNaN(total)) {
    return '—';
  }
  const amount = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(total);
  return currency ? `${amount} ${currency}` : amount;
}

export function formatRelativeTime(occurredAt: string, now: number = Date.now()): string {
  const time = Date.parse(occurredAt);
  if (Number.isNaN(time)) {
    return '';
  }
  const seconds = Math.max(0, Math.floor((now - time) / 1000));
  if (seconds < 45) {
    return 'Ahora';
  }
  if (seconds < HOUR) {
    return `Hace ${Math.floor(seconds / MINUTE)} min`;
  }
  if (seconds < DAY) {
    return `Hace ${Math.floor(seconds / HOUR)} h`;
  }
  return `Hace ${Math.floor(seconds / DAY)} d`;
}

export function formatDateTime(value: string): string {
  const time = Date.parse(value);
  if (Number.isNaN(time)) {
    return '';
  }
  return new Date(time).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}
