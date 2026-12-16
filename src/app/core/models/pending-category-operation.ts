export type PendingCategoryOperationKind = 'create' | 'update' | 'delete';

export interface PendingCategoryOperation {
  kind: PendingCategoryOperationKind;
  categoryId?: string;
  name?: string;
}
