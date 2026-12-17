export interface Category {
  id: string;
  name: string;
  order?: number;
  backgroundColor?: string | null;
  borderColor?: string | null;
}

export interface CategoryOrderItem {
  id: string | null;
  name: string;
  order: number;
  backgroundColor: string | null;
  borderColor: string | null;
}
