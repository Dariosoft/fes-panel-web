export interface ShopTheme {
  headerBackground: string;
  background: string;
  primary: string;
  highlight: string;
  card: string;
}

export interface Shop {
  name: string;
  description: string | null;
  theme: ShopTheme;
  logoUrl: string | null;
  slug: string;
  publicId: string | null;
}
