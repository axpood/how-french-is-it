import { useEffect, useState } from 'react';

export interface RouteDef {
  path: string;
  /** Text of the menu link. */
  label: string;
}

/**
 * Path routing under the base path of the project site (/how-french-is-it/).
 * Every route is pre-rendered at build time into its own folder (quiz/index.html, …),
 * so each page has a real address answering 200 on GitHub Pages.
 */
export const ROUTES: RouteDef[] = [
  { path: '/', label: 'Home' },
  { path: '/quiz', label: 'Quiz' },
  { path: '/findings', label: 'Findings' },
  { path: '/explorer', label: 'Explorer' },
  { path: '/overview', label: 'Overview' },
  { path: '/time', label: 'Over time' },
  { path: '/compare', label: 'Compare' },
  { path: '/method', label: 'Method' },
  { path: '/limitations', label: 'Limitations' },
  { path: '/sources', label: 'Sources' },
];

/** Base path with a final slash, e.g. "/how-french-is-it/". */
export const BASE: string = __BASE_PATH__;

export function isRoute(path: string): boolean {
  return ROUTES.some((r) => r.path === path);
}

/**
 * "/how-french-is-it/quiz/" -> "/quiz"; "/how-french-is-it/" and ".../index.html" -> "/".
 * An address outside the base path is returned unchanged (it matches no route).
 */
export function pathFromPathname(pathname: string): string {
  const baseNoSlash = BASE.slice(0, -1);
  let rest: string;
  if (pathname === baseNoSlash || pathname === BASE) rest = '';
  else if (pathname.startsWith(BASE)) rest = pathname.slice(BASE.length);
  else return pathname;
  rest = rest.replace(/(^|\/)index\.html$/, '').replace(/\/+$/, '');
  return rest === '' ? '/' : `/${rest}`;
}

/** "/quiz" -> "/how-french-is-it/quiz/"; "/explorer?country=FRA" -> "/how-french-is-it/explorer/?country=FRA". */
export function hrefFor(target: string): string {
  const i = target.indexOf('?');
  const path = i === -1 ? target : target.slice(0, i);
  const query = i === -1 ? '' : target.slice(i);
  const clean = path.replace(/^\/+|\/+$/g, '');
  return `${BASE}${clean === '' ? '' : `${clean}/`}${query}`;
}

/** Query of the current address (or of a given href): "?country=FRA&year=2022" -> URLSearchParams. */
export function queryParams(href?: string): URLSearchParams {
  const source = href ?? (typeof window === 'undefined' ? '' : window.location.search);
  const i = source.indexOf('?');
  return new URLSearchParams(i === -1 ? '' : source.slice(i + 1));
}

/** Address of the Explorer set to one country, sector and year. */
export function explorerHref(country: string, sectorId: string, year: number): string {
  return hrefFor(`/explorer?${new URLSearchParams({ country, sector: sectorId, year: String(year) }).toString()}`);
}

/**
 * Keeps the query in step with the current settings without adding a history entry or reloading the page.
 * The query never creates a separate page: the canonical address of the page stays the bare path.
 */
export function replaceQuery(path: string, params: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  const next = `${hrefFor(path)}?${new URLSearchParams(params).toString()}`;
  if (`${window.location.pathname}${window.location.search}` !== next) window.history.replaceState(window.history.state, '', next);
}

const NAVIGATE_EVENT = 'hfi:navigate';

/** Moves to another page of the site without reloading (the page is also reachable directly at the same address). */
export function navigate(href: string): void {
  window.history.pushState({}, '', href);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

export interface RouteState {
  path: string;
  /** Changes on every navigation, so a page opened again with other settings starts afresh. */
  visit: number;
}

/** Current route; `initialPath` is used when rendering on the server (no window). */
export function useRoute(initialPath?: string): RouteState {
  const [state, setState] = useState<RouteState>(() => ({
    path: initialPath ?? (typeof window === 'undefined' ? '/' : pathFromPathname(window.location.pathname)),
    visit: 0,
  }));
  useEffect(() => {
    const onChange = () => setState((s) => ({ path: pathFromPathname(window.location.pathname), visit: s.visit + 1 }));
    window.addEventListener('popstate', onChange);
    window.addEventListener(NAVIGATE_EVENT, onChange);
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener(NAVIGATE_EVENT, onChange);
    };
  }, []);
  return state;
}

/**
 * Click handler for the whole document: a plain left click on a link to another page of the site
 * changes the page without reloading. Links stay real <a href> links, so they work without JavaScript,
 * in a new tab, and for search engines.
 */
export function handleLinkClick(e: MouseEvent): void {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || !a.href) return;
  if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return;
  const path = pathFromPathname(url.pathname);
  if (!isRoute(path)) return;
  // Same page with only a #fragment (for example the skip link): let the browser handle it.
  if (url.hash && url.pathname === window.location.pathname && url.search === window.location.search) return;
  e.preventDefault();
  navigate(`${hrefFor(path)}${url.search}`);
}
