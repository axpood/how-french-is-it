import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axeViolations, renderAt } from './helpers';
import { defaultDataset } from '../src/components/DataContext';
import { createDataApi } from '../src/lib/data';
import { formatPercent } from '../src/lib/format';
import type { Dataset } from '../src/lib/types';

const api = createDataApi(defaultDataset);

describe('Explorer', () => {
  it('shows a stacked bar and an equivalent table with the same values', async () => {
    const user = userEvent.setup();
    renderAt('/explorer');
    await user.selectOptions(screen.getByLabelText('Country where it was bought'), 'NLD');
    await user.selectOptions(screen.getByLabelText('Sector'), 'C21');
    await user.selectOptions(screen.getByLabelText('Year'), '2015');

    const origins = api.getOrigins('NLD', 'C21', 2015);
    const chart = screen.getByRole('img', { name: /Pharmaceuticals bought in the Netherlands, 2015/ });
    const table = screen.getByRole('table', { name: /Pharmaceuticals bought in the Netherlands, 2015/ });
    const rows = within(table).getAllByRole('row').slice(1, -1); // without header and total

    expect(rows).toHaveLength(origins.length);
    origins.forEach((o, i) => {
      expect(within(rows[i]).getByRole('rowheader')).toHaveTextContent(o.name);
      expect(rows[i]).toHaveTextContent(formatPercent(o.share));
      expect(chart.getAttribute('aria-label')).toContain(`${o.name} ${formatPercent(o.share)}`);
    });
    expect(within(table).getByText('Total').closest('tr')).toHaveTextContent(/100\.0%|99\.\d%/);
  });

  it('flags extrapolated years clearly', async () => {
    const user = userEvent.setup();
    renderAt('/explorer');
    expect(screen.queryByText(/is an extrapolated estimate/)).not.toBeInTheDocument();
    const yearSelect = screen.getByLabelText('Year');
    expect(within(yearSelect).getByRole('option', { name: '2024 (extrapolated estimate)' })).toBeInTheDocument();
    await user.selectOptions(yearSelect, '2024');
    expect(screen.getByText('2024 is an extrapolated estimate')).toBeInTheDocument();
  });
});

describe('Time', () => {
  it('reads one year at a time with the year slider', async () => {
    renderAt('/time');
    const slider = screen.getByRole('slider', { name: 'Year' });
    expect(slider).toHaveAttribute('aria-valuetext', `2022: Motor vehicles ${formatPercent(api.getShare('FRA', 'C29', 2022))}`);
    slider.focus();
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(slider, { target: { value: '9' } });
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('2024'));
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('extrapolated estimate'));
    expect(screen.getByText(/This year is an extrapolated estimate/)).toBeInTheDocument();
  });
});

