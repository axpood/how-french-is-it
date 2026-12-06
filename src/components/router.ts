import { useEffect, useState } from 'react';

export interface RouteDef {
  path: string;
  label: string;
  title: string;
  /** Meta description set when the route is shown (no figures, so it never goes out of date). */
  description: string;
}

/** Hash routes (GitHub Pages serves a single index.html). */
export const ROUTES: RouteDef[] = [
  {
    path: '/',
    label: 'Home',
    title: 'How French Is It?',
    description:
      'Guess, then check: what share of the value of goods and services bought in France is added in France, and where the rest comes from. Built on OECD Trade in Value Added (TiVA) data.',
  },
  { path: '/quiz', label: 'Quiz', title: 'Quiz', description: 'Eight questions: guess the share of value added in France for eight sectors, then compare with the OECD figure.' },
  { path: '/findings', label: 'Findings', title: 'Findings', description: 'Three facts computed from the OECD TiVA data with fixed rules, each with a small chart and a link to the details.' },
  { path: '/explorer', label: 'Explorer', title: 'Explorer', description: 'For France, the Netherlands or Germany, one sector and one year: in which countries was the value of what was bought added?' },
  { path: '/overview', label: 'Overview', title: 'Overview', description: 'All sectors ranked by the share of value added in the country where they were bought, for France, the Netherlands and Germany.' },
  { path: '/time', label: 'Over time', title: 'Over time', description: 'How the share of value added in the country where it was bought has changed since 1995, for up to three sectors at once.' },
  { path: '/compare', label: 'Compare', title: 'Compare', description: 'France, the Netherlands and Germany side by side for the same sector and year, and over all published years.' },
  { path: '/method', label: 'Method', title: 'Method', description: 'What value added is, how the shares are calculated from the OECD data, and how the quiz is scored.' },
  { path: '/limitations', label: 'Limitations', title: 'Limitations', description: 'What these figures can and cannot tell you: sectors not brands, extrapolated years, current prices.' },
  { path: '/sources', label: 'Sources', title: 'Sources', description: 'Every source used by the site, with links, access dates, licences and how to rebuild the data.' },
];

/** "#/quiz" -> "/quiz"; anything that is not a route ("#main") returns null. */
export function parseHash(hash: string): string | null {
  if (hash === '' || hash === '#') return '/';
  if (!hash.startsWith('#/')) return null;
  const path = hash.slice(1).split('?')[0].replace(/\/+$/, '');
  return path === '' ? '/' : path;
}

export function hrefFor(path: string): string {
  return `#${path}`;
}

/** Query part of a hash address: "#/explorer?country=FRA&year=2022" -> URLSearchParams. */
export function hashParams(hash: string = typeof window === 'undefined' ? '' : window.location.hash): URLSearchParams {
  const i = hash.indexOf('?');
  return new URLSearchParams(i === -1 ? '' : hash.slice(i + 1));
}

/** Address of the Explorer set to one country, sector and year. */
export function explorerHref(country: string, sectorId: string, year: number): string {
  return `#/explorer?${new URLSearchParams({ country, sector: sectorId, year: String(year) }).toString()}`;
}

/** Keeps the address in step with the current settings without adding a history entry or reloading the page. */
export function replaceHashQuery(path: string, params: Record<string, string>): void {
  const next = `#${path}?${new URLSearchParams(params).toString()}`;
  if (window.location.hash !== next) window.history.replaceState(window.history.state, '', next);
}

export function useHashRoute(): string {
  const [path, setPath] = useState<string>(() => parseHash(window.location.hash) ?? '/');
  useEffect(() => {
    const onChange = () => {
      const next = parseHash(window.location.hash);
      if (next !== null) setPath(next);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return path;
}

export function navigate(path: string): void {
  window.location.hash = path;
}
