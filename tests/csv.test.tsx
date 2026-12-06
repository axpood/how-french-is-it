import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './helpers';
import { defaultDataset } from '../src/components/DataContext';
import { createDataApi } from '../src/lib/data';
import { formatPercent } from '../src/lib/format';
import { CSV_HEADER, csvFileName, domesticRows, toCsv } from '../src/lib/csv';

const api = createDataApi(defaultDataset);

let blobs: Blob[] = [];
let names: string[] = [];

beforeEach(() => {
  blobs = [];
  names = [];
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => (blobs.push(b), 'blob:test'), revokeObjectURL: () => {} }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    names.push(this.download);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Minimal RFC 4180 parser for the tests. */
function parse(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') continue;
    else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  return rows;
}

async function download(user: ReturnType<typeof userEvent.setup>, index = 0) {
  await user.click(screen.getAllByRole('button', { name: 'Download the data (CSV)' })[index]);
  expect(blobs).toHaveLength(1);
  const blob = blobs[0];
  expect(blob.type).toBe('text/csv;charset=utf-8');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 byte-order mark for spreadsheet programs
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); // strips the mark, fails on invalid UTF-8
  const rows = parse(text);
  expect(rows[0]).toEqual([...CSV_HEADER]);
  return { rows: rows.slice(1), name: names[0] };
}

const bodyRows = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .filter((r) => within(r).queryByRole('rowheader') && !/Total/.test(within(r).getByRole('rowheader').textContent ?? ''));

describe('CSV helpers', () => {
  it('quotes fields with commas and writes shares with full precision', () => {
    const rows = domesticRows(defaultDataset, [{ country: 'FRA', sectorId: 'C13T15', year: 2023 }]);
    const csv = toCsv(rows);
    expect(csv).toContain('"Textiles, clothing and leather"');
    expect(csv).toContain(String(api.getShare('FRA', 'C13T15', 2023)));
    expect(csv.endsWith('extrapolated\r\n')).toBe(true);
    expect(csvFileName('explorer', 'FRA', '_T', 2022)).toBe('how-french-is-it_explorer_FRA_-T_2022.csv');
  });
});

describe('Download the data (CSV): same lines and values as the table shown', () => {
  it('Explorer', async () => {
    const user = userEvent.setup();
    renderAt('/explorer?country=NLD&sector=C21&year=2024');
    const { rows, name } = await download(user);
    const table = screen.getByRole('table');
    const shown = bodyRows(table);
    expect(rows).toHaveLength(shown.length);
    const origins = api.getOrigins('NLD', 'C21', 2024);
    rows.forEach((r, i) => {
      expect(r.slice(0, 5)).toEqual(['NLD', 'Netherlands', 'C21', 'Pharmaceuticals', '2024']);
      expect(r[6]).toBe(origins[i].name);
      expect(within(shown[i]).getByRole('rowheader')).toHaveTextContent(r[6]);
      expect(Number(r[7])).toBe(origins[i].share);
      expect(shown[i]).toHaveTextContent(formatPercent(Number(r[7])));
      expect(r[8]).toBe('extrapolated');
    });
    expect(name).toBe('how-french-is-it_explorer_NLD_C21_2024.csv');
  });

  it('Overview', async () => {
    const user = userEvent.setup();
    renderAt('/overview');
    const { rows } = await download(user);
    const shown = bodyRows(screen.getByRole('table'));
    expect(rows).toHaveLength(13);
    expect(shown).toHaveLength(13);
    rows.forEach((r, i) => {
      expect(within(shown[i]).getByRole('rowheader')).toHaveTextContent(r[3]);
      expect(shown[i]).toHaveTextContent(formatPercent(Number(r[7])));
      expect(Number(r[7])).toBe(api.getShare('FRA', r[2], 2022));
      expect(r[8]).toBe('published');
    });
  });

  it('Over time, one sector then three sectors', async () => {
    const user = userEvent.setup();
    renderAt('/time');
    let { rows } = await download(user);
    let shown = bodyRows(screen.getByRole('table'));
    expect(rows).toHaveLength(shown.length);
    rows.forEach((r, i) => {
      expect(r[4]).toBe(within(shown[i]).getByRole('rowheader').textContent);
      expect(shown[i]).toHaveTextContent(formatPercent(Number(r[7])));
      expect(r[8]).toBe(api.isProjectionYear(Number(r[4])) ? 'extrapolated' : 'published');
    });

    blobs = [];
    await user.selectOptions(screen.getByLabelText('Sector 2 (optional)'), 'C26');
    await user.selectOptions(screen.getByLabelText('Sector 3 (optional)'), 'D');
    ({ rows } = await download(user));
    shown = bodyRows(screen.getByRole('table'));
    // One line per value shown: years × sectors.
    expect(rows).toHaveLength(shown.length * 3);
    rows.forEach((r, i) => {
      const row = shown[Math.floor(i / 3)];
      expect(within(row).getByRole('rowheader')).toHaveTextContent(r[4]);
      expect(row).toHaveTextContent(formatPercent(Number(r[7])));
    });
  });

  it('Compare, and Compare over time', async () => {
    const user = userEvent.setup();
    renderAt('/compare?sector=F&year=2021');
    let { rows } = await download(user);
    const shown = bodyRows(screen.getAllByRole('table')[0]);
    expect(rows).toHaveLength(3);
    rows.forEach((r, i) => {
      expect(within(shown[i]).getByRole('rowheader')).toHaveTextContent(r[1]);
      expect(shown[i]).toHaveTextContent(formatPercent(Number(r[7])));
    });

    await user.click(screen.getByRole('button', { name: 'Show the chart over time' }));
    blobs = [];
    ({ rows } = await download(user, 1));
    const yearRows = bodyRows(screen.getAllByRole('table')[1]);
    expect(rows).toHaveLength(yearRows.length * 3);
    rows.forEach((r, i) => expect(yearRows[Math.floor(i / 3)]).toHaveTextContent(formatPercent(Number(r[7]))));
  });

  it('sends nothing over the network and stores nothing', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    localStorage.clear();
    renderAt('/explorer');
    await download(user);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });
});

describe('Footer and Sources', () => {
  it('footer links to the repository, Sources, and states both licences', () => {
    renderAt('/');
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Source code on GitHub' })).toHaveAttribute('href', 'https://github.com/axpood/how-french-is-it');
    expect(within(footer).getByRole('link', { name: 'Sources' })).toHaveAttribute('href', '/how-french-is-it/sources/');
    expect(footer).toHaveTextContent('Code licence: MIT');
    expect(footer).toHaveTextContent('CC BY 4.0');
    expect(footer).toHaveTextContent('Source: OECD (2026), Trade in Value Added (TiVA) 2026 edition');
  });

  it('Sources explains how to rebuild the data', () => {
    renderAt('/sources');
    expect(screen.getByRole('heading', { name: 'Rebuild the data yourself' })).toBeInTheDocument();
    expect(screen.getByText('npm run build:data')).toBeInTheDocument();
  });
});
