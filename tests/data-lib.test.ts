// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import datasetJson from '../src/data/dataset.json';
import type { Dataset } from '../src/lib/types';
import {
  compareCountries,
  createDataApi,
  DataLookupError,
  getOrigins,
  getSeries,
  getShare,
  getTopPartners,
} from '../src/lib/data';
// @ts-expect-error -- plain ES module without type declarations
import { CONFIG, indexOecdCsv } from '../scripts/build-data.mjs';

const ds = datasetJson as Dataset;
const api = createDataApi(ds);

describe('getShare', () => {
  it('returns the domestic share', () => {
    expect(api.getShare('FRA', 'C29', 2022)).toBeCloseTo(23.75, 1);
    expect(getShare(ds, 'DEU', 'C29', 2022)).toBeCloseTo(52.9, 1);
  });

  it('throws a clear error when data is missing', () => {
    expect(() => api.getShare('ESP', 'C29', 2022)).toThrow(DataLookupError);
    expect(() => api.getShare('ESP', 'C29', 2022)).toThrow('No data for country "ESP".');
    expect(() => api.getShare('FRA', 'XX', 2022)).toThrow('No data for sector "XX" in FRA.');
    expect(() => api.getShare('FRA', 'C29', 2019)).toThrow('No data for FRA, sector "C29", year 2019.');
  });

  it('throws when the domestic value itself is missing', () => {
    const broken: Dataset = structuredClone(ds);
    delete broken.shares.FRA.C29['2022'].FRA;
    expect(() => getShare(broken, 'FRA', 'C29', 2022)).toThrow(/Missing domestic share/);
  });
});

describe('getOrigins', () => {
  const origins = api.getOrigins('FRA', 'C29', 2022);

  it('lists domestic, 5 partners, Rest of the EU, Rest of the world, in that order', () => {
    expect(origins).toHaveLength(8);
    expect(origins.map((o) => o.kind)).toEqual(['domestic', 'partner', 'partner', 'partner', 'partner', 'partner', 'group', 'group']);
    expect(origins[0].code).toBe('FRA');
    expect(origins.slice(-2).map((o) => o.code)).toEqual(['RoEU', 'RoW']);
  });

  it('orders partners from largest to smallest and uses dataset names', () => {
    const partners = origins.filter((o) => o.kind === 'partner');
    for (let i = 1; i < partners.length; i += 1) expect(partners[i - 1].share).toBeGreaterThanOrEqual(partners[i].share);
    expect(partners[0]).toMatchObject({ code: 'DEU', name: 'Germany' });
    expect(api.getTopPartners('FRA', 'C26', 2022)[0]).toMatchObject({ code: 'CHN', name: 'China' });
  });

  it('adds up to 100 (± 0.5)', () => {
    const sum = origins.reduce((s, o) => s + o.share, 0);
    expect(Math.abs(sum - 100)).toBeLessThanOrEqual(0.5);
  });

  it('throws on unknown cells', () => {
    expect(() => getOrigins(ds, 'FRA', 'C29', 1999)).toThrow(DataLookupError);
  });
});

describe('getSeries', () => {
  it('returns every published year in order, with projections flagged', () => {
    const series = getSeries(ds, 'FRA', 'C29');
    expect(series.map((p) => p.year)).toEqual(ds.years);
    expect(series.filter((p) => p.projection).map((p) => p.year)).toEqual([2023, 2024]);
    expect(series.find((p) => p.year === 2022)?.projection).toBe(false);
  });
});

describe('compareCountries', () => {
  it('returns the domestic share of each country, in the order requested', () => {
    const rows = compareCountries(ds, 'C29', 2022, ['FRA', 'NLD', 'DEU']);
    expect(rows.map((r) => r.code)).toEqual(['FRA', 'NLD', 'DEU']);
    expect(rows.map((r) => r.name)).toEqual(['France', 'Netherlands', 'Germany']);
    expect(rows[1].share).toBeCloseTo(17.1, 1);
  });
});

describe('country grouping rules (recomputed from the raw OECD file)', () => {
  const index = indexOecdCsv(readFileSync(resolve(__dirname, '../data/raw/oecd_tiva2026_fdva_FRA_NLD_DEU.csv'), 'utf8'));
  const raw = (src: string, fd: string, sector: string, year: number) => index.values.get([src, fd, sector, String(year)].join('|')) as number;
  const eu = new Set<string>(CONFIG.euMembers);
  const economies = [...index.areaNames.keys()].filter(
    (a: string) => !CONFIG.aggregates.includes(a) && !CONFIG.rowRegions.includes(a),
  ) as string[];

  const cases: Array<[string, string, number]> = [
    ['FRA', 'C29', 2022],
    ['FRA', 'C13T15', 1995],
    ['NLD', 'C26', 2015],
    ['DEU', 'D', 2024],
    ['DEU', '_T', 2010],
  ];

  it.each(cases)('%s %s %i: top 5 partners are the 5 largest other economies', (country, sector, year) => {
    const world = raw('W', country, sector, year);
    const expected = economies
      .filter((e) => e !== country)
      .map((e) => ({ code: e, share: (100 * raw(e, country, sector, year)) / world }))
      .sort((a, b) => b.share - a.share)
      .slice(0, 5);
    const actual = getTopPartners(ds, country, sector, year);
    expect(actual.map((a) => a.code)).toEqual(expected.map((e) => e.code));
    actual.forEach((a, i) => expect(a.share).toBeCloseTo(expected[i].share, 9));
  });

  it.each(cases)('%s %s %i: Rest of the EU = EU27 minus the home country minus EU members in the top 5', (country, sector, year) => {
    const world = raw('W', country, sector, year);
    const top = getTopPartners(ds, country, sector, year);
    const topEu = top.filter((t) => eu.has(t.code)).map((t) => t.code);
    const expected = economies
      .filter((e) => eu.has(e) && e !== country && !topEu.includes(e))
      .reduce((s, e) => s + raw(e, country, sector, year), 0);
    expect(ds.shares[country][sector][String(year)].RoEU).toBeCloseTo((100 * expected) / world, 3);
  });

  it.each(cases)('%s %s %i: Rest of the world = all remaining economies and regions', (country, sector, year) => {
    const world = raw('W', country, sector, year);
    const top = getTopPartners(ds, country, sector, year).map((t) => t.code);
    const nonEuRest = economies
      .filter((e) => !eu.has(e) && e !== country && !top.includes(e))
      .reduce((s, e) => s + raw(e, country, sector, year), 0);
    const regions = CONFIG.rowRegions.reduce((s: number, r: string) => s + raw(r, country, sector, year), 0);
    expect(ds.shares[country][sector][String(year)].RoW).toBeCloseTo((100 * (nonEuRest + regions)) / world, 3);
  });
});
