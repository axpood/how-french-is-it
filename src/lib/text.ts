/**
 * Sentences generated from the data. Every number in these sentences is read
 * from the dataset; there is no hand-written fact in this file.
 */
import type { Dataset } from './types';
import { countryName, getSeries, getShare, getTopPartners, compareCountries } from './data';
import { formatPercent, joinList } from './format';

/** How each sector reads inside "the value of … bought in <country>". */
export const SECTOR_PHRASES: Record<string, string> = {
  C26: 'computers and electronics',
  C13T15: 'textiles, clothing and leather goods',
  C29: 'motor vehicles',
  C21: 'pharmaceuticals',
  D: 'electricity and gas',
  C10T12: 'food, drinks and tobacco',
  I: 'hotel and restaurant services',
  F: 'construction work',
  C19: 'refined petroleum products',
  Q: 'health and social care services',
  C: 'manufactured goods',
  GTT: 'services',
  _T: 'goods and services',
};

export function sectorPhrase(sectorId: string): string {
  return SECTOR_PHRASES[sectorId] ?? sectorId;
}

/** "France" -> "in France"; "Netherlands" -> "in the Netherlands". */
export function inCountry(name: string): string {
  return `in ${countrySubject(name)}`;
}

/** Names that take "the" in an English sentence. */
const NAMES_WITH_THE = new Set(['Netherlands', 'United States', 'United Kingdom', 'United Arab Emirates', 'Slovak Republic', 'Philippines']);

/** Country name as used inside a sentence ("the Netherlands", "the United States"). */
export function countrySubject(name: string): string {
  return NAMES_WITH_THE.has(name) ? `the ${name}` : name;
}

/** Reference year used for the "up/down from" comparison in quiz explanations. */
export const COMPARISON_YEAR = 2015;

/**
 * Two-sentence explanation shown after "Reveal".
 * 1) Domestic share, compared with the reference year.
 * 2) The three largest foreign contributions.
 */
export function quizExplanation(ds: Dataset, country: string, sectorId: string, year: number): [string, string] {
  const name = countryName(ds, country);
  const share = getShare(ds, country, sectorId, year);
  const phrase = sectorPhrase(sectorId);
  let first = `In ${year}, ${formatPercent(share)} of the value of ${phrase} bought ${inCountry(name)} was added ${inCountry(name)}`;
  if (ds.years.includes(COMPARISON_YEAR) && COMPARISON_YEAR !== year) {
    const before = getShare(ds, country, sectorId, COMPARISON_YEAR);
    const a = formatPercent(share);
    const b = formatPercent(before);
    if (a === b) first += `, the same as in ${COMPARISON_YEAR}.`;
    else first += `, ${share > before ? 'up' : 'down'} from ${b} in ${COMPARISON_YEAR}.`;
  } else {
    first += '.';
  }
  const top = getTopPartners(ds, country, sectorId, year).slice(0, 3);
  const abroad = 100 - share;
  const second = `Of the ${formatPercent(abroad)} added abroad, the largest parts came from ${joinList(
    top.map((t) => `${countrySubject(t.name)} (${formatPercent(t.share)})`),
  )}.`;
  return [first, second];
}

/** Reading sentence for the Compare page. */
export function compareSentence(ds: Dataset, sectorId: string, year: number, countries: string[]): string {
  const rows = compareCountries(ds, sectorId, year, countries);
  if (rows.length === 0) return '';
  const phrase = sectorPhrase(sectorId);
  const sorted = [...rows].sort((a, b) => b.share - a.share);
  const top = sorted[0];
  const bottom = sorted[sorted.length - 1];
  const fmt = (r: { name: string; share: number }) => `${countrySubject(r.name)} (${formatPercent(r.share)})`;
  if (formatPercent(top.share) === formatPercent(bottom.share)) {
    return `Of the value of ${phrase} bought in each country in ${year}, the share added in the same country was the same in all three: ${formatPercent(top.share)}.`;
  }
  let text = `Of the value of ${phrase} bought in each country in ${year}, the share added in the same country was highest in ${fmt(top)} and lowest in ${fmt(bottom)}.`;
  const middle = sorted.slice(1, -1);
  if (middle.length > 0) {
    const rest = joinList(middle.map((m) => `${countrySubject(m.name)}: ${formatPercent(m.share)}`));
    text += ` ${rest.charAt(0).toUpperCase()}${rest.slice(1)}.`;
  }
  return text;
}

/** Reading sentence for one point of the Time page. */
export function timeSentence(ds: Dataset, country: string, sectorId: string, year: number): string {
  const point = getSeries(ds, country, sectorId).find((p) => p.year === year);
  if (!point) return '';
  const name = countryName(ds, country);
  const base = `In ${year}, ${formatPercent(point.share)} of the value of ${sectorPhrase(sectorId)} bought ${inCountry(name)} was added ${inCountry(name)}.`;
  return point.projection ? `${base} This year is an extrapolated estimate.` : base;
}

/**
 * Reading sentence for several sectors in the same year (Over time page).
 * One sector: the same sentence as timeSentence.
 */
export function multiTimeSentence(ds: Dataset, country: string, sectorIds: string[], year: number): string {
  if (sectorIds.length === 0) return '';
  if (sectorIds.length === 1) return timeSentence(ds, country, sectorIds[0], year);
  const name = countryName(ds, country);
  const parts = sectorIds.map((id) => `${formatPercent(getShare(ds, country, id, year))} for ${sectorPhrase(id)}`);
  const base = `In ${year}, the share of the value bought ${inCountry(name)} that was added ${inCountry(name)} was ${joinList(parts)}.`;
  return ds.projectionYears.includes(year) ? `${base} This year is an extrapolated estimate.` : base;
}

/** The single statistic shown on the home page: the whole economy, in the given country and year. */
export function homeStatistic(ds: Dataset, country: string, year: number): { value: string; text: string } {
  const name = countryName(ds, country);
  const share = getShare(ds, country, '_T', year);
  return {
    value: formatPercent(share),
    text: `of the value of all goods and services bought ${inCountry(name)} in ${year} was added ${inCountry(name)}.`,
  };
}
