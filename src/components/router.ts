import { useEffect, useState } from 'react';

export interface RouteDef {
  path: string;
  label: string;
  title: string;
}

/** Hash routes (GitHub Pages serves a single index.html). */
export const ROUTES: RouteDef[] = [
  { path: '/', label: 'Home', title: 'How French Is It?' },
  { path: '/quiz', label: 'Quiz', title: 'Guess first – quiz' },
  { path: '/explorer', label: 'Explorer', title: 'Explorer' },
  { path: '/time', label: 'Time', title: 'Over time' },
  { path: '/compare', label: 'Compare', title: 'Compare countries' },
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
