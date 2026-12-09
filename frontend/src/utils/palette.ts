import { KEYS } from './storage';

// UI palettes. Tokens live in index.css under `[data-palette='<id>']`; the
// default one has no attribute. `swatch` only paints the picker preview.
export const PALETTES = [
  { id: 'dusk', name: 'Сумерки', swatch: ['#141320', '#1d1b2b', '#ffb86b'] },
  { id: 'deep', name: 'Глубина', swatch: ['#0e1620', '#15202c', '#5ccfe6'] },
  { id: 'pine', name: 'Хвоя', swatch: ['#101814', '#16211c', '#b8e07a'] },
  { id: 'cherry', name: 'Вишня', swatch: ['#1a1116', '#24171e', '#ff8fab'] },
  { id: 'graphite', name: 'Графит', swatch: ['#121212', '#1b1b1b', '#ededed'] },
  { id: 'day', name: 'День', swatch: ['#f4f2ee', '#ffffff', '#4f46e5'] },
] as const;

export type PaletteId = (typeof PALETTES)[number]['id'];

const DEFAULT: PaletteId = 'dusk';

// What the page shows now; index.html applies the saved choice on load.
export function currentPalette(): PaletteId {
  const shown = document.documentElement.dataset.palette;
  return PALETTES.some((p) => p.id === shown) ? (shown as PaletteId) : DEFAULT;
}

export function applyPalette(id: PaletteId): void {
  localStorage.setItem(KEYS.palette, id);
  const root = document.documentElement;
  if (id === DEFAULT) delete root.dataset.palette;
  else root.dataset.palette = id;
}
