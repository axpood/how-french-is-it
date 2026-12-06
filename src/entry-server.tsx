/**
 * Build-time rendering of each page (used by scripts/prerender.mjs, never shipped to the browser).
 * The same components as in the browser are rendered with react-dom/server, so the HTML file of each
 * page already contains its title, text and tables; the browser then hydrates it.
 */
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { DataProvider, defaultDataset } from './components/DataContext';
import { ROUTES } from './components/router';
import { headTags } from './lib/seo';

export { ROUTES };
export const dataset = defaultDataset;

export function renderPage(path: string): string {
  return renderToString(
    <StrictMode>
      <DataProvider>
        <App initialPath={path} />
      </DataProvider>
    </StrictMode>,
  );
}

export function renderHead(path: string, siteUrl: string): string {
  return headTags(path, defaultDataset, siteUrl);
}
