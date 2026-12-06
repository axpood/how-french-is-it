import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './helpers';
import { defaultDataset } from '../src/components/DataContext';
import { finalScore, questionPoints, QUIZ_SECTORS, QUIZ_YEAR } from '../src/lib/quiz';
import { formatPercent } from '../src/lib/format';

const actual = (sectorId: string) => defaultDataset.shares.FRA[sectorId][String(QUIZ_YEAR)].FRA;
const label = (sectorId: string) => defaultDataset.sectors.find((s) => s.id === sectorId)!.label;

describe('Quiz, end to end', () => {
  it('plays all 8 questions, reveals each answer, shows the score and restarts', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    const guesses = [10, 40, 20, 30, 50, 55, 70, 0];
    const expectedPoints: number[] = [];

    for (let i = 0; i < QUIZ_SECTORS.length; i += 1) {
      const sectorId = QUIZ_SECTORS[i];
      expect(screen.getByText(`Question ${i + 1} of 8`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: label(sectorId) })).toBeInTheDocument();

      const slider = screen.getByRole('slider', { name: 'Your guess' });
      expect(slider).toHaveValue('50');
      fireEvent.change(slider, { target: { value: String(guesses[i]) } });
      expect(slider).toHaveAttribute('aria-valuetext', `${guesses[i]}%`);

      await user.click(screen.getByRole('button', { name: 'Reveal' }));
      expect(screen.getByRole('heading', { name: `Official figure: ${formatPercent(actual(sectorId))}` })).toHaveFocus();
      expect(slider).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Reveal' })).not.toBeInTheDocument();

      const points = questionPoints(guesses[i], actual(sectorId));
      expectedPoints.push(points);
      expect(screen.getByText(new RegExp(`You score ${points} points out of 100`))).toBeInTheDocument();
      // Two-sentence explanation and the five partners.
      expect(screen.getByText(new RegExp(`^In ${QUIZ_YEAR}, ${formatPercent(actual(sectorId)).replace('.', '\\.')} of the value`))).toBeInTheDocument();
      expect(within(screen.getByRole('list', { name: 'Where the rest of the value was added' })).getAllByRole('listitem')).toHaveLength(5);

      await user.click(screen.getByRole('button', { name: i === 7 ? 'See my score' : 'Next question' }));
    }

    const expected = Math.round(finalScore(expectedPoints));
    const scoreHeading = screen.getByRole('heading', { name: `Your score: ${expected} / 100` });
    expect(scoreHeading).toHaveFocus();
    const table = screen.getByRole('table', { name: /Your answers/ });
    expect(within(table).getAllByRole('row')).toHaveLength(1 + 8);
    expect(screen.getByText(/Best estimated:/)).toBeInTheDocument();
    expect(screen.getByText(/Least well estimated:/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText('Question 1 of 8')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Your guess' })).toHaveValue('50');
    expect(screen.queryByText(/Your score/)).not.toBeInTheDocument();
  });

  it('says "Close" for a guess within 5 points and "Off by" otherwise', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    const first = actual(QUIZ_SECTORS[0]); // computers and electronics, about 10%
    fireEvent.change(screen.getByRole('slider', { name: 'Your guess' }), { target: { value: String(Math.round(first)) } });
    await user.click(screen.getByRole('button', { name: 'Reveal' }));
    expect(screen.getByText('Close.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Your guess' }), { target: { value: '90' } });
    await user.click(screen.getByRole('button', { name: 'Reveal' }));
    expect(screen.getByText(/^Off by .* points\.$/)).toBeInTheDocument();
    expect(screen.getByText(/You overestimated by/)).toBeInTheDocument();
  });

  it('stores nothing about the player', async () => {
    const user = userEvent.setup();
    localStorage.clear();
    sessionStorage.clear();
    renderAt('/quiz');
    await user.click(screen.getByRole('button', { name: 'Reveal' }));
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });
});

describe('Quiz, keyboard only', () => {
  it('reaches the slider and the buttons with Tab and activates them with Enter', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    const slider = screen.getByRole('slider', { name: 'Your guess' });
    slider.focus();
    expect(slider).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Reveal' })).toHaveFocus();
    await user.keyboard('{Enter}');
    const result = screen.getByRole('heading', { name: /Official figure/ });
    expect(result).toHaveFocus();

    // From the result heading, Tab moves through the result card links, then to "Next question".
    let guard = 0;
    while (document.activeElement?.textContent !== 'Next question' && guard < 20) {
      await user.tab();
      guard += 1;
    }
    expect(screen.getByRole('button', { name: 'Next question' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { level: 2, name: label(QUIZ_SECTORS[1]) })).toHaveFocus();
  });

  it('starts with the skip link, which moves focus to the main content', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    await user.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(document.getElementById('main')).toHaveFocus();
  });

  it('the slider exposes min, max, step 1 and a readable value', () => {
    renderAt('/quiz');
    const slider = screen.getByRole('slider', { name: 'Your guess' });
    expect(slider).toHaveAttribute('min', '0');
    expect(slider).toHaveAttribute('max', '100');
    expect(slider).toHaveAttribute('step', '1');
    expect(slider).toHaveAttribute('aria-valuetext', '50%');
  });
});
