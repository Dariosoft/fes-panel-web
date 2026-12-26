import { ShopTheme } from '../models/shop';

export const DEFAULT_SHOP_THEME: ShopTheme = {
  headerBackground: '#f8f6f3',
  background: '#3f3a35',
  primary: '#5b544e',
  highlight: '#bd7228',
  card: '#d9d3cd',
};

export const SHOP_COLOR_KEYS = [
  'headerBackground',
  'background',
  'primary',
  'highlight',
  'card',
] as const;

export type ShopColorKey = (typeof SHOP_COLOR_KEYS)[number];

export interface ShopThemePreset {
  name: string;
  theme: ShopTheme;
}

type ShopThemeDefinition = readonly [
  name: string,
  headerBackground: string,
  background: string,
  primary: string,
  highlight: string,
  card: string,
];

const SHOP_THEME_DEFINITIONS: readonly ShopThemeDefinition[] = [
  ['Cálido neutro', '#f8f6f3', '#3f3a35', '#5b544e', '#a85f1f', '#d9d3cd'],
  ['Bosque oscuro', '#1f332c', '#14201c', '#7fbfa3', '#e0a458', '#263a33'],
  ['Océano oscuro', '#1b2a3a', '#111b26', '#7fb3d5', '#f0a35e', '#22384d'],
  ['Atardecer', '#fbefe7', '#3b2a28', '#8f4a32', '#b55a24', '#f0dfd5'],
  ['Lavanda oscura', '#2d2740', '#1c1829', '#b39ddb', '#f0a6c8', '#3a3250'],
  ['Lino claro', '#f8f3ea', '#cfc2ae', '#5a4636', '#a95a24', '#f7f1e8'],
  ['Arena oscura', '#3a3126', '#241e16', '#d4b483', '#6fc2ba', '#443b2f'],
  ['Ciruela', '#f9edf2', '#332433', '#7d3f5e', '#b06a20', '#efdde6'],
  ['Cielo claro', '#edf5fb', '#c5d7e5', '#2f5a7a', '#b4532a', '#f4f9fd'],
  ['Oliva oscuro', '#33311f', '#1f1e12', '#c2b56a', '#e08a5b', '#3f3d28'],
];

export const SHOP_THEME_PRESETS: readonly ShopThemePreset[] = SHOP_THEME_DEFINITIONS.map(
  ([name, headerBackground, background, primary, highlight, card]) => ({
    name,
    theme: { headerBackground, background, primary, highlight, card },
  }),
);

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
