import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderAt } from './helpers';
import { App } from '../src/App';
import { DataProvider, defaultDataset } from '../src/components/DataContext';
import { BASE, ROUTES, explorerHref, hrefFor, pathFromPathname, queryParams } from '../src/components/router';
import { canonicalUrl, headTags, jsonLdText, OECD_TIVA_EXPLORER_URL, pageMeta, SITE_NAME, structuredData } from '../src/lib/seo';
import { renderPage } from '../src/entry-server';

const SITE = 'https://axpood.github.io/how-french-is-it/';
const PATHS = ROUTES.map((r) => r.path);

describe('Path routing', () => {
  it('uses the project base path', () => {
    expect(BASE).toBe('/how-french-is-it/');
  });

  it('turns addresses into routes', () => {
    expect(pathFromPathname('/how-french-is-it/')).toBe('/');
    expect(pathFromPathname('/how-french-is-it')).toBe('/');
    expect(pathFromPathname('/how-french-is-it/index.html')).toBe('/');
    expect(pathFromPathname('/how-french-is-it/quiz/')).toBe('/quiz');
    expect(pathFromPathname('/how-french-is-it/quiz')).toBe('/quiz');
    expect(pathFromPathname('/how-french-is-it/quiz/index.html')).toBe('/quiz');
    expect(pathFromPathname('/how-french-is-it/quiz/extra/')).toBe('/quiz/extra');
    expect(pathFromPathname('/elsewhere/')).toBe('/elsewhere/');
  });

  it('builds real addresses with a final slash, keeping the settings in the query', () => {
    expect(hrefFor('/')).toBe('/how-french-is-it/');
    expect(hrefFor('/quiz')).toBe('/how-french-is-it/quiz/');
    expect(hrefFor('/explorer?country=NLD')).toBe('/how-french-is-it/explorer/?country=NLD');
    expect(explorerHref('DEU', 'C29', 2022)).toBe('/how-french-is-it/explorer/?country=DEU&sector=C29&year=2022');
    expect(queryParams('/how-french-is-it/explorer/?country=DEU&year=2022').get('country')).toBe('DEU');
  });
});

describe('Titles, descriptions and canonical addresses', () => {
  const metas = PATHS.map((p) => ({ path: p, meta: pageMeta(p, defaultDataset)! }));

  it('every page has a title of 50 to 60 characters ending with the site name', () => {
    for (const { path, meta } of metas) {
      expect(meta.title.length, `${path}: ${meta.title}`).toBeGreaterThanOrEqual(50);
      expect(meta.title.length, `${path}: ${meta.title}`).toBeLessThanOrEqual(60);
      expect(meta.title.endsWith(` · ${SITE_NAME}`), path).toBe(true);
    }
  });

  it('every page has a description of 120 to 155 characters', () => {
    for (const { path, meta } of metas) {
      expect(meta.description.length, `${path} (${meta.description.length}): ${meta.description}`).toBeGreaterThanOrEqual(120);
      expect(meta.description.length, `${path} (${meta.description.length}): ${meta.description}`).toBeLessThanOrEqual(155);
    }
  });

  it('titles and descriptions are unique and contain no figure or "undefined"', () => {
    expect(new Set(metas.map((m) => m.meta.title)).size).toBe(PATHS.length);
    expect(new Set(metas.map((m) => m.meta.description)).size).toBe(PATHS.length);
    for (const { path, meta } of metas) {
      expect(`${meta.title} ${meta.description}`, path).not.toMatch(/\d|undefined/);
    }
  });

  it('country names in descriptions come from the dataset', () => {
    expect(pageMeta('/compare', defaultDataset)!.description.startsWith('France, the Netherlands and Germany')).toBe(true);
    const renamed = { ...defaultDataset, countries: defaultDataset.countries.map((c) => (c.code === 'DEU' ? { ...c, name: 'Testland' } : c)) };
    expect(pageMeta('/compare', renamed)!.description).toContain('Testland');
  });

  it('canonical addresses are absolute, with a final slash, and never carry settings', () => {
    expect(canonicalUrl('/', SITE)).toBe(SITE);
    for (const p of PATHS.slice(1)) expect(canonicalUrl(p, SITE)).toBe(`${SITE}${p.slice(1)}/`);
  });

  it('the head of each page has exactly one title, description and canonical', () => {
    for (const p of PATHS) {
      const head = headTags(p, defaultDataset, SITE);
      expect(head.match(/<title>/g), p).toHaveLength(1);
      expect(head.match(/name="description"/g), p).toHaveLength(1);
      expect(head.match(/rel="canonical"/g), p).toHaveLength(1);
      expect(head, p).toContain(`<link rel="canonical" href="${canonicalUrl(p, SITE)}" />`);
      expect(head, p).not.toMatch(/noindex/);
    }
    expect(headTags('/nowhere', defaultDataset, SITE)).not.toContain('canonical');
  });
});

