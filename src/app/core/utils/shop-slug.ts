export function slugifyShopName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function shopPublicPath(slug: string, publicId: string | null): string | null {
  if (slug === '') {
    return null;
  }

  return publicId ? `/shop/${slug}-${publicId}` : `/shop/${slug}`;
}
