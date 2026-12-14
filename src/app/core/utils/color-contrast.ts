export const READABLE_LIGHT_TEXT = '#ffffff';
export const READABLE_DARK_TEXT = '#111111';

const MIN_READABLE_RATIO = 4.5;

function parseHex(hex: string): [number, number, number] {
  const normalized = hex.trim().replace(/^#/, '');
  const expanded =
    normalized.length === 3
      ? normalized
          .split('')
          .map((channel) => `${channel}${channel}`)
          .join('')
      : normalized;

  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return [0, 0, 0];
  }

  return [
    Number.parseInt(expanded.slice(0, 2), 16),
    Number.parseInt(expanded.slice(2, 4), 16),
    Number.parseInt(expanded.slice(4, 6), 16),
  ];
}

function channelLuminance(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

/**
 * WCAG 2.x relative luminance. The same formula is documented so client-web
 * can mirror it exactly for derived text colors (RF-38).
 */
export function relativeLuminance(hex: string): number {
  const [red, green, blue] = parseHex(hex);
  return (
    0.2126 * channelLuminance(red) +
    0.7152 * channelLuminance(green) +
    0.0722 * channelLuminance(blue)
  );
}

export function contrastRatio(hexA: string, hexB: string): number {
  const luminanceA = relativeLuminance(hexA);
  const luminanceB = relativeLuminance(hexB);
  const lighter = Math.max(luminanceA, luminanceB);
  const darker = Math.min(luminanceA, luminanceB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function pickReadableText(backgroundHex: string): string {
  const lightRatio = contrastRatio(backgroundHex, READABLE_LIGHT_TEXT);
  const darkRatio = contrastRatio(backgroundHex, READABLE_DARK_TEXT);
  return darkRatio >= lightRatio ? READABLE_DARK_TEXT : READABLE_LIGHT_TEXT;
}

export function pickBrandColor(primaryHex: string, backgroundHex: string): string {
  return contrastRatio(primaryHex, backgroundHex) >= MIN_READABLE_RATIO
    ? primaryHex
    : pickReadableText(backgroundHex);
}
