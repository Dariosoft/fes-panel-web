import {
  READABLE_DARK_TEXT,
  READABLE_LIGHT_TEXT,
  contrastRatio,
  deriveMutedTextColor,
  derivePopupBackground,
  pickReadableText,
  relativeLuminance,
} from './color-contrast';

describe('color-contrast', () => {
  it('computes WCAG relative luminance for black and white', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
  });

  it('computes the maximum 21:1 ratio between black and white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
  });

  it('is symmetric and order independent', () => {
    expect(contrastRatio('#123456', '#abcdef')).toBeCloseTo(
      contrastRatio('#abcdef', '#123456'),
      10,
    );
  });

  it('picks dark text on a light background', () => {
    expect(pickReadableText('#ffffff')).toBe(READABLE_DARK_TEXT);
    expect(contrastRatio('#ffffff', READABLE_DARK_TEXT)).toBeGreaterThanOrEqual(4.5);
  });

  it('picks light text on a dark background', () => {
    expect(pickReadableText('#111111')).toBe(READABLE_LIGHT_TEXT);
    expect(contrastRatio('#111111', READABLE_LIGHT_TEXT)).toBeGreaterThanOrEqual(4.5);
  });

  it('derives a lighter popup background that differs from the base background', () => {
    const popup = derivePopupBackground('#3f3a35');

    expect(popup).not.toBe('#3f3a35');
    expect(relativeLuminance(popup)).toBeGreaterThan(relativeLuminance('#3f3a35'));
  });

  it('keeps popup backgrounds distinct even for very light base backgrounds', () => {
    expect(derivePopupBackground('#ffffff')).not.toBe('#ffffff');
  });

  it('derives muted text that still reaches 4.5:1 contrast on the surface', () => {
    for (const background of ['#ffffff', '#3f3a35', '#bd7228', '#123456']) {
      const muted = deriveMutedTextColor(background);

      expect(contrastRatio(muted, background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('treats invalid hex values deterministically', () => {
    expect(relativeLuminance('not-a-color')).toBe(0);
  });
});
