/**
 * CSV export of the figures shown on a page. Everything is built in the browser from
 * the dataset already loaded: no request is sent and nothing is stored.
 *
 * One line per value shown: buying country, sector, year, country or group where the
 * value was added, share (not rounded) and status ("published" or "extrapolated").
 */
import type { Dataset } from './types';
import { countryName, getOrigins, getSector, getShare, isProjectionYear } from './data';

export const CSV_HEADER = [
  'buyer_country_code',
  'buyer_country',
  'sector_code',
  'sector',
  'year',
  'origin_code',
  'origin',
  'share_percent',
  'status',
] as const;

export interface CsvRow {
  buyerCode: string;
  buyer: string;
  sectorCode: string;
  sector: string;
  year: number;
  originCode: string;
  origin: string;
  share: number;
  status: 'published' | 'extrapolated';
}

const status = (ds: Dataset, year: number): CsvRow['status'] => (isProjectionYear(ds, year) ? 'extrapolated' : 'published');

/** All origins of one cell (Explorer). */
export function originRows(ds: Dataset, country: string, sectorId: string, year: number): CsvRow[] {
  const buyer = countryName(ds, country);
  const sector = getSector(ds, sectorId).label;
  return getOrigins(ds, country, sectorId, year).map((o) => ({
    buyerCode: country,
    buyer,
    sectorCode: sectorId,
    sector,
    year,
    originCode: o.code,
    origin: o.name,
    share: o.share,
    status: status(ds, year),
  }));
}

/** Share added in the buying country itself, for each (country, sector, year) given, in that order. */
export function domesticRows(ds: Dataset, items: Array<{ country: string; sectorId: string; year: number }>): CsvRow[] {
  return items.map(({ country, sectorId, year }) => {
    const buyer = countryName(ds, country);
    return {
      buyerCode: country,
      buyer,
      sectorCode: sectorId,
      sector: getSector(ds, sectorId).label,
      year,
      originCode: country,
      origin: buyer,
      share: getShare(ds, country, sectorId, year),
      status: status(ds, year),
    };
  });
}

function field(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** RFC 4180 CSV, comma separator, CRLF line ends. Shares are written with full precision. */
export function toCsv(rows: CsvRow[]): string {
  const lines = [CSV_HEADER.join(',')];
  for (const r of rows) {
    lines.push([r.buyerCode, r.buyer, r.sectorCode, r.sector, r.year, r.originCode, r.origin, r.share, r.status].map(field).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

/** "how-french-is-it_explorer_FRA_C29_2022.csv" (letters, digits, - and _ only). */
export function csvFileName(...parts: Array<string | number>): string {
  return `${['how-french-is-it', ...parts].map((p) => String(p).replace(/[^A-Za-z0-9-]+/g, '-')).join('_')}.csv`;
}

/**
 * Starts the download of a UTF-8 CSV file generated in the browser.
 * A byte-order mark is added so spreadsheet programs read accents correctly.
 */
export function downloadCsv(fileName: string, text: string): void {
  const blob = new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.hidden = true;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
