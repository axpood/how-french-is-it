// @vitest-environment node
/**
 * Cross-check of two TiVA-based figures against an official INSEE publication.
 * The INSEE values are read directly from the raw file data/raw/insee_ia89_donnees.xlsx.
 */
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import datasetJson from '../src/data/dataset.json';
import benchmarksJson from '../src/data/benchmarks.json';
import type { Dataset } from '../src/lib/types';
import { getShare } from '../src/lib/data';
// @ts-expect-error -- plain ES module without type declarations
import { buildBenchmarks, CONFIG } from '../scripts/build-data.mjs';

const ds = datasetJson as Dataset;
/** Maximum accepted gap, in percentage points (different tables and methods; see docs/DATA_AUDIT.md). */
const TOLERANCE = 3;

describe('cross-check with INSEE, Insee Analyses n° 89 (2023)', async () => {
  const fromRaw = await buildBenchmarks(resolve(__dirname, '..', CONFIG.inseeXlsx));
  const byId = Object.fromEntries(fromRaw.items.map((i: { id: string; value: number }) => [i.id, i]));

  it('reads the official values from the raw INSEE file', () => {
    expect(byId['all-2015'].value).toBe(78.5);
    expect(byId['manufacturing-2015'].value).toBe(39.9);
    expect(byId['all-2019'].value).toBe(77.9);
    expect(byId['manufacturing-2019'].value).toBe(37.8);
  });

  it('benchmarks.json matches the raw file', () => {
    expect(benchmarksJson.items).toEqual(fromRaw.items);
  });

  it(`figure 1 — France, all goods and services, 2015: TiVA within ±${TOLERANCE} points of INSEE`, () => {
    const tiva = getShare(ds, 'FRA', '_T', 2015);
    expect(tiva).toBeCloseTo(76.2, 1);
    expect(Math.abs(tiva - byId['all-2015'].value)).toBeLessThanOrEqual(TOLERANCE);
  });

  it(`figure 2 — France, manufactured goods, 2015: TiVA within ±${TOLERANCE} points of INSEE`, () => {
    const tiva = getShare(ds, 'FRA', 'C', 2015);
    expect(tiva).toBeCloseTo(39.2, 1);
    expect(Math.abs(tiva - byId['manufacturing-2015'].value)).toBeLessThanOrEqual(TOLERANCE);
  });

  it('the INSEE 2019 values fall within ±3 points of the TiVA 2015–2020 range', () => {
    const all = [getShare(ds, 'FRA', '_T', 2015), getShare(ds, 'FRA', '_T', 2020)];
    const manuf = [getShare(ds, 'FRA', 'C', 2015), getShare(ds, 'FRA', 'C', 2020)];
    expect(byId['all-2019'].value).toBeGreaterThanOrEqual(Math.min(...all) - TOLERANCE);
    expect(byId['all-2019'].value).toBeLessThanOrEqual(Math.max(...all) + TOLERANCE);
    expect(byId['manufacturing-2019'].value).toBeGreaterThanOrEqual(Math.min(...manuf) - TOLERANCE);
    expect(byId['manufacturing-2019'].value).toBeLessThanOrEqual(Math.max(...manuf) + TOLERANCE);
  });
});
