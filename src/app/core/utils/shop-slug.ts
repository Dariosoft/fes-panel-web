function trimHyphens(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value[start] === '-') {
    start += 1;
  }
  while (end > start && value[end - 1] === '-') {
    end -= 1;
  }
  return value.slice(start, end);
}

export function slugifyShopName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

  return trimHyphens(normalized);
}

export function shopPublicPath(slug: string, publicId: string | null): string | null {
  if (slug === '') {
    return null;
  }

  return publicId ? `/shop/${slug}-${publicId}` : `/shop/${slug}`;
}
