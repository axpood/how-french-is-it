/**
 * Titles, descriptions, canonical addresses and structured data (JSON-LD) of every page.
 * Used at build time to write the <head> of each pre-rendered page, and in the browser to keep
 * the <head> in step when moving between pages without reloading.
 *
 * Nothing here is a hand-written figure: country names and years come from dataset.json.
 */
import type { Dataset } from './types';
import { CONSUMERS } from '../components/options';
import { ROUTES } from '../components/router';

export const SITE_NAME = 'How French Is It?';
export const DATA_LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';
/** OECD Data Explorer page of the TiVA indicator used by the site (also listed on the Sources page). */
export const OECD_TIVA_EXPLORER_URL =
  'https://data-explorer.oecd.org/vis?lc=en&df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_TIVA_FDVA%40DF_FDVA&df[ag]=OECD.STI.PIE&df[vs]=1.2';

export interface PageMeta {
  /** Full <title>, ending with the site name. */
  title: string;
  description: string;
}

const suffix = (text: string) => `${text} · ${SITE_NAME}`;

/** "France, the Netherlands and Germany", from the consumer countries of the dataset. */
export function consumerCountryList(dataset: Dataset, joiner: 'and' | 'or' = 'and'): string {
  const names = consumerCountryNames(dataset).map((n) => (n === 'Netherlands' ? 'the Netherlands' : n));
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${joiner} ${names[names.length - 1]}`;
}

export function consumerCountryNames(dataset: Dataset): string[] {
  return CONSUMERS.map((code) => dataset.countries.find((c) => c.code === code)?.name ?? code);
}

/** Title and description of a page, or null if the path is not a page of the site. */
export function pageMeta(path: string, dataset: Dataset): PageMeta | null {
  switch (path) {
    case '/':
      return {
        title: suffix('The French share of what France buys'),
        description:
          'Guess, then check: how much of the value of goods and services bought in France is added in France, and where the rest comes from, using OECD data.',
      };
    case '/quiz':
      return {
        title: suffix('Quiz: guess how French each sector is'),
        description:
          'Guess the share of value added in France for a series of sectors, then compare each guess with the OECD figure and get a score at the end.',
      };
    case '/findings':
      return {
        title: suffix('Key findings from OECD value added data'),
        description:
          'A few facts computed from OECD Trade in Value Added data with fixed rules, each with a small chart and a link to the detailed figures.',
      };
    case '/explorer':
      return {
        title: suffix('Explorer: origin of value by sector'),
        description: `Choose ${consumerCountryList(dataset, 'or')}, a sector and a year, and see in which countries the value of what was bought there was added.`,
      };
    case '/overview':
      return {
        title: suffix('Sectors ranked by domestic value added'),
        description: `Every sector ranked by the share of its value added in the country where it was bought, for ${consumerCountryList(dataset)}.`,
      };
    case '/time':
      return {
        title: suffix('Over time: the domestic share by sector'),
        description:
          'How the share of value added in the country where it was bought has changed across the published years, for several sectors at once.',
      };
    case '/compare':
      return {
        title: suffix('Compare countries sector by sector'),
        description: `${consumerCountryList(dataset)} side by side for the same sector and year, and across every published year of the OECD data.`,
      };
    case '/method':
      return {
        title: suffix('Method: how the shares are calculated'),
        description:
          'What value added is, how the shares shown on this site are calculated from the OECD TiVA data, and how the quiz score is worked out.',
      };
    case '/limitations':
      return {
        title: suffix('Limitations: what the data cannot tell'),
        description:
          'What these figures can and cannot tell you: they describe sectors, not brands; some years are extrapolated; values are in current prices.',
      };
    case '/sources':
      return {
        title: suffix('Sources: OECD TiVA data and licences'),
        description:
          'Every source used by the site, with links, access dates and licences, and how to rebuild the dataset from the OECD Trade in Value Added files.',
      };
    default:
      return null;
  }
}

export const NOT_FOUND_META: PageMeta = {
  title: suffix('Page not found'),
  description: 'This address does not match any page of the site.',
};

/** Absolute address of a page: "https://…/how-french-is-it/quiz/". */
export function canonicalUrl(path: string, siteUrl: string): string {
  const base = siteUrl.replace(/\/?$/, '/');
  const clean = path.replace(/^\/+|\/+$/g, '');
  return clean === '' ? base : `${base}${clean}/`;
}

/** JSON-LD blocks of a page: WebSite on the home page, Dataset on Sources, BreadcrumbList on every sub-page. */
export function structuredData(path: string, dataset: Dataset, siteUrl: string): object[] {
  const meta = pageMeta(path, dataset);
  if (!meta) return [];
  const home = canonicalUrl('/', siteUrl);
  const blocks: object[] = [];
  if (path === '/') {
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: home,
      inLanguage: 'en-GB',
      description: meta.description,
    });
  } else {
    const label = ROUTES.find((r) => r.path === path)?.label ?? path;
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: home },
        { '@type': 'ListItem', position: 2, name: label, item: canonicalUrl(path, siteUrl) },
      ],
    });
  }
  if (path === '/sources') {
    const years = dataset.years;
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: `${SITE_NAME} – origin of value added in final demand`,
      description: `Shares of value added, by country of origin, in the final demand of ${consumerCountryList(dataset)}, for a selection of sectors and for the totals of goods and services, taken from the ${dataset.meta.edition} (${dataset.meta.indicator}).`,
      url: canonicalUrl('/sources', siteUrl),
      inLanguage: 'en-GB',
      license: DATA_LICENCE_URL,
      isAccessibleForFree: true,
      temporalCoverage: `${years[0]}/${years[years.length - 1]}`,
      spatialCoverage: consumerCountryNames(dataset).map((name) => ({ '@type': 'Place', name })),
      variableMeasured: dataset.meta.indicator,
      isBasedOn: {
        '@type': 'Dataset',
        name: dataset.meta.edition,
        description: `OECD Trade in Value Added (TiVA) database, ${dataset.meta.edition}, indicator ${dataset.meta.indicator}.`,
        url: OECD_TIVA_EXPLORER_URL,
        license: DATA_LICENCE_URL,
        creator: { '@type': 'Organization', name: 'OECD' },
      },
    });
  }
  return blocks;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** JSON for a <script type="application/ld+json"> element ("<" escaped so the script cannot be closed early). */
export function jsonLdText(block: object): string {
  return JSON.stringify(block).replace(/</g, '\\u003c');
}

/** <head> tags specific to one page, written into each pre-rendered HTML file. */
export function headTags(path: string, dataset: Dataset, siteUrl: string): string {
  const meta = pageMeta(path, dataset);
  if (!meta) {
    return [`<title>${escapeHtml(NOT_FOUND_META.title)}</title>`, `<meta name="description" content="${escapeHtml(NOT_FOUND_META.description)}" />`].join('\n    ');
  }
  const url = canonicalUrl(path, siteUrl);
  const t = escapeHtml(meta.title);
  const d = escapeHtml(meta.description);
  return [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    ...structuredData(path, dataset, siteUrl).map((b) => `<script type="application/ld+json" data-page-seo>${jsonLdText(b)}</script>`),
  ].join('\n    ');
}

/** Browser side: updates the page-specific <head> tags after moving to another page without reloading. */
export function applyHead(path: string, dataset: Dataset, siteUrl: string): void {
  const meta = pageMeta(path, dataset) ?? NOT_FOUND_META;
  document.title = meta.title;
  const setMeta = (attr: 'name' | 'property', key: string, value: string) => {
    let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.content = value;
  };
  setMeta('name', 'description', meta.description);
  const known = pageMeta(path, dataset) !== null;
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (known) {
    const url = canonicalUrl(path, siteUrl);
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = url;
    setMeta('property', 'og:title', meta.title);
    setMeta('property', 'og:description', meta.description);
    setMeta('property', 'og:url', url);
    setMeta('name', 'twitter:title', meta.title);
    setMeta('name', 'twitter:description', meta.description);
  } else {
    canonical?.remove();
  }
  document.head.querySelectorAll('script[type="application/ld+json"][data-page-seo]').forEach((s) => s.remove());
  for (const block of structuredData(path, dataset, siteUrl)) {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.setAttribute('data-page-seo', '');
    s.textContent = jsonLdText(block);
    document.head.appendChild(s);
  }
}
