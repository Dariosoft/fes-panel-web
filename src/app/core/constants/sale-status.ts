export const SALE_STATUS = {
  placed: 'PLACED',
  preparing: 'PREPARING',
  shipped: 'SHIPPED',
  received: 'RECEIVED',
} as const;

export type SaleStatus = (typeof SALE_STATUS)[keyof typeof SALE_STATUS];

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  PLACED: 'Pedido realizado',
  PREPARING: 'En preparación',
  SHIPPED: 'Enviado',
  RECEIVED: 'Recibido',
};

export const SALE_STATUS_TONES = {
  PLACED: 'sky',
  PREPARING: 'amber',
  SHIPPED: 'green',
  RECEIVED: 'black',
} as const;

export type SaleStatusTone = (typeof SALE_STATUS_TONES)[SaleStatus];

export const SALE_STATUS_ORDER = [
  SALE_STATUS.placed,
  SALE_STATUS.preparing,
  SALE_STATUS.shipped,
  SALE_STATUS.received,
] as const;

export const SALE_ACTIONS = {
  accept: 'accept',
  edit: 'edit',
  ship: 'ship',
} as const;

export type SaleActionKind = (typeof SALE_ACTIONS)[keyof typeof SALE_ACTIONS];
