// @vitest-environment node
import { cpSync, mkdtempSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ES module without type declarations
import { buildAll, buildDataset, CONFIG, DataError, indexOecdCsv, parseCsv, readChecksums, verifyChecksums } from '../scripts/build-data.mjs';

const ROOT = resolve(__dirname, '..');
const csvText = readFileSync(join(ROOT, CONFIG.rawCsv), 'utf8');
const freshIndex = () => indexOecdCsv(csvText);

describe('parseCsv', () => {
  it('handles quotes, commas inside quotes, escaped quotes and CRLF', () => {
    expect(parseCsv('a,"b,c","d ""e"""\r\n1,2,3\r\n')).toEqual([
      ['a', 'b,c', 'd "e"'],
      ['1', '2', '3'],
    ]);
  });
});

describe('build-data is reproducible', () => {
  it('rebuilding from the raw files gives exactly the committed JSON files', async () => {
    const { datasetJson, benchmarksJson } = await buildAll(ROOT);
    expect(datasetJson).toBe(readFileSync(join(ROOT, CONFIG.outDataset), 'utf8'));
    expect(benchmarksJson).toBe(readFileSync(join(ROOT, CONFIG.outBenchmarks), 'utf8'));
  });

  it('two builds give identical output', async () => {
    const a = await buildAll(ROOT);
    const b = await buildAll(ROOT);
    expect(a).toEqual(b);
  });
});

describe('build-data fails with a clear message', () => {
  it('when a value is missing', () => {
    const index = freshIndex();
    index.values.delete('CHN|FRA|C29|2022');
    expect(() => buildDataset(index)).toThrow(DataError);
    expect(() => buildDataset(index)).toThrow('Missing value: source area CHN, demand country FRA, sector C29, year 2022.');
  });

  it('when a raw observation is empty', () => {
    const lines = csvText.split('\r\n');
    // Line 2 is the first observation; blank its OBS_VALUE field (column 21, index 20).
    const fields = parseCsv(lines[1])[0];
    fields[20] = '';
    const quoted = fields.map((f: string) => (/[",]/.test(f) ? `"${f.replace(/"/g, '""')}"` : f)).join(',');
    const broken = [lines[0], quoted, ...lines.slice(2)].join('\r\n');
    expect(() => indexOecdCsv(broken)).toThrow(/Missing value in the OECD file/);
  });

  it('when a share falls below 0 (partition still balanced)', () => {
    const index = freshIndex();
    const world = index.values.get('W|FRA|C29|2022');
    const oldAut = index.values.get('AUT|FRA|C29|2022');
    const newAut = -0.5 * world;
    // Austria (EU, not in the top 5) becomes very negative; the EU total follows it,
    // and a rest-of-world region absorbs the difference so the World total still balances.
    index.values.set('AUT|FRA|C29|2022', newAut);
    index.values.set('EU27_2020|FRA|C29|2022', index.values.get('EU27_2020|FRA|C29|2022') + (newAut - oldAut));
    index.values.set('WXD|FRA|C29|2022', index.values.get('WXD|FRA|C29|2022') - (newAut - oldAut));
    expect(() => buildDataset(index)).toThrow(DataError);
    expect(() => buildDataset(index)).toThrow(/Share out of range \(0–100\) for origin RoEU, FRA, sector C29, 2022/);
  });

  it('when a share rises above 100 (partition still balanced)', () => {
    const index = freshIndex();
    const world = index.values.get('W|FRA|C29|2022');
    const oldWxd = index.values.get('WXD|FRA|C29|2022');
    const oldChn = index.values.get('CHN|FRA|C29|2022');
    // China takes 150 % of the total and a rest-of-world region becomes negative to compensate.
    index.values.set('CHN|FRA|C29|2022', 1.5 * world);
    index.values.set('WXD|FRA|C29|2022', oldWxd - (1.5 * world - oldChn));
    expect(() => buildDataset(index)).toThrow(/Share out of range \(0–100\) for origin CHN, FRA, sector C29, 2022/);
  });

  it('when the origins do not add up to 100 (± 0.5)', () => {
    const index = freshIndex();
    const k = 'USA|FRA|C29|2022';
    const world = index.values.get('W|FRA|C29|2022');
    index.values.set(k, index.values.get(k) + world * 0.01); // +1 point
    expect(() => buildDataset(index)).toThrow(/do not add up to the World total for FRA, sector C29, 2022/);
  });

  it('when the domestic value disagrees with the home country as a source', () => {
    const index = freshIndex();
    index.values.set('D|FRA|C29|2022', index.values.get('D|FRA|C29|2022') + 100);
    expect(() => buildDataset(index)).toThrow(/Domestic value/);
  });

  it('when a raw file has been modified', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hfii-'));
    cpSync(join(ROOT, 'data'), join(dir, 'data'), { recursive: true });
    const target = join(dir, CONFIG.rawCsv);
    chmodSync(target, 0o644);
    writeFileSync(target, `${csvText}\n`);
    expect(() => verifyChecksums(dir)).toThrow(/has been modified/);
  });

  it('reads the checksum table of SOURCES.md', () => {
    const sums = readChecksums(readFileSync(join(ROOT, CONFIG.sourcesMd), 'utf8'));
    expect(Object.keys(sums)).toEqual(expect.arrayContaining(['oecd_tiva2026_fdva_FRA_NLD_DEU.csv', 'insee_ia89_donnees.xlsx']));
  });
});
