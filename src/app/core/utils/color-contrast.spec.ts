import {
  READABLE_DARK_TEXT,
  READABLE_LIGHT_TEXT,
  contrastRatio,
  pickBrandColor,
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

  it('uses primary for the brand when it reaches 4.5:1 over the header', () => {
    expect(pickBrandColor('#000000', '#ffffff')).toBe('#000000');
  });

  it('falls back to derived text when primary lacks contrast', () => {
    expect(pickBrandColor('#eeeeee', '#ffffff')).toBe(READABLE_DARK_TEXT);
  });

  it('treats invalid hex values deterministically', () => {
    expect(relativeLuminance('not-a-color')).toBe(0);
  });
});
