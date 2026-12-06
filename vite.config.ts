/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Public URL of the deployed site. GitHub Actions sets SITE_URL to
 * https://<owner>.github.io/how-french-is-it/ (see .github/workflows/deploy.yml).
 * Locally it falls back to the address of the live site.
 */
const BASE = '/how-french-is-it/';
const SITE_URL = (process.env.SITE_URL ?? 'https://axpood.github.io/how-french-is-it/').replace(/\/?$/, '/');

/**
 * Optional Google Search Console verification by meta tag: set GOOGLE_SITE_VERIFICATION to the code
 * Search Console gives you (only the content="…" value). Unset = no tag. See docs/SEO_GUIDE.md.
 */
const GOOGLE_SITE_VERIFICATION = (process.env.GOOGLE_SITE_VERIFICATION ?? '').trim();

/** Fills absolute URLs, the base path and the optional verification tag in index.html. */
function htmlPlaceholders(): Plugin {
  return {
    name: 'how-french-is-it:html-placeholders',
    transformIndexHtml(html) {
      const verification = /^[A-Za-z0-9_-]+$/.test(GOOGLE_SITE_VERIFICATION)
        ? `<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`
        : '';
      return html
        .replaceAll('%SITE_URL%', SITE_URL)
        .replaceAll('%BASE_PATH%', BASE)
        .replace('<!--google-site-verification-->', verification);
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  base: BASE,
  plugins: [react(), htmlPlaceholders()],
  define: {
    __SITE_URL__: JSON.stringify(SITE_URL),
    __BASE_PATH__: JSON.stringify(BASE),
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    // The server build (used only to pre-render the pages) must not copy public/ again.
    copyPublicDir: !isSsrBuild,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 30000,
    css: false,
  },
}));
