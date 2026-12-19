export interface ShopTheme {
  headerBackground: string;
  headerBorder: string;
  primary: string;
  accent: string;
  componentBorder: string;
}

export interface Shop {
  name: string;
  description: string | null;
  theme: ShopTheme;
  logoUrl: string | null;
  slug: string;
  publicId: string | null;
}
