export const SALE_EVENT = {
  placed: 'order.placed',
  paid: 'order.paid',
  cancelled: 'order.cancelled',
} as const;

export type SaleEventType = (typeof SALE_EVENT)[keyof typeof SALE_EVENT];

export type SaleEventFilter = 'all' | SaleEventType;

export const SALE_EVENT_FILTERS: readonly SaleEventFilter[] = [
  'all',
  SALE_EVENT.placed,
  SALE_EVENT.paid,
  SALE_EVENT.cancelled,
];

const SALE_EVENT_LABELS: Record<string, string> = {
  [SALE_EVENT.placed]: 'Pedido creado',
  [SALE_EVENT.paid]: 'Pago aprobado',
  [SALE_EVENT.cancelled]: 'Pedido cancelado',
};

export function saleEventLabel(eventType: string): string {
  return SALE_EVENT_LABELS[eventType] ?? eventType;
}
