#!/usr/bin/env node
/**
 * build-data.mjs
 *
 * Reads the raw files in data/raw/, validates them and writes:
 *   - src/data/dataset.json    (the dataset used by the site; fixed schema)
 *   - src/data/benchmarks.json (official INSEE figures used for the cross-check)
 *
 * Usage:
 *   node scripts/build-data.mjs           build and write the JSON files
 *   node scripts/build-data.mjs --check   build in memory and fail if the committed
 *                                          JSON files differ (reproducibility check)
 *
 * The script is deterministic: the same raw files always give byte-identical output.
 * It stops with a clear message when a value is missing, a share is outside 0–100,
 * or the origins of one cell do not add up to 100 (± 0.5 percentage point).
 * No rounding is applied to the data: rounding only happens in the user interface.
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export const CONFIG = {
  rawCsv: 'data/raw/oecd_tiva2026_fdva_FRA_NLD_DEU.csv',
  inseeXlsx: 'data/raw/insee_ia89_donnees.xlsx',
  sourcesMd: 'data/raw/SOURCES.md',
  outDataset: 'src/data/dataset.json',
  outBenchmarks: 'src/data/benchmarks.json',

  meta: {
    source: 'OECD, Trade in Value Added (TiVA) database',
    edition: 'TiVA 2026 edition (dataflow OECD.STI.PIE:DSD_TIVA_FDVA@DF_FDVA, version 1.2)',
    indicator: 'FDVA – Origin of value added in final demand',
    downloadedOn: '2026-12-05',
    units: 'percent of value added in final demand',
  },

  /** Countries whose final demand is analysed. */
  consumers: ['FRA', 'NLD', 'DEU'],

  /**
   * Sectors, in display order. `id` is the OECD final-demand activity code.
   * `label` is our short British-English name; the description is taken
   * from the OECD label in the raw file.
   */
  sectors: [
    { id: 'C26', label: 'Computers and electronics' },
    { id: 'C13T15', label: 'Textiles, clothing and leather' },
    { id: 'C29', label: 'Motor vehicles' },
    { id: 'C21', label: 'Pharmaceuticals' },
    { id: 'D', label: 'Electricity and gas' },
    { id: 'C10T12', label: 'Food, drinks and tobacco' },
    { id: 'I', label: 'Hotels and restaurants' },
    { id: 'F', label: 'Construction' },
    { id: 'C19', label: 'Refined petroleum products' },
    { id: 'Q', label: 'Health and social care' },
    { id: 'C', label: 'All manufactured goods' },
    { id: 'GTT', label: 'All services' },
    { id: '_T', label: 'All goods and services' },
  ],

  expectedYears: [1995, 2000, 2005, 2010, 2015, 2020, 2021, 2022, 2023, 2024],

  /**
   * Years built from extrapolated input-output tables. The TiVA 2026 guide
   * (Annex A, p. 43) warns that estimates for the most recent years rely on
   * extrapolated supply-use tables; the previous ICIO edition stopped in 2022.
   * See docs/METHOD_NOTES.md.
   */
  projectionYears: [2023, 2024],

  topPartners: 5,

  /** European Union, composition since 1 February 2020 (applied to all years). */
  euMembers: [
    'AUT', 'BEL', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK', 'EST', 'FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL',
    'ITA', 'LVA', 'LTU', 'LUX', 'MLT', 'NLD', 'POL', 'PRT', 'ROU', 'SVK', 'SVN', 'ESP', 'SWE',
  ],

  /** The 13 "Rest of the World" regions of TiVA 2026 (they complete the partition). */
  rowRegions: ['A2_X', 'A7_X', 'A9_X', 'F4_X', 'F6_X', 'S2_X', 'S3_X', 'S4_X', 'S7_X', 'S8_X', 'E_O', 'O_O', 'WXD'],

  /** Aggregates: never added to the partition. */
  aggregates: [
    'W', 'D', 'OECD', 'WXOECD', 'APEC', 'ASEAN', 'EU27_2020', 'EU28', 'EU15', 'EU28XEU15', 'EA21', 'G20',
    'NAFTA', 'MERCOSUR', 'A', 'A2', 'A9', 'E', 'F', 'F4', 'F6', 'O', 'S', 'S2', 'S3', 'S4', 'S7', 'S8',
  ],

  expectedEconomies: 83,

  /** Maximum allowed gap, in percentage points, for any "adds up to 100" check. */
  sumTolerance: 0.5,

  groups: {
    restOfEU: { code: 'RoEU', name: 'Rest of the EU' },
    restOfWorld: { code: 'RoW', name: 'Rest of the world' },
  },

  /** Short display names for consumers (OECD names are used for all other areas). */
  consumerNames: { FRA: 'France', NLD: 'Netherlands', DEU: 'Germany' },

  benchmarks: {
    source: 'INSEE, Insee Analyses n° 89 (30 October 2023), "Produire en France plutôt qu’à l’étranger, quelles conséquences ?"',
    url: 'https://www.insee.fr/fr/statistiques/7702892',
    file: 'data/raw/insee_ia89_donnees.xlsx',
    definition: 'Domestic value-added content of French domestic final demand ("made in France").',
    tables: 'WIOD long-run tables (University of Groningen) and Eurostat FIGARO 2022',
    items: [
      { id: 'all-2015', sheet: 'Figure 2', column: 'France', year: 2015, label: 'All industries', compare: { country: 'FRA', sector: '_T', year: 2015 } },
      { id: 'manufacturing-2015', sheet: 'Figure 1', column: 'Industrie', year: 2015, label: 'Manufacturing ("industrie")', compare: { country: 'FRA', sector: 'C', year: 2015 } },
      { id: 'all-2019', sheet: 'Figure 2', column: 'France', year: 2019, label: 'All industries', compare: null },
      { id: 'manufacturing-2019', sheet: 'Figure 1', column: 'Industrie', year: 2019, label: 'Manufacturing ("industrie")', compare: null },
    ],
  },
};

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class DataError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DataError';
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Minimal RFC 4180 CSV parser (quotes, escaped quotes, CRLF). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

