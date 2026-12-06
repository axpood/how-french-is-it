import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axeViolations, renderAt } from './helpers';
import { defaultDataset } from '../src/components/DataContext';
import { createDataApi } from '../src/lib/data';
import { formatPercent } from '../src/lib/format';
import { AGGREGATE_SECTORS, overviewSentence, rankSectors } from '../src/lib/overview';
import { queryParams } from '../src/components/router';

const api = createDataApi(defaultDataset);
const label = (id: string) => api.getSector(id).label;

describe('rankSectors', () => {
  it('ranks the 10 detailed sectors from highest to lowest and keeps the 3 totals apart', () => {
    for (const country of ['FRA', 'NLD', 'DEU']) {
      for (const year of defaultDataset.years) {
        const { detailed, aggregates } = rankSectors(defaultDataset, country, year);
        expect(detailed).toHaveLength(10);
        expect(aggregates.map((a) => a.sectorId).sort()).toEqual([...AGGREGATE_SECTORS].sort());
        expect(detailed.some((d) => (AGGREGATE_SECTORS as readonly string[]).includes(d.sectorId))).toBe(false);
        for (let i = 1; i < detailed.length; i += 1) expect(detailed[i - 1].share).toBeGreaterThanOrEqual(detailed[i].share);
        for (const r of [...detailed, ...aggregates]) expect(r.share).toBe(api.getShare(country, r.sectorId, year));
        expect(new Set([...detailed, ...aggregates].map((r) => r.sectorId)).size).toBe(13);
      }
    }
  });

  it('writes the reading sentence from the ranking, and flags extrapolated years', () => {
    const { detailed } = rankSectors(defaultDataset, 'FRA', 2022);
    const top = detailed[0];
    const bottom = detailed[detailed.length - 1];
    const s = overviewSentence(defaultDataset, 'FRA', 2022);
    expect(s).toBe(
      `In 2022, the sector with the highest share added in France was ${label(top.sectorId).toLowerCase()} (${formatPercent(top.share)}) and the lowest was ${label(bottom.sectorId).toLowerCase()} (${formatPercent(bottom.share)}).`,
    );
    expect(overviewSentence(defaultDataset, 'NLD', 2024)).toMatch(/added in the Netherlands .* 2024 is an extrapolated estimate\.$/);
    expect(s).not.toMatch(/undefined|NaN/);
  });
});

describe('Overview page', () => {
  it('is in the menu between Explorer and Time', () => {
    renderAt('/overview');
    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link').map((a) => a.textContent);
    expect(links.indexOf('Overview')).toBe(links.indexOf('Explorer') + 1);
    expect(links.indexOf('Over time')).toBe(links.indexOf('Overview') + 1);
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
  });

  it('shows the 13 sectors, ranked, with the totals in a separate list, and a matching table', async () => {
    const user = userEvent.setup();
    renderAt('/overview');
    await user.selectOptions(screen.getByLabelText('Country where it was bought'), 'DEU');
    await user.selectOptions(screen.getByLabelText('Year'), '2015');
    const { detailed, aggregates } = rankSectors(defaultDataset, 'DEU', 2015);

    const ranked = screen.getByRole('list', { name: /10 detailed sectors, ranked, Germany, 2015/ });
    const totals = screen.getByRole('list', { name: /Totals, Germany, 2015/ });
    const rankedLinks = within(ranked).getAllByRole('link');
    const totalLinks = within(totals).getAllByRole('link');
    expect(rankedLinks).toHaveLength(10);
    expect(totalLinks).toHaveLength(3);
    detailed.forEach((r, i) => {
      expect(rankedLinks[i]).toHaveTextContent(r.label);
      expect(rankedLinks[i]).toHaveTextContent(formatPercent(r.share));
    });
    aggregates.forEach((r, i) => expect(totalLinks[i]).toHaveTextContent(r.label));

    const table = screen.getByRole('table', { name: /Germany, 2015: share of the value added in Germany, by sector/ });
    const bodyRows = within(table)
      .getAllByRole('row')
      .filter((row) => within(row).queryByRole('rowheader'));
    expect(bodyRows).toHaveLength(13);
    [...detailed, ...aggregates].forEach((r, i) => {
      expect(within(bodyRows[i]).getByRole('rowheader')).toHaveTextContent(r.label);
      expect(bodyRows[i]).toHaveTextContent(formatPercent(r.share));
    });
    expect(screen.getByText(overviewSentence(defaultDataset, 'DEU', 2015))).toBeInTheDocument();
  });

  it('flags extrapolated years', async () => {
    const user = userEvent.setup();
    renderAt('/overview');
    await user.selectOptions(screen.getByLabelText('Year'), '2023');
    expect(screen.getByText('2023 is an extrapolated estimate')).toBeInTheDocument();
    expect(screen.getByText(/2023 is an extrapolated estimate\.$/)).toBeInTheDocument();
  });

  it('links each bar to the Explorer with the same country, sector and year', async () => {
    const user = userEvent.setup();
    renderAt('/overview');
    await user.selectOptions(screen.getByLabelText('Country where it was bought'), 'NLD');
    const first = within(screen.getByRole('list', { name: /detailed sectors/ })).getAllByRole('link')[0];
    const params = queryParams(first.getAttribute('href')!);
    expect(first.getAttribute('href')!.startsWith('/how-french-is-it/explorer/?')).toBe(true);
    expect(params.get('country')).toBe('NLD');
    expect(params.get('year')).toBe('2022');
    expect(params.get('sector')).toBe(rankSectors(defaultDataset, 'NLD', 2022).detailed[0].sectorId);
  });

  it('has no serious or critical axe violation', async () => {
    renderAt('/overview');
    const v = await axeViolations();
    expect(v.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => x.id)).toEqual([]);
  });
});

describe('Overview and Explorer agree', () => {
  it.each([
    ['FRA', 'C29', 2022],
    ['NLD', 'C21', 2015],
    ['DEU', 'D', 2024],
  ] as const)('%s, %s, %s: the Explorer opened from the Overview link shows the same value', (country, sectorId, year) => {
    const { detailed, aggregates } = rankSectors(defaultDataset, country, year);
    const row = [...detailed, ...aggregates].find((r) => r.sectorId === sectorId)!;
    renderAt(`/explorer?country=${country}&sector=${sectorId}&year=${year}`);
    expect(screen.getByLabelText('Country where it was bought')).toHaveValue(country);
    expect(screen.getByLabelText('Sector')).toHaveValue(sectorId);
    expect(screen.getByLabelText('Year')).toHaveValue(String(year));
    expect(document.querySelector('.big-figure__value')).toHaveTextContent(formatPercent(row.share));
  });

  it('ignores invalid settings in the address', () => {
    renderAt('/explorer?country=XXX&sector=nope&year=1990');
    expect(screen.getByLabelText('Country where it was bought')).toHaveValue('FRA');
    expect(screen.getByLabelText('Sector')).toHaveValue('C29');
    expect(screen.getByLabelText('Year')).toHaveValue('2022');
  });
});
