import { ShopTheme } from '../models/shop';

export const DEFAULT_SHOP_THEME: ShopTheme = {
  headerBackground: '#f8f6f3',
  headerBorder: '#3f3a35',
  primary: '#5b544e',
  accent: '#bd7228',
  componentBorder: '#d9d3cd',
};

export const SHOP_COLOR_KEYS = [
  'headerBackground',
  'headerBorder',
  'primary',
  'accent',
  'componentBorder',
] as const;

export type ShopColorKey = (typeof SHOP_COLOR_KEYS)[number];

export const SHOP_COLOR_PRESETS: Record<ShopColorKey, readonly string[]> = {
  headerBackground: [
    '#f7c6c7',
    '#f9d2b4',
    '#f4e4a6',
    '#d7e8a8',
    '#b7e3c6',
    '#a9dbe6',
    '#b8c8ef',
    '#d0bde8',
    '#e8b9d3',
    '#dfccb8',
  ],
  headerBorder: [
    '#b5838d',
    '#c98b6b',
    '#c9a227',
    '#8aa624',
    '#4f9d8f',
    '#5b8def',
    '#7b6cd9',
    '#a55b9d',
    '#8d7b6a',
    '#556270',
  ],
  primary: [
    '#8c5a5a',
    '#a5633f',
    '#8a7a2f',
    '#4f7a4f',
    '#2f6f73',
    '#3f5f8f',
    '#6a5a8f',
    '#8f5a7a',
    '#5a5a5a',
    '#3f3a35',
  ],
  accent: [
    '#f4a6a6',
    '#f7b267',
    '#f5d76e',
    '#a8d5a2',
    '#7fd1c1',
    '#8bb8f0',
    '#a99cf0',
    '#d59ce8',
    '#f2a6c8',
    '#e8c7a0',
  ],
  componentBorder: [
    '#e6c9c9',
    '#f0d3bd',
    '#eee3b5',
    '#d6e6c3',
    '#c9e6e0',
    '#cbdcf5',
    '#d9d3f0',
    '#ecd3e8',
    '#e3dcd6',
    '#d9d3cd',
  ],
};

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
