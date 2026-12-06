/** Public addresses of the project. */

export const REPO_URL = 'https://github.com/axpood/how-french-is-it';

/**
 * Address of the site: the canonical URL written into index.html at build time
 * (the GitHub Pages address on the live site), or the current origin locally.
 */
export function siteUrl(): string {
  if (typeof document !== 'undefined') {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
    if (canonical && /^https?:\/\//.test(canonical)) return canonical;
  }
  if (typeof window !== 'undefined') return `${window.location.origin}${import.meta.env.BASE_URL}`;
  return '';
}
