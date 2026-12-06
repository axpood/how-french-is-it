import { describe, expect, it } from 'vitest';
import datasetJson from '../src/data/dataset.json';
import type { Dataset } from '../src/lib/types';
import { QUIZ_SECTORS, QUIZ_YEAR } from '../src/lib/quiz';

const ds = datasetJson as Dataset;

describe('dataset.json schema', () => {
  it('has exactly the fixed top-level keys', () => {
    expect(Object.keys(ds).sort()).toEqual(['countries', 'meta', 'projectionYears', 'sectors', 'shares', 'years']);
    expect(Object.keys(ds.meta).sort()).toEqual(['downloadedOn', 'edition', 'indicator', 'source', 'units']);
    expect(ds.meta.units).toBe('percent of value added in final demand');
  });

  it('lists countries and sectors with the expected fields', () => {
    for (const c of ds.countries) expect(Object.keys(c).sort()).toEqual(['code', 'name']);
    for (const s of ds.sectors) expect(Object.keys(s).sort()).toEqual(['description', 'id', 'label']);
    expect(ds.countries.slice(0, 3)).toEqual([
      { code: 'FRA', name: 'France' },
      { code: 'NLD', name: 'Netherlands' },
      { code: 'DEU', name: 'Germany' },
    ]);
  });

  it('covers France, the Netherlands and Germany for every sector and year', () => {
    for (const country of ['FRA', 'NLD', 'DEU']) {
      for (const sector of ds.sectors) {
        for (const year of ds.years) {
          expect(ds.shares[country]?.[sector.id]?.[String(year)], `${country} ${sector.id} ${year}`).toBeDefined();
        }
      }
    }
  });

  it('contains the 8 quiz sectors and the quiz year', () => {
    for (const id of QUIZ_SECTORS) expect(ds.sectors.some((s) => s.id === id)).toBe(true);
    expect(ds.years).toContain(QUIZ_YEAR);
    expect(ds.projectionYears).not.toContain(QUIZ_YEAR);
  });
});

describe('dataset.json values', () => {
  const cells = Object.entries(ds.shares).flatMap(([country, bySector]) =>
    Object.entries(bySector).flatMap(([sector, byYear]) =>
      Object.entries(byYear).map(([year, cell]) => ({ country, sector, year, cell })),
    ),
  );

  it('has one cell per country × sector × year', () => {
    expect(cells).toHaveLength(3 * ds.sectors.length * ds.years.length);
  });

  it('every share is a number between 0 and 100', () => {
    for (const { country, sector, year, cell } of cells) {
      for (const [origin, share] of Object.entries(cell)) {
        expect(typeof share, `${country} ${sector} ${year} ${origin}`).toBe('number');
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(100);
      }
    }
  });

  it('the origins of every cell add up to 100 (± 0.5)', () => {
    for (const { country, sector, year, cell } of cells) {
      const sum = Object.values(cell).reduce((s, v) => s + v, 0);
      expect(Math.abs(sum - 100), `${country} ${sector} ${year}: ${sum}`).toBeLessThanOrEqual(0.5);
    }
  });

  it('every origin code is listed in countries', () => {
    const codes = new Set(ds.countries.map((c) => c.code));
    for (const { cell } of cells) for (const origin of Object.keys(cell)) expect(codes.has(origin), origin).toBe(true);
  });

  it('data is not rounded (rounding happens only at display time)', () => {
    const v = ds.shares.FRA.C29['2022'].FRA;
    expect(Number.isInteger(v * 10)).toBe(false);
  });
});

describe('projection years', () => {
  it('flags 2023 and 2024, which are built from extrapolated tables', () => {
    expect(ds.projectionYears).toEqual([2023, 2024]);
  });

  it('projection years are published years, and the latest years of the series', () => {
    for (const y of ds.projectionYears) expect(ds.years).toContain(y);
    const sorted = [...ds.years].sort((a, b) => a - b);
    expect(sorted.slice(-ds.projectionYears.length)).toEqual(ds.projectionYears);
  });

  it('lists the 10 published years in order', () => {
    expect(ds.years).toEqual([1995, 2000, 2005, 2010, 2015, 2020, 2021, 2022, 2023, 2024]);
  });
});