describe('Structured data (JSON-LD)', () => {
  it('every block is valid JSON once written into the page', () => {
    for (const p of PATHS) {
      for (const block of structuredData(p, defaultDataset, SITE)) {
        const text = jsonLdText(block);
        expect(text).not.toContain('<');
        expect(JSON.parse(text)['@context']).toBe('https://schema.org');
      }
    }
  });

  it('WebSite on the home page only, BreadcrumbList on every sub-page', () => {
    const types = (p: string) => structuredData(p, defaultDataset, SITE).map((b) => (b as { '@type': string })['@type']);
    expect(types('/')).toEqual(['WebSite']);
    for (const p of PATHS.slice(1)) expect(types(p), p).toContain('BreadcrumbList');
    const crumbs = structuredData('/time', defaultDataset, SITE)[0] as { itemListElement: { name: string; item: string }[] };
    expect(crumbs.itemListElement.map((i) => [i.name, i.item])).toEqual([
      ['Home', SITE],
      ['Over time', `${SITE}time/`],
    ]);
  });

  it('Dataset on the Sources page, with coverage taken from dataset.json', () => {
    const blocks = structuredData('/sources', defaultDataset, SITE) as Record<string, unknown>[];
    const ds = blocks.find((b) => b['@type'] === 'Dataset')!;
    expect(ds.license).toBe('https://creativecommons.org/licenses/by/4.0/');
    expect(ds.temporalCoverage).toBe(`${defaultDataset.years[0]}/${defaultDataset.years[defaultDataset.years.length - 1]}`);
    expect(ds.temporalCoverage).toBe('1995/2024');
    expect((ds.spatialCoverage as { name: string }[]).map((p) => p.name)).toEqual(['France', 'Netherlands', 'Germany']);
    expect(String(ds.description)).toContain('TiVA 2026 edition');
    expect(String(ds.description).length).toBeGreaterThanOrEqual(50);
    // Google's Rich Results Test treats the source as a Dataset too: it needs its own description.
    const source = ds.isBasedOn as Record<string, unknown>;
    expect(String(source.description).length).toBeGreaterThanOrEqual(50);
    expect(source.license).toBe('https://creativecommons.org/licenses/by/4.0/');
    for (const p of PATHS.filter((x) => x !== '/sources')) {
      expect(structuredData(p, defaultDataset, SITE).some((b) => (b as { '@type': string })['@type'] === 'Dataset'), p).toBe(false);
    }
  });

  it('the OECD address in the Dataset block is the one listed on the Sources page', () => {
    renderAt('/sources');
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(OECD_TIVA_EXPLORER_URL);
  });
});

describe('Redirect of old hash addresses (inline script in index.html)', () => {
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)![1].replace('%BASE_PATH%', '/how-french-is-it/');
  const run = (hash: string) => {
    const replace = vi.fn();
    new Function('window', script)({ location: { hash, replace }, addEventListener: () => {} });
    return replace.mock.calls.map((c) => c[0]);
  };

  it('also redirects when only the fragment changes on an open page', () => {
    const replace = vi.fn();
    const listeners: Record<string, () => void> = {};
    const win = { location: { hash: '', replace }, addEventListener: (type: string, fn: () => void) => (listeners[type] = fn) };
    new Function('window', script)(win);
    expect(replace).not.toHaveBeenCalled();
    win.location.hash = '#/method';
    listeners.hashchange();
    expect(replace).toHaveBeenCalledWith('/how-french-is-it/method/');
  });

  it('sends each old route to its real address', () => {
    expect(run('#/')).toEqual(['/how-french-is-it/']);
    expect(run('#/quiz')).toEqual(['/how-french-is-it/quiz/']);
    for (const p of PATHS.slice(1)) expect(run(`#${p}`)).toEqual([`/how-french-is-it${p}/`]);
  });

  it('keeps the settings', () => {
    expect(run('#/explorer?country=NLD&sector=C10T12&year=2022')).toEqual(['/how-french-is-it/explorer/?country=NLD&sector=C10T12&year=2022']);
    expect(run('#/time?country=FRA&sectors=C29,D&year=2020')).toEqual(['/how-french-is-it/time/?country=FRA&sectors=C29,D&year=2020']);
  });

  it('does nothing for ordinary fragments or no fragment (no loop)', () => {
    expect(run('')).toEqual([]);
    expect(run('#main')).toEqual([]);
    expect(run('#l2')).toEqual([]);
  });

  it('sends odd values to the home page', () => {
    expect(run('#/<script>')).toEqual(['/how-french-is-it/']);
    expect(run('#//evil.example')).toEqual(['/how-french-is-it/']);
  });
});

describe('Navigation without reloading', () => {
  it('a click on a menu link changes the page, the address and the head', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('link', { name: 'Method' }));
    expect(window.location.pathname).toBe('/how-french-is-it/method/');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/method/i);
    expect(document.title).toBe(pageMeta('/method', defaultDataset)!.title);
    expect(document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href).toBe(`${SITE}method/`);
    await act(async () => {
      window.history.back();
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(window.location.pathname).toBe('/how-french-is-it/');
  });

  it('a link with settings opens the Explorer with those settings', async () => {
    const user = userEvent.setup();
    renderAt('/overview');
    const link = screen.getAllByRole('link').find((a) => a.getAttribute('href')!.startsWith('/how-french-is-it/explorer/?'))!;
    const expected = queryParams(link.getAttribute('href')!);
    await user.click(link);
    expect(window.location.pathname).toBe('/how-french-is-it/explorer/');
    expect(queryParams().get('sector')).toBe(expected.get('sector'));
    expect(queryParams().get('country')).toBe(expected.get('country'));
  });
});

describe('Pre-rendered HTML', () => {
  it.each(PATHS)('%s renders its main content on the server and hydrates without error', async (path) => {
    const html = renderPage(path);
    expect(html.match(/<h1/g), path).toHaveLength(1);
    expect(html).not.toContain('undefined');
    window.history.replaceState(null, '', hrefFor(path));
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    const errors: unknown[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args));
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(
        container,
        <StrictMode>
          <DataProvider>
            <App />
          </DataProvider>
        </StrictMode>,
        { onRecoverableError: (e) => errors.push(e) },
      );
    });
    spy.mockRestore();
    expect(errors, path).toEqual([]);
    act(() => root!.unmount());
    container.remove();
  });

  it('the not-found page renders with a link to the home page', () => {
    const html = renderPage('/nowhere');
    expect(html).toContain('Page not found');
    expect(html).toContain('href="/how-french-is-it/"');
  });
});
