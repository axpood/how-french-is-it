/**
 * The three findings of the Findings page. Each one is chosen by a FIXED rule
 * (documented in docs/METHOD_NOTES.md) and every number is read from the dataset,
 * so the page stays correct if the data changes.
 *
 *  (a) Biggest fall: the detailed sector whose share added in France fell the most,
 *      in percentage points, between the first year of the data and the latest
 *      published (non-extrapolated) year.
 *  (b) Highest share: the detailed sector with the highest share added in France in
 *      the latest published year.
 *  (c) Largest gap: the detailed sector with the largest difference, in percentage
 *      points, between the share added in France and the share added in Germany, in
 *      the latest published year.
 *
 * "Detailed sector" excludes the three totals (see AGGREGATE_SECTORS). Ties keep the
 * dataset order of sectors.
 */
import type { Dataset } from './types';
import { countryName, getShare, getSector } from './data';
import { formatNumber1, formatPercent, lowerFirst } from './format';
import { isAggregate } from './overview';
import { sectorPhrase } from './text';

export const FINDINGS_COUNTRY = 'FRA';
export const FINDINGS_PARTNER = 'DEU';

/** Latest year that is not built from extrapolated tables. */
export function latestPublishedYear(ds: Dataset): number {
  const published = ds.years.filter((y) => !ds.projectionYears.includes(y));
  if (published.length === 0) throw new Error('The dataset has no published (non-extrapolated) year.');
  return Math.max(...published);
}

export function firstYear(ds: Dataset): number {
  return Math.min(...ds.years);
}

function detailedSectors(ds: Dataset): string[] {
  return ds.sectors.map((s) => s.id).filter((id) => !isAggregate(id));
}

/** Picks the sector with the highest score; ties keep the first one in dataset order. */
function pick(ids: string[], score: (id: string) => number): string {
  let best = ids[0];
  for (const id of ids.slice(1)) if (score(id) > score(best)) best = id;
  return best;
}

export interface FallFinding {
  kind: 'fall';
  sectorId: string;
  from: number;
  to: number;
  startYear: number;
  endYear: number;
  /** to − from, in percentage points (negative when the share fell). */
  change: number;
  series: Array<{ year: number; share: number }>;
}

export interface HighestFinding {
  kind: 'highest';
  sectorId: string;
  year: number;
  share: number;
}

export interface GapFinding {
  kind: 'gap';
  sectorId: string;
  year: number;
  home: number;
  partner: number;
  /** |home − partner| in percentage points. */
  gap: number;
}

export type Finding = FallFinding | HighestFinding | GapFinding;

export function computeFindings(ds: Dataset): [FallFinding, HighestFinding, GapFinding] {
  const ids = detailedSectors(ds);
  if (ids.length === 0) throw new Error('The dataset has no detailed sector.');
  const start = firstYear(ds);
  const end = latestPublishedYear(ds);
  const c = FINDINGS_COUNTRY;

  const change = (id: string) => getShare(ds, c, id, end) - getShare(ds, c, id, start);
  const fallId = pick(ids, (id) => -change(id));
  const fall: FallFinding = {
    kind: 'fall',
    sectorId: fallId,
    from: getShare(ds, c, fallId, start),
    to: getShare(ds, c, fallId, end),
    startYear: start,
    endYear: end,
    change: change(fallId),
    series: ds.years.filter((y) => y >= start && y <= end).map((year) => ({ year, share: getShare(ds, c, fallId, year) })),
  };

  const highId = pick(ids, (id) => getShare(ds, c, id, end));
  const highest: HighestFinding = { kind: 'highest', sectorId: highId, year: end, share: getShare(ds, c, highId, end) };

  const gapOf = (id: string) => Math.abs(getShare(ds, c, id, end) - getShare(ds, FINDINGS_PARTNER, id, end));
  const gapId = pick(ids, gapOf);
  const gap: GapFinding = {
    kind: 'gap',
    sectorId: gapId,
    year: end,
    home: getShare(ds, c, gapId, end),
    partner: getShare(ds, FINDINGS_PARTNER, gapId, end),
    gap: gapOf(gapId),
  };

  return [fall, highest, gap];
}

/** Title and sentence of a finding, built from a fixed template with the values injected. */
export function findingText(ds: Dataset, f: Finding): { title: string; figure: string; sentence: string } {
  const home = countryName(ds, FINDINGS_COUNTRY);
  const label = getSector(ds, f.sectorId).label;
  const phrase = sectorPhrase(f.sectorId);
  if (f.kind === 'fall') {
    const pts = formatNumber1(Math.abs(f.change));
    if (f.change < 0) {
      return {
        title: `${label}: biggest fall since ${f.startYear}`,
        figure: `−${pts} points`,
        sentence: `Of all ${detailedSectors(ds).length} detailed sectors, ${lowerFirst(label)} saw the largest fall in the share added in ${home} between ${f.startYear} and ${f.endYear}: from ${formatPercent(f.from)} to ${formatPercent(f.to)} of the value of ${phrase} bought in ${home}.`,
      };
    }
    return {
      title: `No sector fell since ${f.startYear}`,
      figure: `+${pts} points`,
      sentence: `No detailed sector saw the share added in ${home} fall between ${f.startYear} and ${f.endYear}. The smallest rise was in ${lowerFirst(label)}: from ${formatPercent(f.from)} to ${formatPercent(f.to)}.`,
    };
  }
  if (f.kind === 'highest') {
    return {
      title: `${label}: highest share in ${f.year}`,
      figure: formatPercent(f.share),
      sentence: `In ${f.year}, ${lowerFirst(label)} had the highest share added in ${home} of all ${detailedSectors(ds).length} detailed sectors: ${formatPercent(f.share)} of the value of ${phrase} bought in ${home} was added in ${home}.`,
    };
  }
  const partner = countryName(ds, FINDINGS_PARTNER);
  if (formatNumber1(f.gap) === '0.0') {
    return {
      title: `No gap with ${partner} in ${f.year}`,
      figure: '0.0 points',
      sentence: `In ${f.year}, the share added in the country where it was bought was the same, to one decimal, in ${home} and ${partner} for every detailed sector.`,
    };
  }
  const higher = f.home >= f.partner ? home : partner;
  const lower = f.home >= f.partner ? partner : home;
  return {
    title: `${label}: largest gap with ${partner} in ${f.year}`,
    figure: `${formatNumber1(f.gap)} points`,
    sentence: `In ${f.year}, the share added in the country where it was bought differed most between ${home} and ${partner} for ${phrase}: ${formatPercent(f.home)} in ${home} against ${formatPercent(f.partner)} in ${partner}, so it was higher in ${higher} than in ${lower} by ${formatNumber1(f.gap)} points.`,
  };
}
