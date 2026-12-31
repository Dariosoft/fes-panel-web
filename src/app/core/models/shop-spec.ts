export interface ShopSpec {
  id: string;
  shopId: string;
  whatsappPhone: string | null;
  contactEmail: string | null;
  contactMethod: string | null;
}

export interface ShopSpecUpdate {
  whatsappPhone: string | null;
  contactEmail: string;
  contactMethod: string;
}
