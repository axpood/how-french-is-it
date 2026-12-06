import { useEffect, useState } from 'react';

export interface RouteDef {
  path: string;
  label: string;
  title: string;
}

/** Hash routes (GitHub Pages serves a single index.html). */
export const ROUTES: RouteDef[] = [
  { path: '/', label: 'Home', title: 'How French Is It?' },
  { path: '/quiz', label: 'Quiz', title: 'Quiz' },
  { path: '/findings', label: 'Findings', title: 'Findings' },
  { path: '/explorer', label: 'Explorer', title: 'Explorer' },
  { path: '/overview', label: 'Overview', title: 'Overview' },
  { path: '/time', label: 'Over time', title: 'Over time' },
  { path: '/compare', label: 'Compare', title: 'Compare' },
  { path: '/method', label: 'Method', title: 'Method' },
  { path: '/limitations', label: 'Limitations', title: 'Limitations' },
  { path: '/sources', label: 'Sources', title: 'Sources' },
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
