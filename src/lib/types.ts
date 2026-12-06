/** Types for src/data/dataset.json (schema fixed in Phase 1). */

export interface DatasetMeta {
  source: string;
  edition: string;
  indicator: string;
  downloadedOn: string;
  units: 'percent of value added in final demand';
}

export interface Country {
  /** ISO 3166-1 alpha-3 code, or a group code ("RoEU", "RoW"). */
  code: string;
  name: string;
}

export interface Sector {
  /** OECD final-demand activity code (ISIC Rev. 4 based), e.g. "C29". */
  id: string;
  label: string;
  /** Official OECD activity name. */
  description: string;
}

/** shares[consumer][sector][year][origin] = percent of value added in final demand. */
export type Shares = Record<string, Record<string, Record<string, Record<string, number>>>>;

export interface Dataset {
  meta: DatasetMeta;
  countries: Country[];
  sectors: Sector[];
  years: number[];
  projectionYears: number[];
  shares: Shares;
}

export type OriginKind = 'domestic' | 'partner' | 'group';

export interface Origin {
  code: string;
  name: string;
  share: number;
  kind: OriginKind;
}

export interface SeriesPoint {
  year: number;
  share: number;
  projection: boolean;
}

export interface CountryComparison {
  code: string;
  name: string;
  share: number;
}

export interface Benchmark {
  id: string;
  label: string;
  year: number;
  value: number;
  sheet: string;
  column: string;
  compare: { country: string; sector: string; year: number } | null;
}

export interface Benchmarks {
  source: string;
  url: string;
  file: string;
  definition: string;
  tables: string;
  units: 'percent';
  items: Benchmark[];
}
