import { CategoryOrderItem } from './category';

export type PendingCategoryOperationKind = 'persist';

export interface PendingCategoryOperation {
  kind: PendingCategoryOperationKind;
  categories?: CategoryOrderItem[];
}
