import { describe, expect, it } from 'vitest';
import datasetJson from '../src/data/dataset.json';
import type { Dataset } from '../src/lib/types';
import { compareSentence, quizExplanation, timeSentence } from '../src/lib/text';
import { buildOriginStyles, contrastRatio, PARTNER_PALETTE, PINNED_STYLES, SECTOR_SERIES_STYLES } from '../src/lib/colours';
import { formatPercent, formatPoints, joinList } from '../src/lib/format';
import { QUIZ_SECTORS, QUIZ_YEAR } from '../src/lib/quiz';

const ds = datasetJson as Dataset;

describe('generated sentences use dataset values only', () => {
  it('quiz explanation for motor vehicles', () => {
    const [a, b] = quizExplanation(ds, 'FRA', 'C29', 2022);
    expect(a).toBe('In 2022, 23.8% of the value of motor vehicles bought in France was added in France, down from 28.4% in 2015.');
    expect(b).toBe('Of the 76.2% added abroad, the largest parts came from Germany (18.0%), Spain (7.8%) and China (5.5%).');
  });

  it('every quiz sector gets exactly two sentences', () => {
    for (const s of QUIZ_SECTORS) {
      const sentences = quizExplanation(ds, 'FRA', s, QUIZ_YEAR);
      expect(sentences).toHaveLength(2);
      for (const sentence of sentences) expect(sentence.endsWith('.')).toBe(true);
    }
  });

  it('compare sentence names the highest and lowest country', () => {
    expect(compareSentence(ds, 'C29', 2022, ['FRA', 'NLD', 'DEU'])).toBe(
      'Of the value of motor vehicles bought in each country in 2022, the share added in the same country was highest in Germany (52.9%) and lowest in the Netherlands (17.1%). France: 23.8%.',
    );
  });

  it('time sentence flags extrapolated years', () => {
    expect(timeSentence(ds, 'FRA', 'C29', 2024)).toMatch(/extrapolated estimate/);
    expect(timeSentence(ds, 'FRA', 'C29', 2022)).not.toMatch(/extrapolated/);
  });
});

describe('formatting', () => {
  it('rounds only at display time', () => {
    expect(formatPercent(23.75)).toBe('23.8%');
    expect(formatPercent(5)).toBe('5.0%');
    expect(formatPoints(1)).toBe('1.0 point');
    expect(formatPoints(16.24)).toBe('16.2 points');
    expect(joinList(['a', 'b', 'c'])).toBe('a, b and c');
  });
});

describe('country colours', () => {
  const styles = buildOriginStyles(ds);

  it('gives every country and group a style', () => {
    for (const c of ds.countries) expect(styles[c.code], c.code).toBeDefined();
  });

  it('never gives two codes the same colour-and-texture pair', () => {
    const pairs = Object.values(styles).map((s) => `${s.fill}/${s.pattern}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it('is deterministic (same dataset, same styles)', () => {
    expect(buildOriginStyles(ds)).toEqual(styles);
  });

  it('every fill contrasts ≥ 4.5:1 with white (labels) and ≥ 3:1 with the page background', () => {
    const fills = [...PARTNER_PALETTE, ...Object.values(PINNED_STYLES).map((s) => s.fill)];
    for (const f of fills) {
      expect(contrastRatio(f, '#FFFFFF'), f).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(f, '#F7F8FC'), f).toBeGreaterThanOrEqual(3);
    }
  });

  it('sector line colours contrast ≥ 3:1 with white and differ from the country colours', () => {
    for (const s of SECTOR_SERIES_STYLES) {
      expect(contrastRatio(s.colour, '#FFFFFF'), s.colour).toBeGreaterThanOrEqual(3);
      expect(Object.values(PINNED_STYLES).map((p) => p.fill)).not.toContain(s.colour);
    }
    expect(new Set(SECTOR_SERIES_STYLES.map((s) => s.marker)).size).toBe(3);
  });

  it('design tokens meet WCAG AA for text', () => {
    expect(contrastRatio('#17365D', '#F7F8FC')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', '#0F766E')).toBeGreaterThanOrEqual(4.5);
    // The accent is never used for text on a light background:
    expect(contrastRatio('#F2B134', '#F7F8FC')).toBeLessThan(4.5);
  });
});
