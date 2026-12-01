export interface SalesMetric {
  tenantId: string;
  currency: string;
  ordersCount: number;
  totalAmount: number;
  paidOrdersCount: number;
  paidTotalAmount: number;
  updatedAt: string;
}
