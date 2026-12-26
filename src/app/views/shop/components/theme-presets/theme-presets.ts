import { Component, computed, input, output } from '@angular/core';
import { SHOP_COLOR_KEYS, SHOP_THEME_PRESETS, ShopThemePreset } from '../../../../core/constants/shop-theme';
import { ShopTheme } from '../../../../core/models/shop';

@Component({
  selector: 'app-shop-theme-presets',
  standalone: true,
  templateUrl: './theme-presets.html',
})
export class ShopThemePresets {
  readonly current = input.required<ShopTheme>();
  readonly presetSelected = output<ShopTheme>();
  readonly presets = SHOP_THEME_PRESETS;

  readonly selectedPreset = computed(
    () =>
      this.presets.find((preset) =>
        SHOP_COLOR_KEYS.every((key) => preset.theme[key] === this.current()[key]),
      ) ?? null,
  );

  colorsOf(preset: ShopThemePreset): readonly string[] {
    return SHOP_COLOR_KEYS.map((key) => preset.theme[key]);
  }

  select(preset: ShopThemePreset): void {
    this.presetSelected.emit(preset.theme);
  }
}
