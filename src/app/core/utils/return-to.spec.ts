import { resolveReturnPath, safePanelPath } from './return-to';

describe('return-to', () => {
  describe('safePanelPath', () => {
    it('accepts safe relative panel paths keeping path, query and hash', () => {
      expect(safePanelPath('/catalog')).toBe('/catalog');
      expect(safePanelPath('/catalog?page=2&size=24#top')).toBe('/catalog?page=2&size=24#top');
      expect(safePanelPath('/shop/mi-tienda')).toBe('/shop/mi-tienda');
      expect(safePanelPath('/')).toBe('/');
    });

    it('rejects protocol-relative and backslash paths', () => {
      expect(safePanelPath('//evil.example/path')).toBeNull();
      expect(safePanelPath('/\\evil.example')).toBeNull();
    });

    it('rejects absolute URLs, empty values and paths without leading slash', () => {
      expect(safePanelPath('https://evil.example/catalog')).toBeNull();
      expect(safePanelPath('catalog')).toBeNull();
      expect(safePanelPath('')).toBeNull();
      expect(safePanelPath('   ')).toBeNull();
      expect(safePanelPath(null)).toBeNull();
      expect(safePanelPath(undefined)).toBeNull();
    });

    it('trims surrounding whitespace before validating', () => {
      expect(safePanelPath('  /categories  ')).toBe('/categories');
    });
  });

  describe('resolveReturnPath', () => {
    it('accepts a safe relative path', () => {
      expect(resolveReturnPath('/catalog?page=1')).toBe('/catalog?page=1');
    });

    it('rejects protocol-relative paths and falls back to the panel root', () => {
      expect(resolveReturnPath('//evil.example/path')).toBe('/');
      expect(resolveReturnPath('//evil.example/path', '/catalog')).toBe('/catalog');
    });

    it('converts an absolute URL of the same origin to a relative path', () => {
      const origin = globalThis.location.origin;

      expect(resolveReturnPath(`${origin}/catalog?page=2#section`)).toBe(
        '/catalog?page=2#section',
      );
    });

    it('rejects an absolute URL from a different origin', () => {
      expect(resolveReturnPath('https://evil.example/catalog')).toBe('/');
      expect(resolveReturnPath('https://evil.example/catalog', '/shop')).toBe('/shop');
    });

    it('falls back to the panel root when the value is absent', () => {
      expect(resolveReturnPath(null)).toBe('/');
      expect(resolveReturnPath(undefined)).toBe('/');
      expect(resolveReturnPath('')).toBe('/');
      expect(resolveReturnPath('catalog')).toBe('/');
    });

    it('sanitizes an unsafe fallback back to the panel root', () => {
      expect(resolveReturnPath(null, '//evil.example')).toBe('/');
      expect(resolveReturnPath('https://evil.example', '//evil.example')).toBe('/');
    });
  });
});
