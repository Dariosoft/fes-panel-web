import { SaleItemsUpdateRequest } from './sale';

export type PendingSaleOperationKind = 'accept' | 'updateItems' | 'ship';

export interface PendingSaleOperation {
  kind: PendingSaleOperationKind;
  orderId: string;
  input?: SaleItemsUpdateRequest;
}
