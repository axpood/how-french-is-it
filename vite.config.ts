/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Public URL of the deployed site. GitHub Actions sets SITE_URL to
 * https://<owner>.github.io/how-french-is-it/ (see .github/workflows/deploy.yml).
 * Locally it falls back to a placeholder that docs/PUBLISH.md explains.
 */
const BASE = '/how-french-is-it/';
const SITE_URL = (process.env.SITE_URL ?? 'https://YOUR-GITHUB-USERNAME.github.io/how-french-is-it/').replace(/\/?$/, '/');

/** Writes sitemap.xml and robots.txt, and fills absolute URLs in index.html. */
function seoFiles(): Plugin {
  return {
    name: 'how-french-is-it:seo-files',
    transformIndexHtml(html) {
      return html.replaceAll('%SITE_URL%', SITE_URL);
    },
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}</loc>
    <lastmod>${today}</lastmod>
  </url>
</urlset>
`;
      const robots = `User-agent: *
Allow: /

Sitemap: ${SITE_URL}sitemap.xml
`;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
    },
  };
}

export default defineConfig({
  base: BASE,
  plugins: [react(), seoFiles()],
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 30000,
    css: false,
  },
});
