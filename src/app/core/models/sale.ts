import { SaleActionKind, SaleStatus } from '../constants/sale-status';

export interface SaleTotalsByCurrency {
  currency: string;
  total: number;
}

export interface SaleSummary {
  orderId: string;
  number: string;
  createdAt: string;
  status: SaleStatus;
  totalsByCurrency: SaleTotalsByCurrency[];
  itemCount: number;
  buyerName: string;
}

export interface SalePage {
  items: SaleSummary[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface SaleItem {
  id: string;
  productId: string;
  name: string;
  unitPrice: number;
  currency: string;
  quantity: number;
  subtotal: number;
}

export interface SaleTimelineEvent {
  eventType: string;
  occurredAt: string;
  actorRole: string;
}

export type SaleAction = SaleActionKind;

export interface SaleDetail {
  orderId: string;
  number: string;
  createdAt: string;
  status: SaleStatus;
  items: SaleItem[];
  totalsByCurrency: SaleTotalsByCurrency[];
  deliveryAddress: string;
  deliveryNotes: string | null;
  permissions: SaleAction[];
  timeline: SaleTimelineEvent[];
}

export interface SaleQuantityUpdate {
  itemId: string;
  quantity: number;
}

export interface SaleAddedItem {
  productId: string;
  quantity: number;
}

export interface SaleItemsUpdateRequest {
  quantities: SaleQuantityUpdate[];
  removedItemIds: string[];
  addedItems: SaleAddedItem[];
}

export interface SaleDraftItem {
  itemId?: string;
  productId: string;
  name: string;
  unitPrice: number;
  currency: string;
  quantity: number;
}
