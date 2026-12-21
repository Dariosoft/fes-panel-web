import { ProductOrigin } from '../constants/product-origin';
import { ProductStage } from '../constants/product-stage';
import { Category } from './category';
import { ImageItem } from './image-item';

export type Currency = 'ARS' | 'USD';

export interface CatalogProduct {
  id: string;
  name: string;
  price: number;
  currency: Currency;
  stock?: number;
  description: string | null;
  category: Category | null;
  stage: ProductStage;
  owned: boolean;
  origin: ProductOrigin;
  images: ImageItem[];
  createdAt: string;
}

export interface EditableProduct {
  id?: string;
  name: string;
  price: number;
  currency: Currency;
  stock?: number;
  description: string | null;
  categoryId?: string;
  categoryName?: string;
  images: ImageItem[];
  removeImageIds?: string[];
}

export interface ServerImageItem {
  id: string;
  url: string;
}

export interface ServerProduct {
  id: string;
  ownerAccountId: string | null;
  name: string;
  price: number;
  currency: CatalogProduct['currency'];
  stock: number | null;
  description: string | null;
  stage: CatalogProduct['stage'];
  category?: Category | null;
  images: ServerImageItem[];
  createdAt: string;
}