/**
 * One constant visual style per country or group, used on every page.
 * Every fill has a contrast ratio of at least 4.5:1 with white, so white
 * labels can sit on it and the shape stands out from the white card (≥ 3:1).
 * Colour is never the only cue: textures and direct labels are used too.
 */
import type { Dataset } from './types';

export type PatternKind = 'solid' | 'diagonal' | 'dots' | 'cross';

export interface OriginStyle {
  fill: string;
  pattern: PatternKind;
}

/** Fixed styles for the three consumer countries and the two groups. */
export const PINNED_STYLES: Record<string, OriginStyle> = {
  FRA: { fill: '#1D4ED8', pattern: 'solid' },
  NLD: { fill: '#C2410C', pattern: 'solid' },
  DEU: { fill: '#374151', pattern: 'solid' },
  RoEU: { fill: '#64748B', pattern: 'dots' },
  RoW: { fill: '#57534E', pattern: 'diagonal' },
};

/** Palette for partner countries (all ≥ 4.5:1 against white). */
export const PARTNER_PALETTE = [
  '#7E22CE',
  '#B91C1C',
  '#047857',
  '#0E7490',
  '#BE185D',
  '#4D7C0F',
  '#A16207',
  '#9F1239',
  '#065F46',
  '#86198F',
  '#92400E',
  '#155E75',
  '#5B21B6',
  '#9A3412',
  '#3F6212',
] as const;

const PATTERN_CYCLE: PatternKind[] = ['solid', 'cross', 'dots', 'diagonal'];

/**
 * Builds the style map for a dataset. Partners are ranked by how often they
 * appear (ties: alphabetical), so the most common partners get plain fills.
 * The result depends only on the dataset, so it is the same on every page.
 */
export function buildOriginStyles(ds: Dataset): Record<string, OriginStyle> {
  const counts = new Map<string, number>();
  for (const byCountry of Object.values(ds.shares)) {
    for (const bySector of Object.values(byCountry)) {
      for (const cell of Object.values(bySector)) {
        for (const code of Object.keys(cell)) {
          if (PINNED_STYLES[code]) continue;
          counts.set(code, (counts.get(code) ?? 0) + 1);
        }
      }
    }
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([code]) => code);
  const styles: Record<string, OriginStyle> = { ...PINNED_STYLES };
  ranked.forEach((code, i) => {
    styles[code] = {
      fill: PARTNER_PALETTE[i % PARTNER_PALETTE.length],
      pattern: PATTERN_CYCLE[Math.floor(i / PARTNER_PALETTE.length) % PATTERN_CYCLE.length],
    };
  });
  return styles;
}

/** WCAG relative luminance of a #RRGGBB colour. */
export function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Styles for up to three sectors drawn on the same line chart (Over time page).
 * They avoid the three country colours, and each has its own marker shape.
 */
export const SECTOR_SERIES_STYLES = [
  { colour: '#7E22CE', marker: 'circle' },
  { colour: '#0E7490', marker: 'square' },
  { colour: '#A16207', marker: 'triangle' },
] as const;

/** Marker shape of each buying country on line charts (its colour is in PINNED_STYLES). */
export const COUNTRY_MARKERS: Record<string, 'circle' | 'square' | 'triangle'> = {
  FRA: 'circle',
  NLD: 'square',
  DEU: 'triangle',
};
