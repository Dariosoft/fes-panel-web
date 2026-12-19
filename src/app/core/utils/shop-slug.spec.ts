import { shopPublicPath, slugifyShopName } from './shop-slug';

describe('shop-slug', () => {
  describe('slugifyShopName', () => {
    it('lowercases the name and replaces spaces with hyphens', () => {
      expect(slugifyShopName('Mi Tienda Artesanal')).toBe('mi-tienda-artesanal');
    });

    it('removes diacritics', () => {
      expect(slugifyShopName('Panadería Ñandú')).toBe('panaderia-nandu');
    });

    it('replaces symbol sequences with single hyphens', () => {
      expect(slugifyShopName('Mates & Café!!! Premium')).toBe('mates-cafe-premium');
    });

    it('returns an empty string for an empty name', () => {
      expect(slugifyShopName('')).toBe('');
    });

    it('collapses repeated hyphens and trims outer hyphens', () => {
      expect(slugifyShopName('---Mi   Tienda---Artesanal---')).toBe('mi-tienda-artesanal');
    });
  });

  describe('shopPublicPath', () => {
    it('returns null when the slug is empty', () => {
      expect(shopPublicPath('', null)).toBeNull();
      expect(shopPublicPath('', 'ab12')).toBeNull();
    });

    it('returns the slug path when there is no publicId', () => {
      expect(shopPublicPath('mi-tienda', null)).toBe('/shop/mi-tienda');
    });

    it('returns the slug and publicId path when both exist', () => {
      expect(shopPublicPath('mi-tienda', 'ab12')).toBe('/shop/mi-tienda-ab12');
    });
  });
});
