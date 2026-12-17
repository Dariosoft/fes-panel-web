import { CategoryOrderItem } from './category';

export type PendingCategoryOperationKind = 'create' | 'update' | 'delete' | 'saveOrder';

export interface PendingCategoryOperation {
  kind: PendingCategoryOperationKind;
  categoryId?: string;
  name?: string;
  categories?: CategoryOrderItem[];
}
