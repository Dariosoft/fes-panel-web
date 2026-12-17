export interface Category {
  id: string;
  name: string;
  order?: number;
}

export interface CategoryOrderItem {
  id: string | null;
  name: string;
  order: number;
}
