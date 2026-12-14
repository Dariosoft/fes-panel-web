import {
  Flower2,
  Footprints,
  Headphones,
  Shirt,
  ShoppingBag,
  type LucideIconData,
} from 'lucide-angular';

export interface PreviewCatalogProduct {
  name: string;
  price: string;
  color: string;
  icon: LucideIconData;
}

export interface PreviewProductDetail {
  name: string;
  price: string;
  stock: string;
  description: string;
  color: string;
  icon: LucideIconData;
}

export const CATALOG_SAMPLE_PRODUCTS: readonly PreviewCatalogProduct[] = [
  { name: 'Auriculares inalámbricos', price: '$ 167.560,00', color: '#a0522d', icon: Headphones },
  { name: 'Mochila impermeable', price: '$ 59.701,00', color: '#0f766e', icon: ShoppingBag },
  { name: 'Zapatillas urbanas', price: '$ 73.865,00', color: '#ea580c', icon: Footprints },
  { name: 'Remera básica', price: '$ 40.023,00', color: '#7c3aed', icon: Shirt },
  { name: 'Maceta con planta', price: '$ 27.182,00', color: '#c026d3', icon: Flower2 },
];

export const PRODUCT_DETAIL_SAMPLE: PreviewProductDetail = {
  name: 'Mochila impermeable urbana',
  price: '$ 59.701,00',
  stock: '6 disponibles',
  description:
    'Mochila impermeable urbana. Producto de demostración generado para pruebas del catálogo.',
  color: '#0f766e',
  icon: ShoppingBag,
};
