/** Public addresses of the project. */

export const REPO_URL = 'https://github.com/axpood/how-french-is-it';

/**
 * Absolute address of the site (https://<owner>.github.io/how-french-is-it/), fixed at build time
 * from SITE_URL (see vite.config.ts and .github/workflows/deploy.yml).
 */
export function siteUrl(): string {
  return __SITE_URL__;
}

/** OECD attribution, used word for word on the Sources page and in the footer. */
export const OECD_ATTRIBUTION =
  'Source: OECD (2026), Trade in Value Added (TiVA) 2026 edition: Origin of value added in final demand. Shares, groupings and sentences are calculated by this site from the OECD data; the OECD does not endorse this site.';
