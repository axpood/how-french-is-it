import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axeViolations, renderAt } from './helpers';
import { defaultDataset } from '../src/components/DataContext';
import { createDataApi } from '../src/lib/data';
import { formatNumber1, formatPercent } from '../src/lib/format';
import { computeFindings, findingText, latestPublishedYear } from '../src/lib/findings';
import { queryParams } from '../src/components/router';
import type { Dataset } from '../src/lib/types';

const api = createDataApi(defaultDataset);

/** Small synthetic dataset: same structure, values replaced so the expected findings are known in advance. */
function testDataset(): Dataset {
  const ds: Dataset = structuredClone(defaultDataset);
  const set = (country: string, sector: string, year: number, value: number) => {
    ds.shares[country][sector][String(year)][country] = value;
  };
  for (const c of ['FRA', 'NLD', 'DEU']) for (const s of ds.sectors) for (const y of ds.years) set(c, s.id, y, 50);
  set('FRA', 'C21', 1995, 80); // falls by 60 points to 2022 -> biggest fall
  set('FRA', 'C21', 2022, 20);
  set('FRA', 'C21', 2024, 5); // extrapolated year: must be ignored
  set('FRA', 'I', 2022, 95); // highest in 2022
  set('DEU', 'I', 2022, 90); // keeps the I gap small (5 points)
  set('FRA', 'Q', 2024, 99); // extrapolated year: must be ignored
  set('DEU', 'F', 2022, 10); // FRA 50 vs DEU 10 -> gap 40 (C21: 20 vs 50 = 30)
  set('FRA', '_T', 2022, 1); // totals must never be picked
  set('FRA', 'C', 1995, 99);
  return ds;
}

describe('Findings: fixed rules', () => {
  it('recomputes the three findings on a test dataset', () => {
    const ds = testDataset();
    const [fall, highest, gap] = computeFindings(ds);
    expect(latestPublishedYear(ds)).toBe(2022);
    expect(fall).toMatchObject({ sectorId: 'C21', from: 80, to: 20, change: -60, startYear: 1995, endYear: 2022 });
    expect(highest).toMatchObject({ sectorId: 'I', share: 95, year: 2022 });
    expect(gap).toMatchObject({ sectorId: 'F', home: 50, partner: 10, gap: 40, year: 2022 });
  });

  it('handles the case where no sector fell, and an exact tie on the gap', () => {
    const ds = testDataset();
    for (const s of ds.sectors) {
      ds.shares.FRA[s.id]['1995'].FRA = 10;
      ds.shares.DEU[s.id]['2022'].DEU = ds.shares.FRA[s.id]['2022'].FRA;
    }
    const [fall, , gap] = computeFindings(ds);
    const t = findingText(ds, fall);
    expect(t.title).toBe('No sector fell since 1995');
    expect(t.sentence).toMatch(/^No detailed sector saw/);
    expect(findingText(ds, gap).title).toBe('No gap with Germany in 2022');
  });

  it('the templates never produce "undefined" or "NaN", on the real data and on the test data', () => {
    for (const ds of [defaultDataset, testDataset()]) {
      for (const f of computeFindings(ds)) {
        const t = findingText(ds, f);
        for (const part of Object.values(t)) expect(part).not.toMatch(/undefined|NaN|null/);
      }
    }
  });

  it('matches the real data', () => {
    const [fall, highest, gap] = computeFindings(defaultDataset);
    expect(fall.from).toBe(api.getShare('FRA', fall.sectorId, 1995));
    expect(fall.to).toBe(api.getShare('FRA', fall.sectorId, 2022));
    expect(highest.share).toBe(api.getShare('FRA', highest.sectorId, 2022));
    expect(gap.gap).toBeCloseTo(Math.abs(api.getShare('FRA', gap.sectorId, 2022) - api.getShare('DEU', gap.sectorId, 2022)), 10);
  });
});

describe('Findings page', () => {
  it('shows exactly three findings, each with a figure, a year, a mini chart, a link and the sector note', () => {
    renderAt('/findings');
    const items = screen.getAllByRole('article');
    expect(items).toHaveLength(3);
    const findings = computeFindings(defaultDataset);
    items.forEach((item, i) => {
      const t = findingText(defaultDataset, findings[i]);
      expect(within(item).getByRole('heading', { level: 2 })).toHaveTextContent(t.title);
      expect(item).toHaveTextContent(t.figure);
      expect(item).toHaveTextContent('2022');
      expect(within(item).getByRole('img')).toBeInTheDocument();
      expect(item).toHaveTextContent('This describes a whole sector, not a product or a brand.');
      expect(within(item).getByRole('link', { name: 'Limitations' })).toHaveAttribute('href', '/how-french-is-it/limitations/');
      expect(item.textContent).not.toMatch(/undefined|NaN/);
    });
    const [fall, highest, gap] = findings;
    expect(within(items[0]).getByRole('link', { name: /over time/ }).getAttribute('href')).toBe(`/how-french-is-it/time/?country=FRA&sectors=${fall.sectorId}&year=2022`);
    expect(queryParams(within(items[1]).getByRole('link', { name: /Explorer/ }).getAttribute('href')!).get('sector')).toBe(highest.sectorId);
    expect(within(items[2]).getByRole('link', { name: /Compare/ }).getAttribute('href')).toBe(`/how-french-is-it/compare/?sector=${gap.sectorId}&year=2022`);
    expect(items[2]).toHaveTextContent(`${formatNumber1(gap.gap)} points`);
  });

  it('works with the test dataset too', () => {
    renderAt('/findings', testDataset());
    const items = screen.getAllByRole('article');
    expect(items[0]).toHaveTextContent('−60.0 points');
    expect(items[1]).toHaveTextContent('95.0%');
    expect(items[2]).toHaveTextContent('40.0 points');
  });

  it('has no serious or critical axe violation', async () => {
    renderAt('/findings');
    const v = await axeViolations();
    expect(v.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id)).toEqual([]);
  });
});

