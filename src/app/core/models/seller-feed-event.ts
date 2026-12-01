export interface SellerFeedEvent {
  eventId: string;
  orderId: string;
  tenantId: string;
  eventType: string;
  occurredAt: string;
  total: number | null;
  currency: string | null;
}
