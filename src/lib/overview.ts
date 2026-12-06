/**
 * Ranking of sectors by the share added in the buying country (Overview page).
 * Pure functions: every number comes from the dataset.
 */
import type { Dataset } from './types';
import { countryName, getShare, getSector, isProjectionYear } from './data';
import { formatPercent, lowerFirst } from './format';
import { inCountry } from './text';

/**
 * OECD codes of the three totals: all manufacturing (C), all services (GTT) and the whole
 * economy (_T). They overlap the detailed sectors, so they are never ranked with them.
 */
export const AGGREGATE_SECTORS = ['C', 'GTT', '_T'] as const;

export function isAggregate(sectorId: string): boolean {
  return (AGGREGATE_SECTORS as readonly string[]).includes(sectorId);
}

export interface RankedSector {
  sectorId: string;
  label: string;
  share: number;
  aggregate: boolean;
}

/** Sorts largest first; equal shares keep the dataset order. */
function byShareDesc(rows: RankedSector[], order: string[]): RankedSector[] {
  return [...rows].sort((a, b) => b.share - a.share || order.indexOf(a.sectorId) - order.indexOf(b.sectorId));
}

/** Detailed sectors and totals, each ranked from the highest to the lowest domestic share. */
export function rankSectors(ds: Dataset, country: string, year: number): { detailed: RankedSector[]; aggregates: RankedSector[] } {
  const order = ds.sectors.map((s) => s.id);
  const rows = ds.sectors.map((s) => ({
    sectorId: s.id,
    label: s.label,
    share: getShare(ds, country, s.id, year),
    aggregate: isAggregate(s.id),
  }));
  return {
    detailed: byShareDesc(rows.filter((r) => !r.aggregate), order),
    aggregates: byShareDesc(rows.filter((r) => r.aggregate), order),
  };
}

/** "In 2022, the sector with the highest share added in France was … (…%) and the lowest was … (…%)." */
export function overviewSentence(ds: Dataset, country: string, year: number): string {
  const { detailed } = rankSectors(ds, country, year);
  if (detailed.length === 0) return '';
  const place = inCountry(countryName(ds, country));
  const top = detailed[0];
  const bottom = detailed[detailed.length - 1];
  const name = (id: string) => lowerFirst(getSector(ds, id).label);
  let text = `In ${year}, the sector with the highest share added ${place} was ${name(top.sectorId)} (${formatPercent(top.share)}) and the lowest was ${name(bottom.sectorId)} (${formatPercent(bottom.share)}).`;
  if (isProjectionYear(ds, year)) text += ` ${year} is an extrapolated estimate.`;
  return text;
}