describe('Over time: up to three sectors', () => {
  it('draws the chosen sectors and the table has the same values', async () => {
    const user = userEvent.setup();
    renderAt('/time');
    await user.selectOptions(screen.getByLabelText('Sector 2 (optional)'), 'C26');
    await user.selectOptions(screen.getByLabelText('Sector 3 (optional)'), 'Q');
    const chart = screen.getByRole('img', { name: /Share of the value bought in France that was added in France/ });
    const table = screen.getByRole('table', { name: /France: share of the value added in France, by year/ });
    const header = within(table).getAllByRole('columnheader').map((h) => h.textContent);
    expect(header).toEqual(['Year', 'Motor vehicles', 'Computers and electronics', 'Health and social care', 'Status']);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(defaultDataset.years.length);
    defaultDataset.years.forEach((y, i) => {
      for (const id of ['C29', 'C26', 'Q']) {
        const v = formatPercent(api.getShare('FRA', id, y));
        expect(rows[i]).toHaveTextContent(v);
        expect(chart.getAttribute('aria-label')).toContain(`${y} ${v}`);
      }
      expect(rows[i]).toHaveTextContent(api.isProjectionYear(y) ? 'Extrapolated estimate' : 'Published estimate');
    });
    expect(screen.getByText(/the share of the value bought in France that was added in France was .* for motor vehicles, .* for computers and electronics and .* for health and social care services\./)).toBeInTheDocument();
  });

  it('never offers the same sector twice and keeps at least one sector', async () => {
    const user = userEvent.setup();
    renderAt('/time');
    const second = screen.getByLabelText('Sector 2 (optional)');
    expect(within(second).queryByRole('option', { name: 'Motor vehicles' })).toBeNull();
    expect(within(screen.getByLabelText('Sector 1')).queryByRole('option', { name: 'None' })).toBeNull();
    await user.selectOptions(second, 'C26');
    await user.selectOptions(screen.getByLabelText('Sector 2 (optional)'), '');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Year', 'Motor vehicles', 'Status']);
  });

  it('marks extrapolated years with a dashed line and an "Extrapolated" label on the chart', () => {
    const { container } = renderAt('/time');
    expect(container.querySelector('svg .band')).not.toBeNull();
    expect(within(container.querySelector('.line-chart svg') as HTMLElement).getByText('Extrapolated')).toBeInTheDocument();
    expect(container.querySelector('.line-chart path[stroke-dasharray]')).not.toBeNull();
    expect(screen.getByText('Extrapolated estimate (shaded area)')).toBeInTheDocument();
  });

  it('reads its settings from the address (link from the Findings page)', () => {
    renderAt('/time?country=NLD&sectors=C21,F&year=2015');
    expect(screen.getByLabelText('Country where it was bought')).toHaveValue('NLD');
    expect(screen.getByLabelText('Sector 1')).toHaveValue('C21');
    expect(screen.getByLabelText('Sector 2 (optional)')).toHaveValue('F');
    expect(screen.getByRole('slider', { name: 'Year' })).toHaveAttribute('aria-valuetext', expect.stringMatching(/^2015: Pharmaceuticals/));
  });
});

describe('Compare: optional chart over time', () => {
  it('keeps the existing chart and adds the three countries over all years on request', async () => {
    const user = userEvent.setup();
    renderAt('/compare?sector=F&year=2020');
    expect(screen.getByRole('img', { name: /construction work added in the country where it was bought, 2020/ })).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Show the chart over time' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table', { name: /1995 to 2024/ })).toBeNull();
    await user.click(toggle);
    expect(screen.getByRole('button', { name: 'Hide the chart over time' })).toHaveAttribute('aria-expanded', 'true');
    const table = screen.getByRole('table', { name: /1995 to 2024/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(defaultDataset.years.length);
    defaultDataset.years.forEach((y, i) => {
      for (const c of ['FRA', 'NLD', 'DEU']) expect(rows[i]).toHaveTextContent(formatPercent(api.getShare(c, 'F', y)));
    });
    expect(screen.getByRole('img', { name: /1995 to 2024\. France: 1995/ })).toBeInTheDocument();
  });
});

describe('No regression on existing pages', () => {
  it.each(['/', '/quiz', '/explorer', '/overview', '/findings', '/time', '/compare', '/method', '/limitations', '/sources'])(
    '%s renders with one h1 and no "undefined" or "NaN"',
    (path) => {
      renderAt(path);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(document.body.textContent).not.toMatch(/undefined|NaN/);
    },
  );
});
