import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_SHOP_THEME, SHOP_THEME_PRESETS } from '../../../../core/constants/shop-theme';
import { ShopTheme } from '../../../../core/models/shop';
import { ShopThemePresets } from './theme-presets';

describe('ShopThemePresets', () => {
  let fixture: ComponentFixture<ShopThemePresets>;

  const configure = async (current: ShopTheme = DEFAULT_SHOP_THEME): Promise<void> => {
    fixture.componentRef.setInput('current', current);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [ShopThemePresets] });
    fixture = TestBed.createComponent(ShopThemePresets);
    await configure();
  });

  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];

  it('renders the ten grouped theme presets with their five color swatches', () => {
    expect(buttons()).toHaveLength(SHOP_THEME_PRESETS.length);

    for (const [index, button] of buttons().entries()) {
      const preset = SHOP_THEME_PRESETS[index];
      expect(button.getAttribute('aria-label')).toBe(`Aplicar tema ${preset.name}`);
      expect(button.querySelectorAll('span[style]')).toHaveLength(5);
    }
  });

  it('marks the preset matching the current theme as selected', async () => {
    const preset = SHOP_THEME_PRESETS[1];
    await configure(preset.theme);

    const selected = buttons().find(
      (button) => button.getAttribute('aria-pressed') === 'true',
    );

    expect(selected?.getAttribute('aria-label')).toBe(`Aplicar tema ${preset.name}`);
  });

  it('emits the full preset theme when a preset is selected', () => {
    const received: ShopTheme[] = [];
    fixture.componentInstance.presetSelected.subscribe((theme) => received.push(theme));

    buttons()[1].click();

    expect(received).toEqual([SHOP_THEME_PRESETS[1].theme]);
  });
});
