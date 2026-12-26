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

export const SHOP_THEME_PRESETS: readonly ShopThemePreset[] = [
  {
    name: 'Cálido neutro',
    theme: {
      headerBackground: '#f8f6f3',
      background: '#3f3a35',
      primary: '#5b544e',
      highlight: '#a85f1f',
      card: '#d9d3cd',
    },
  },
  {
    name: 'Bosque oscuro',
    theme: {
      headerBackground: '#1f332c',
      background: '#14201c',
      primary: '#7fbfa3',
      highlight: '#e0a458',
      card: '#263a33',
    },
  },
  {
    name: 'Océano oscuro',
    theme: {
      headerBackground: '#1b2a3a',
      background: '#111b26',
      primary: '#7fb3d5',
      highlight: '#f0a35e',
      card: '#22384d',
    },
  },
  {
    name: 'Atardecer',
    theme: {
      headerBackground: '#fbefe7',
      background: '#3b2a28',
      primary: '#8f4a32',
      highlight: '#b55a24',
      card: '#f0dfd5',
    },
  },
  {
    name: 'Lavanda oscura',
    theme: {
      headerBackground: '#2d2740',
      background: '#1c1829',
      primary: '#b39ddb',
      highlight: '#f0a6c8',
      card: '#3a3250',
    },
  },
  {
    name: 'Lino claro',
    theme: {
      headerBackground: '#f8f3ea',
      background: '#cfc2ae',
      primary: '#5a4636',
      highlight: '#a95a24',
      card: '#f7f1e8',
    },
  },
  {
    name: 'Arena oscura',
    theme: {
      headerBackground: '#3a3126',
      background: '#241e16',
      primary: '#d4b483',
      highlight: '#6fc2ba',
      card: '#443b2f',
    },
  },
  {
    name: 'Ciruela',
    theme: {
      headerBackground: '#f9edf2',
      background: '#332433',
      primary: '#7d3f5e',
      highlight: '#b06a20',
      card: '#efdde6',
    },
  },
  {
    name: 'Cielo claro',
    theme: {
      headerBackground: '#edf5fb',
      background: '#c5d7e5',
      primary: '#2f5a7a',
      highlight: '#b4532a',
      card: '#f4f9fd',
    },
  },
  {
    name: 'Oliva oscuro',
    theme: {
      headerBackground: '#33311f',
      background: '#1f1e12',
      primary: '#c2b56a',
      highlight: '#e08a5b',
      card: '#3f3d28',
    },
  },
];

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
