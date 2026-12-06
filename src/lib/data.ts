/**
 * Pure data-access functions. No React, no I/O: every function takes the dataset
 * as its first argument, and `createDataApi` binds them to one dataset so that
 * callers can use the short signatures getShare(country, sector, year), etc.
 */
import type { CountryComparison, Dataset, Origin, SeriesPoint } from './types';

export const GROUP_CODES = ['RoEU', 'RoW'] as const;

/** Thrown when a requested value does not exist in the dataset. */
export class DataLookupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataLookupError';
  }
}

/** Short names used in sentences; every other name comes from the dataset. */
const SHORT_NAMES: Record<string, string> = {
  CHN: 'China',
};

export function countryName(ds: Dataset, code: string): string {
  if (SHORT_NAMES[code]) return SHORT_NAMES[code];
  const found = ds.countries.find((c) => c.code === code);
  if (!found) throw new DataLookupError(`Unknown country or group code "${code}".`);
  return found.name;
}

export function getSector(ds: Dataset, sectorId: string) {
  const sector = ds.sectors.find((s) => s.id === sectorId);
  if (!sector) throw new DataLookupError(`Unknown sector "${sectorId}".`);
  return sector;
}

export function isProjectionYear(ds: Dataset, year: number): boolean {
  return ds.projectionYears.includes(year);
}

function cell(ds: Dataset, country: string, sector: string, year: number): Record<string, number> {
  const byCountry = ds.shares[country];
  if (!byCountry) throw new DataLookupError(`No data for country "${country}".`);
  const bySector = byCountry[sector];
  if (!bySector) throw new DataLookupError(`No data for sector "${sector}" in ${country}.`);
  const byYear = bySector[String(year)];
  if (!byYear) throw new DataLookupError(`No data for ${country}, sector "${sector}", year ${year}.`);
  return byYear;
}

/** Share (percent) of the value of `sector` bought in `country` in `year` that was added in `country` itself. */
export function getShare(ds: Dataset, country: string, sector: string, year: number): number {
  const c = cell(ds, country, sector, year);
  const v = c[country];
  if (typeof v !== 'number' || Number.isNaN(v)) {
    throw new DataLookupError(`Missing domestic share for ${country}, sector "${sector}", year ${year}.`);
  }
  return v;
}

/** All origins for one cell, in dataset order: domestic, top partners (largest first), Rest of the EU, Rest of the world. */
export function getOrigins(ds: Dataset, country: string, sector: string, year: number): Origin[] {
  const c = cell(ds, country, sector, year);
  return Object.entries(c).map(([code, share]) => {
    if (typeof share !== 'number' || Number.isNaN(share)) {
      throw new DataLookupError(`Missing share for origin ${code}, ${country}, sector "${sector}", year ${year}.`);
    }
    const kind = code === country ? 'domestic' : (GROUP_CODES as readonly string[]).includes(code) ? 'group' : 'partner';
    return { code, name: countryName(ds, code), share, kind };
  });
}

/** Foreign partners only (no domestic share, no groups), largest first. */
export function getTopPartners(ds: Dataset, country: string, sector: string, year: number): Origin[] {
  return getOrigins(ds, country, sector, year)
    .filter((o) => o.kind === 'partner')
    .sort((a, b) => b.share - a.share);
}

/** Domestic share for every published year. */
export function getSeries(ds: Dataset, country: string, sector: string): SeriesPoint[] {
  return ds.years.map((year) => ({
    year,
    share: getShare(ds, country, sector, year),
    projection: isProjectionYear(ds, year),
  }));
}

/** Domestic share of the same sector and year in several countries, in the order given. */
export function compareCountries(ds: Dataset, sector: string, year: number, countries: string[]): CountryComparison[] {
  return countries.map((code) => ({ code, name: countryName(ds, code), share: getShare(ds, code, sector, year) }));
}

export function createDataApi(ds: Dataset) {
  return {
    dataset: ds,
    getShare: (country: string, sector: string, year: number) => getShare(ds, country, sector, year),
    getOrigins: (country: string, sector: string, year: number) => getOrigins(ds, country, sector, year),
    getTopPartners: (country: string, sector: string, year: number) => getTopPartners(ds, country, sector, year),
    getSeries: (country: string, sector: string) => getSeries(ds, country, sector),
    compareCountries: (sector: string, year: number, countries: string[]) => compareCountries(ds, sector, year, countries),
    isProjectionYear: (year: number) => isProjectionYear(ds, year),
    getSector: (sectorId: string) => getSector(ds, sectorId),
    countryName: (code: string) => countryName(ds, code),
  };
}

export type DataApi = ReturnType<typeof createDataApi>;