/** Reads the checksum table of data/raw/SOURCES.md. */
export function readChecksums(markdown) {
  const out = {};
  const re = /^\|\s*`([^`]+)`\s*\|\s*`([0-9a-f]{64})`\s*\|/gm;
  let m;
  while ((m = re.exec(markdown)) !== null) out[m[1]] = m[2];
  return out;
}

const key = (...parts) => parts.join('|');

// ---------------------------------------------------------------------------
// Step 1: parse and index the OECD file
// ---------------------------------------------------------------------------

/**
 * Turns the OECD CSV text into an index of observations.
 * @returns {{ values: Map<string, number>, areaNames: Map<string,string>, activityNames: Map<string,string> }}
 */
export function indexOecdCsv(csvText) {
  const rows = parseCsv(csvText);
  if (rows.length < 2) throw new DataError('The OECD file is empty.');
  const header = rows[0];
  const col = (name) => {
    const i = header.indexOf(name);
    if (i === -1) throw new DataError(`Column "${name}" is missing from the OECD file.`);
    return i;
  };
  const c = {
    measure: col('MEASURE'),
    src: col('VALUE_ADDED_SOURCE_AREA'),
    srcAct: col('VALUE_ADDED_SOURCE_ACTIVITY'),
    fd: col('FINAL_DEMAND_AREA'),
    fdAct: col('FINAL_DEMAND_ACTIVITY'),
    unit: col('UNIT_MEASURE'),
    freq: col('FREQ'),
    time: col('TIME_PERIOD'),
    value: col('OBS_VALUE'),
    mult: col('UNIT_MULT'),
  };
  const values = new Map();
  const areaNames = new Map();
  const activityNames = new Map();

  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    if (r.length !== header.length) {
      throw new DataError(`Line ${line} of the OECD file has ${r.length} fields instead of ${header.length}.`);
    }
    if (r[c.measure] !== 'FDVA') throw new DataError(`Line ${line}: unexpected measure "${r[c.measure]}" (expected FDVA).`);
    if (r[c.unit] !== 'USD') throw new DataError(`Line ${line}: unexpected unit "${r[c.unit]}" (expected USD).`);
    if (r[c.mult] !== '6') throw new DataError(`Line ${line}: unexpected unit multiplier "${r[c.mult]}" (expected 6).`);
    if (r[c.freq] !== 'A') throw new DataError(`Line ${line}: unexpected frequency "${r[c.freq]}" (expected A).`);
    if (r[c.srcAct] !== '_T') throw new DataError(`Line ${line}: unexpected source activity "${r[c.srcAct]}" (expected _T).`);

    const k = key(r[c.src], r[c.fd], r[c.fdAct], r[c.time]);
    if (values.has(k)) throw new DataError(`Duplicate observation in the OECD file: ${k}.`);
    const raw = r[c.value].trim();
    if (raw === '') {
      throw new DataError(
        `Missing value in the OECD file: source area ${r[c.src]}, demand country ${r[c.fd]}, sector ${r[c.fdAct]}, year ${r[c.time]} (line ${line}).`,
      );
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) throw new DataError(`Line ${line}: "${raw}" is not a number.`);
    values.set(k, num);
    areaNames.set(r[c.src], r[c.src + 1]);
    activityNames.set(r[c.fdAct], r[c.fdAct + 1]);
  });

  return { values, areaNames, activityNames };
}

// ---------------------------------------------------------------------------
// Step 2: build the dataset
// ---------------------------------------------------------------------------

export function buildDataset(index, config = CONFIG) {
  const { values, areaNames, activityNames } = index;
  const get = (src, fd, sector, year) => {
    const v = values.get(key(src, fd, sector, String(year)));
    if (v === undefined) {
      throw new DataError(
        `Missing value: source area ${src}, demand country ${fd}, sector ${sector}, year ${year}. Check the download filters in data/raw/SOURCES.md.`,
      );
    }
    return v;
  };

  // Classify source areas.
  const aggregates = new Set(config.aggregates);
  const rowRegions = new Set(config.rowRegions);
  const allAreas = [...areaNames.keys()];
  const economies = allAreas.filter((a) => !aggregates.has(a) && !rowRegions.has(a)).sort();
  for (const region of config.rowRegions) {
    if (!areaNames.has(region)) throw new DataError(`Rest-of-world region ${region} is missing from the OECD file.`);
  }
  if (economies.length !== config.expectedEconomies) {
    throw new DataError(
      `Expected ${config.expectedEconomies} economies in the OECD file, found ${economies.length}. The TiVA area list may have changed: update CONFIG.`,
    );
  }
  const eu = new Set(config.euMembers);
  for (const m of config.euMembers) {
    if (!economies.includes(m)) throw new DataError(`EU member ${m} is not among the economies of the OECD file.`);
  }

  // Years present.
  const yearsFound = new Set();
  for (const k of values.keys()) yearsFound.add(Number(k.split('|')[3]));
  const years = [...yearsFound].sort((a, b) => a - b);
  if (JSON.stringify(years) !== JSON.stringify(config.expectedYears)) {
    throw new DataError(`Years in the OECD file (${years.join(', ')}) differ from the expected years (${config.expectedYears.join(', ')}).`);
  }
  for (const p of config.projectionYears) {
    if (!years.includes(p)) throw new DataError(`Projection year ${p} is not in the data.`);
  }

  const shares = {};
  const usedOrigins = new Set();
  const tol = config.sumTolerance;

  for (const consumer of config.consumers) {
    shares[consumer] = {};
    for (const sector of config.sectors) {
      shares[consumer][sector.id] = {};
      for (const year of years) {
        const where = `${consumer}, sector ${sector.id}, ${year}`;
        const world = get('W', consumer, sector.id, year);
        if (!(world > 0)) throw new DataError(`Total value added (World) is not positive for ${where}: ${world}.`);
        const domestic = get('D', consumer, sector.id, year);
        const self = get(consumer, consumer, sector.id, year);
        if (Math.abs(self - domestic) > 1e-6 * Math.max(1, Math.abs(world))) {
          throw new DataError(`Domestic value (D = ${domestic}) differs from ${consumer} as a source (${self}) for ${where}.`);
        }

        // Partition check: domestic + all other economies + 13 RoW regions = World.
        const partners = economies.filter((e) => e !== consumer);
        let partition = domestic;
        for (const e of partners) partition += get(e, consumer, sector.id, year);
        for (const r of config.rowRegions) partition += get(r, consumer, sector.id, year);
        const partitionGap = (100 * (partition - world)) / world;
        if (Math.abs(partitionGap) > tol) {
          throw new DataError(
            `The origins of value added do not add up to the World total for ${where}: gap of ${partitionGap.toFixed(3)} points (limit ±${tol}).`,
          );
        }

        // Top partners (excluding the consumer itself).
        const ranked = partners
          .map((e) => ({ code: e, value: get(e, consumer, sector.id, year) }))
          .sort((a, b) => b.value - a.value || a.code.localeCompare(b.code));
        const top = ranked.slice(0, config.topPartners);

        const euTotal = get('EU27_2020', consumer, sector.id, year);
        const domesticInEu = eu.has(consumer) ? domestic : 0;
        const topInEu = top.filter((t) => eu.has(t.code)).reduce((s, t) => s + t.value, 0);
        const restOfEu = euTotal - domesticInEu - topInEu;
        const topTotal = top.reduce((s, t) => s + t.value, 0);
        const restOfWorld = world - domestic - topTotal - restOfEu;

        const cell = {};
        cell[consumer] = (100 * domestic) / world;
        for (const t of top) {
          cell[t.code] = (100 * t.value) / world;
          usedOrigins.add(t.code);
        }
        cell[config.groups.restOfEU.code] = (100 * restOfEu) / world;
        cell[config.groups.restOfWorld.code] = (100 * restOfWorld) / world;

        let sum = 0;
        for (const [origin, share] of Object.entries(cell)) {
          if (!(share >= 0 && share <= 100)) {
            throw new DataError(`Share out of range (0–100) for origin ${origin}, ${where}: ${share}.`);
          }
          sum += share;
        }
        if (Math.abs(sum - 100) > tol) {
          throw new DataError(`Shares of origins add up to ${sum.toFixed(3)} instead of 100 (±${tol}) for ${where}.`);
        }
        shares[consumer][sector.id][String(year)] = cell;
      }
    }
  }

  // Countries list: consumers first, then partner economies (alphabetical), then groups.
  const countryName = (code) => config.consumerNames[code] ?? areaNames.get(code);
  const partnerCodes = [...usedOrigins].filter((c) => !config.consumers.includes(c)).sort();
  const countries = [
    ...config.consumers.map((code) => ({ code, name: countryName(code) })),
    ...partnerCodes.map((code) => ({ code, name: countryName(code) })),
    { code: config.groups.restOfEU.code, name: config.groups.restOfEU.name },
    { code: config.groups.restOfWorld.code, name: config.groups.restOfWorld.name },
  ];

  const sectors = config.sectors.map((s) => {
    const description = activityNames.get(s.id);
    if (!description) throw new DataError(`Sector ${s.id} is not in the OECD file.`);
    return { id: s.id, label: s.label, description };
  });

  return {
    meta: { ...config.meta },
    countries,
    sectors,
    years,
    projectionYears: [...config.projectionYears],
    shares,
  };
}

// ---------------------------------------------------------------------------
// Step 3: official benchmarks (INSEE)
// ---------------------------------------------------------------------------

export async function buildBenchmarks(xlsxPath, config = CONFIG) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsxPath);
  const items = config.benchmarks.items.map((item) => {
    const ws = wb.getWorksheet(item.sheet);
    if (!ws) throw new DataError(`Sheet "${item.sheet}" is missing from ${config.benchmarks.file}.`);
    let headerRow = null;
    let colIndex = -1;
    ws.eachRow((row, rowNumber) => {
      if (headerRow !== null) return;
      const vals = row.values;
      if (vals[1] === 'Année') {
        headerRow = rowNumber;
        colIndex = vals.indexOf(item.column);
      }
    });
    if (headerRow === null || colIndex === -1) {
      throw new DataError(`Column "${item.column}" not found in sheet "${item.sheet}".`);
    }
    let value = null;
    ws.eachRow((row, rowNumber) => {
      if (rowNumber > headerRow && row.values[1] === item.year) value = row.values[colIndex];
    });
    if (typeof value !== 'number') {
      throw new DataError(`No numeric value for ${item.year} in sheet "${item.sheet}", column "${item.column}".`);
    }
    return { id: item.id, label: item.label, year: item.year, value, sheet: item.sheet, column: item.column, compare: item.compare };
  });
  return {
    source: config.benchmarks.source,
    url: config.benchmarks.url,
    file: config.benchmarks.file,
    definition: config.benchmarks.definition,
    tables: config.benchmarks.tables,
    units: 'percent',
    items,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export function verifyChecksums(root = ROOT, config = CONFIG) {
  const checksums = readChecksums(readFileSync(resolve(root, config.sourcesMd), 'utf8'));
  for (const rel of [config.rawCsv, config.inseeXlsx]) {
    const name = rel.split('/').pop();
    const expected = checksums[name];
    if (!expected) throw new DataError(`No checksum recorded for ${name} in ${config.sourcesMd}.`);
    const actual = sha256(readFileSync(resolve(root, rel)));
    if (actual !== expected) {
      throw new DataError(`${name} has been modified (SHA-256 ${actual} instead of ${expected}). Raw files must stay exactly as downloaded.`);
    }
  }
}

export async function buildAll(root = ROOT, config = CONFIG) {
  verifyChecksums(root, config);
  const index = indexOecdCsv(readFileSync(resolve(root, config.rawCsv), 'utf8'));
  const dataset = buildDataset(index, config);
  const benchmarks = await buildBenchmarks(resolve(root, config.inseeXlsx), config);
  return {
    datasetJson: `${JSON.stringify(dataset, null, 2)}\n`,
    benchmarksJson: `${JSON.stringify(benchmarks, null, 2)}\n`,
  };
}

async function main() {
  const check = process.argv.includes('--check');
  const { datasetJson, benchmarksJson } = await buildAll();
  const outputs = [
    [CONFIG.outDataset, datasetJson],
    [CONFIG.outBenchmarks, benchmarksJson],
  ];
  if (check) {
    for (const [rel, content] of outputs) {
      const path = resolve(ROOT, rel);
      if (!existsSync(path) || readFileSync(path, 'utf8') !== content) {
        throw new DataError(`${rel} is out of date or was edited by hand. Run "npm run build:data".`);
      }
    }
    console.log('Data check passed: dataset.json and benchmarks.json match the raw files.');
    return;
  }
  for (const [rel, content] of outputs) {
    const path = resolve(ROOT, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    console.log(`Wrote ${rel} (${Buffer.byteLength(content)} bytes, sha256 ${sha256(content).slice(0, 12)}…)`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`\nbuild-data failed: ${err.message}\n`);
    process.exit(1);
  });
}
