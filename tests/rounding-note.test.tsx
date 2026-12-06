import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './helpers';
import { ROUNDING_NOTE } from '../src/components/ui';
import { defaultDataset } from '../src/components/DataContext';
import { computeFindings } from '../src/lib/findings';

/** A difference shown as a number of points with one decimal ("29.2 points", "Off by 28.0 points"), or a "Gap" column. */
const showsDifference = (text: string) => /\d+\.\d points?\b/.test(text) || /Gap \(points\)/.test(text);
const noteCount = () => screen.queryAllByText(ROUNDING_NOTE).length;

describe('Rounding note next to differences', () => {
  it('uses the exact wording', () => {
    expect(ROUNDING_NOTE).toBe('Differences are computed from unrounded values, so they can differ by 0.1 from the difference of the rounded figures.');
  });

  it('Findings: the note sits right under the figure of each finding that shows a difference', () => {
    renderAt('/findings');
    const kinds = computeFindings(defaultDataset).map((f) => f.kind);
    screen.getAllByRole('article').forEach((article, i) => {
      const figure = article.querySelector('.finding__figure')!;
      const hasDifference = kinds[i] !== 'highest';
      expect(showsDifference(figure.textContent ?? ''), kinds[i]).toBe(hasDifference);
      if (hasDifference) {
        expect(figure.nextElementSibling).toHaveTextContent(ROUNDING_NOTE);
        expect(within(article).getAllByText(ROUNDING_NOTE)).toHaveLength(1);
      } else {
        expect(within(article).queryByText(ROUNDING_NOTE)).toBeNull();
      }
    });
  });

  it('the gap shown on Findings is the unrounded difference, unchanged', () => {
    const gap = computeFindings(defaultDataset)[2];
    expect(gap.gap).toBe(Math.abs(gap.home - gap.partner));
  });

  it('Quiz: the note is shown with the answer (official figure and gap) and under the recap table', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    expect(noteCount()).toBe(0); // no difference shown before Reveal
    for (let i = 0; i < 8; i += 1) {
      screen.getByRole('slider', { name: 'Your guess' }).focus();
      await user.keyboard('{End}');
      await user.click(screen.getByRole('button', { name: 'Reveal' }));
      expect(showsDifference(document.querySelector('.feedback')!.textContent ?? '')).toBe(true);
      expect(document.querySelector('.feedback')!.nextElementSibling).toHaveTextContent(ROUNDING_NOTE);
      expect(noteCount()).toBe(1);
      await user.click(screen.getByRole('button', { name: i === 7 ? 'See my score' : 'Next question' }));
    }
    expect(screen.getByRole('columnheader', { name: 'Gap (points)' })).toBeInTheDocument();
    expect(noteCount()).toBe(1);
  });

  it.each(['/', '/explorer', '/overview', '/time', '/compare', '/method', '/limitations', '/sources'])(
    '%s: the note appears if and only if a difference in points is displayed',
    (path) => {
      renderAt(path);
      const text = document.querySelector('main')!.textContent ?? '';
      expect(noteCount() > 0, path).toBe(showsDifference(text));
    },
  );

  it('Compare over time (panel open): no difference is displayed, so no note', async () => {
    const user = userEvent.setup();
    renderAt('/compare');
    await user.click(screen.getByRole('button', { name: 'Show the chart over time' }));
    const text = document.querySelector('main')!.textContent ?? '';
    expect(showsDifference(text)).toBe(false);
    expect(noteCount()).toBe(0);
  });
});