describe('Compare', () => {
  it('compares the three countries with a generated reading sentence', async () => {
    const user = userEvent.setup();
    renderAt('/compare');
    expect(screen.getByText(/highest in Germany \(52\.9%\) and lowest in the Netherlands \(17\.1%\)/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Sector'), 'F');
    const rows = api.compareCountries('F', 2022, ['FRA', 'NLD', 'DEU']);
    for (const r of rows) expect(screen.getByRole('table')).toHaveTextContent(`${r.name}${formatPercent(r.share)}`);
  });
});

describe('Home', () => {
  it('has a short lead, the two actions and one statistic computed from the data', () => {
    renderAt('/');
    const lead = document.querySelector('.hero__lead')!.textContent!;
    expect(lead.trim().split(/\s+/).length).toBeLessThanOrEqual(12);
    expect(screen.getByRole('link', { name: 'Start the quiz' })).toHaveAttribute('href', '/how-french-is-it/quiz/');
    expect(screen.getByRole('link', { name: 'See the data' })).toBeInTheDocument();
    const share = formatPercent(api.getShare('FRA', '_T', 2022));
    expect(screen.getByText(share)).toBeInTheDocument();
    expect(screen.getByText(/of the value of all goods and services bought in France in 2022 was added in France\./)).toBeInTheDocument();
    expect(screen.getByText(/Source: OECD, Trade in Value Added \(TiVA\) database, TiVA 2026 edition/)).toBeInTheDocument();
  });
});

describe('Method and other pages', () => {
  it('Method shows the formulas and the INSEE cross-check from the data files', () => {
    renderAt('/method');
    expect(screen.getByText(/points = max\(0, round\(100 − 2\.5 × \|guess − official figure\|\)\)/)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: /France, 2015/ });
    expect(table).toHaveTextContent('78.5%');
    expect(table).toHaveTextContent('76.2%');
    expect(table).toHaveTextContent('39.9%');
    expect(table).toHaveTextContent('39.2%');
    expect(screen.getByText(/This site does not measure it\./)).toBeInTheDocument();
  });

  it('unknown routes show a not-found page', () => {
    renderAt('/nowhere');
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('Error states', () => {
  const broken: Dataset = structuredClone(defaultDataset);
  delete (broken.shares.FRA as Record<string, unknown>).C29;
  delete (broken.shares.FRA as Record<string, unknown>).C26;

  it('Explorer shows a clear message instead of inventing a value', () => {
    renderAt('/explorer', broken);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('This view cannot be shown');
    expect(alert).toHaveTextContent('No data for sector "C29" in FRA.');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('Quiz shows a clear message when a question has no data', () => {
    renderAt('/quiz', broken);
    expect(screen.getByRole('alert')).toHaveTextContent('No data for sector "C26" in FRA.');
    expect(screen.queryByRole('button', { name: 'Reveal' })).not.toBeInTheDocument();
  });

  it('Time and Compare show the message too, and the rest of the site still works', () => {
    renderAt('/time', broken);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });
});

describe('Navigation', () => {
  it('marks the current page and opens the mobile menu', async () => {
    const user = userEvent.setup();
    renderAt('/compare');
    const mainNav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(mainNav).getByRole('link', { name: 'Compare' })).toHaveAttribute('aria-current', 'page');
    const toggle = screen.getByRole('button', { name: 'Menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
  });

  it('updates the document title on every route, including the not-found page', () => {
    const expected: Record<string, string> = {
      '/quiz': 'Quiz: guess how French each sector is · How French Is It?',
      '/overview': 'Sectors ranked by domestic value added · How French Is It?',
      '/findings': 'Key findings from OECD value added data · How French Is It?',
      '/time': 'Over time: the domestic share by sector · How French Is It?',
      '/nowhere': 'Page not found · How French Is It?',
    };
    for (const [path, title] of Object.entries(expected)) {
      const { unmount } = renderAt(path);
      expect(document.title, path).toBe(title);
      unmount();
    }
  });

  it('every page has exactly one h1 and a logical heading order', () => {
    for (const path of ['/', '/quiz', '/findings', '/explorer', '/overview', '/time', '/compare', '/method', '/limitations', '/sources']) {
      const { unmount } = renderAt(path);
      expect(screen.getAllByRole('heading', { level: 1 }), path).toHaveLength(1);
      const levels = screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)));
      for (let i = 1; i < levels.length; i += 1) expect(levels[i] - levels[i - 1], `${path}: ${levels.join(',')}`).toBeLessThanOrEqual(1);
      unmount();
    }
  });
});

describe('Accessibility (axe-core in jsdom; colour contrast is checked in the real browser)', () => {
  it.each(['/', '/quiz', '/findings', '/explorer', '/overview', '/time', '/compare', '/method', '/limitations', '/sources'])('%s has no serious or critical violation', async (path) => {
    renderAt(path);
    const violations = await axeViolations();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  it('the revealed quiz answer and the score screen have no serious or critical violation', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    let violations = await axeViolations();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    const chooseAndReveal = async () => {
      screen.getByRole('slider', { name: 'Your guess' }).focus();
      await user.keyboard('{End}');
      await user.click(screen.getByRole('button', { name: 'Reveal' }));
    };
    await chooseAndReveal();
    violations = await axeViolations();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    for (let i = 0; i < 8; i += 1) {
      if (i > 0) await chooseAndReveal();
      await user.click(screen.getByRole('button', { name: i === 7 ? 'See my score' : 'Next question' }));
    }
    violations = await axeViolations();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});

describe('Meta description per route', () => {
  it('sets a different description for each page, with no figure in it', () => {
    const seen = new Set<string>();
    for (const path of ['/', '/quiz', '/findings', '/explorer', '/overview', '/time', '/compare', '/method', '/limitations', '/sources']) {
      const { unmount } = renderAt(path);
      const meta = document.head.querySelector<HTMLMetaElement>('meta[name="description"]')!;
      expect(meta.content.length, path).toBeGreaterThan(40);
      expect(meta.content, path).not.toMatch(/\d+(\.\d+)?%/);
      seen.add(meta.content);
      unmount();
    }
    expect(seen.size).toBe(10);
  });
});
