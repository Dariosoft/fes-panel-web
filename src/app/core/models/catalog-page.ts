export interface CatalogPage<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface CatalogListQuery {
  name?: string;
  page?: number;
  size?: number;
}
