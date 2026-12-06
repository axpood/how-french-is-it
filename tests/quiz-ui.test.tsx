import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAt } from './helpers';
import { defaultDataset } from '../src/components/DataContext';
import { bestAndWorst, estimateSummary, finalScore, questionPoints, QUIZ_SECTORS, QUIZ_YEAR, summarySentence } from '../src/lib/quiz';
import { formatPercent } from '../src/lib/format';

const actual = (sectorId: string) => defaultDataset.shares.FRA[sectorId][String(QUIZ_YEAR)].FRA;
const label = (sectorId: string) => defaultDataset.sectors.find((s) => s.id === sectorId)!.label;
const slider = () => screen.getByRole('slider', { name: 'Your guess' });
const revealButton = () => screen.getByRole('button', { name: 'Reveal' });

type User = ReturnType<typeof userEvent.setup>;

/** Chooses a value with the keyboard only: Home, then Page Up (+10) and arrows (+1). */
async function choose(user: User, value: number) {
  slider().focus();
  await user.keyboard('{Home}');
  for (let i = 0; i < Math.floor(value / 10); i += 1) await user.keyboard('{PageUp}');
  for (let i = 0; i < value % 10; i += 1) await user.keyboard('{ArrowRight}');
}

/** Plays the 8 questions with the given guesses, keyboard only, and returns on the score screen. */
async function playAll(user: User, guesses: number[]) {
  for (let i = 0; i < QUIZ_SECTORS.length; i += 1) {
    await choose(user, guesses[i]);
    await user.tab();
    expect(revealButton()).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.tab();
    expect(screen.getByRole('button', { name: i === 7 ? 'See my score' : 'Next question' })).toHaveFocus();
    await user.keyboard('{Enter}');
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Quiz slider starts without a value', () => {
  it('shows no value, no thumb and a disabled Reveal button', async () => {
    const user = userEvent.setup();
    const { container } = renderAt('/quiz');
    expect(slider()).toHaveAttribute('aria-valuetext', 'No value chosen yet');
    expect(slider()).toHaveAttribute('aria-valuemin', '0');
    expect(slider()).toHaveAttribute('aria-valuemax', '100');
    expect(screen.getByText('Not chosen')).toBeInTheDocument();
    expect(screen.queryByText('50%')).not.toBeInTheDocument();
    expect(container.querySelector('.guess-slider__thumb')).toBeNull();

    expect(revealButton()).toHaveAttribute('aria-disabled', 'true');
    expect(revealButton()).toHaveAccessibleDescription('Choose a value on the bar first.');
    await user.click(revealButton());
    expect(screen.queryByRole('heading', { name: /Official figure/ })).not.toBeInTheDocument();
  });

  it('enables Reveal once a value is chosen with the keyboard', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    slider().focus();
    await user.keyboard('{ArrowRight}');
    expect(slider()).toHaveAttribute('aria-valuetext', '1%');
    expect(slider()).toHaveAttribute('aria-valuenow', '1');
    expect(revealButton()).not.toHaveAttribute('aria-disabled');
    await user.keyboard('{End}');
    expect(slider()).toHaveAttribute('aria-valuetext', '100%');
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(slider()).toHaveAttribute('aria-valuetext', '98%');
    await user.keyboard('{PageDown}');
    expect(slider()).toHaveAttribute('aria-valuetext', '88%');
    await user.keyboard('{Home}');
    expect(slider()).toHaveAttribute('aria-valuetext', '0%');
    await user.keyboard('{ArrowLeft}');
    expect(slider()).toHaveAttribute('aria-valuetext', '0%');
  });

  it('a first Home press chooses 0% (not ignored)', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    slider().focus();
    await user.keyboard('{Home}');
    expect(slider()).toHaveAttribute('aria-valuetext', '0%');
    expect(revealButton()).not.toHaveAttribute('aria-disabled');
  });

  it('chooses a value with a press on the bar (mouse or touch) and announces it', () => {
    renderAt('/quiz');
    const el = slider();
    el.getBoundingClientRect = () => ({ left: 100, width: 200, top: 0, right: 300, bottom: 48, height: 48, x: 100, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(el, { clientX: 150, pointerId: 1, pointerType: 'touch', button: 0 });
    expect(el).toHaveAttribute('aria-valuetext', '25%');
    fireEvent.pointerMove(el, { clientX: 260, pointerId: 1, pointerType: 'touch' });
    expect(el).toHaveAttribute('aria-valuetext', '80%');
    fireEvent.pointerUp(el, { clientX: 260, pointerId: 1, pointerType: 'touch' });
    expect(screen.getByText('Your guess: 80%')).toBeInTheDocument();
    expect(revealButton()).not.toHaveAttribute('aria-disabled');
  });
});

describe('Quiz, end to end (keyboard only)', () => {
  it('plays all 8 questions, moves focus to each result, shows the summary and restarts', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    const guesses = [10, 40, 20, 30, 50, 55, 70, 0];
    const results = QUIZ_SECTORS.map((id, i) => ({ sectorId: id, estimate: guesses[i], actual: actual(id), points: questionPoints(guesses[i], actual(id)) }));

    for (let i = 0; i < QUIZ_SECTORS.length; i += 1) {
      const sectorId = QUIZ_SECTORS[i];
      expect(screen.getByText(`Question ${i + 1} of 8`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: label(sectorId) })).toBeInTheDocument();
      expect(slider()).toHaveAttribute('aria-valuetext', 'No value chosen yet');
      await choose(user, guesses[i]);
      expect(slider()).toHaveAttribute('aria-valuetext', `${guesses[i]}%`);
      await user.tab();
      await user.keyboard('{Enter}');

      expect(screen.getByRole('heading', { name: `Official figure: ${formatPercent(actual(sectorId))}` })).toHaveFocus();
      expect(slider()).toHaveAttribute('aria-disabled', 'true');
      expect(screen.queryByRole('button', { name: 'Reveal' })).not.toBeInTheDocument();
      expect(screen.getByText(new RegExp(`You score ${results[i].points} points out of 100`))).toBeInTheDocument();
      expect(screen.getByText(new RegExp(`^In ${QUIZ_YEAR}, ${formatPercent(actual(sectorId)).replace('.', '\\.')} of the value`))).toBeInTheDocument();
      expect(within(screen.getByRole('list', { name: 'Where the rest of the value was added' })).getAllByRole('listitem')).toHaveLength(5);

      await user.tab();
      const nextName = i === 7 ? 'See my score' : 'Next question';
      expect(screen.getByRole('button', { name: nextName })).toHaveFocus();
      expect(screen.getAllByRole('button', { name: nextName })).toHaveLength(1);
      await user.keyboard('{Enter}');
    }

    const expected = Math.round(finalScore(results.map((r) => r.points)));
    expect(screen.getByRole('heading', { name: `Your score: ${expected} / 100` })).toHaveFocus();

    const { best, worst } = bestAndWorst(results);
    expect(screen.getByText('Best estimated').nextElementSibling).toHaveTextContent(best.map((r) => label(r.sectorId)).join(', '));
    expect(screen.getByText('Least well estimated').nextElementSibling).toHaveTextContent(worst.map((r) => label(r.sectorId)).join(', '));
    const sentence = summarySentence(estimateSummary(results), 'France');
    expect(screen.getByText(sentence)).toBeInTheDocument();

    const table = screen.getByRole('table', { name: /Your answers/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(8);
    rows.forEach((row, i) => {
      expect(within(row).getByRole('rowheader')).toHaveTextContent(label(QUIZ_SECTORS[i]));
      expect(row).toHaveTextContent(`${guesses[i]}%`);
      expect(row).toHaveTextContent(formatPercent(actual(QUIZ_SECTORS[i])));
      expect(row).toHaveTextContent(String(results[i].points));
    });

    await user.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText('Question 1 of 8')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: label(QUIZ_SECTORS[0]) })).toHaveFocus();
    expect(slider()).toHaveAttribute('aria-valuetext', 'No value chosen yet');
    expect(revealButton()).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByText(/Your score/)).not.toBeInTheDocument();
  });

  it('says "Close" for a guess within 5 points and "Off by" otherwise', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    await choose(user, Math.round(actual(QUIZ_SECTORS[0])));
    await user.click(revealButton());
    expect(screen.getByText('Close.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    await choose(user, 90);
    await user.click(revealButton());
    expect(screen.getByText(/^Off by .* points\.$/)).toBeInTheDocument();
    expect(screen.getByText(/You overestimated by/)).toBeInTheDocument();
  });

  it('starts with the skip link, which moves focus to the main content', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    await user.tab();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(document.getElementById('main')).toHaveFocus();
  });
});

describe('Quiz score: no regression', () => {
  // Expected values recorded with the scoring code BEFORE the phase 1 changes (commit 821c042).
  const cases = [
    { guesses: [10, 40, 20, 30, 50, 55, 70, 0], points: [100, 30, 91, 93, 84, 99, 96, 0], score: 74.125, shown: 74 },
    { guesses: [0, 0, 0, 0, 0, 0, 0, 0], points: [75, 70, 41, 32, 0, 0, 0, 0], score: 27.25, shown: 27 },
    { guesses: [100, 25, 33, 47, 81, 62, 90, 75], points: [0, 68, 77, 50, 7, 82, 54, 97], score: 54.375, shown: 54 },
  ];

  it.each(cases)('scoring functions give the recorded result for $guesses', ({ guesses, points, score }) => {
    const p = QUIZ_SECTORS.map((id, i) => questionPoints(guesses[i], actual(id)));
    expect(p).toEqual(points);
    expect(finalScore(p)).toBe(score);
  });

  it.each(cases)('the page shows the recorded score for $guesses', async ({ guesses, shown }) => {
    const user = userEvent.setup();
    renderAt('/quiz');
    await playAll(user, guesses);
    expect(screen.getByRole('heading', { name: `Your score: ${shown} / 100` })).toBeInTheDocument();
  });
});

describe('Copy my result', () => {
  const guesses = [10, 40, 20, 30, 50, 55, 70, 0];

  it('copies plain text with the score, best and worst sectors and the site address', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    // index.html carries the canonical address written at build time (see vite.config.ts).
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = 'https://axpood.github.io/how-french-is-it/';
    document.head.appendChild(canonical);
    renderAt('/quiz');
    await playAll(user, guesses);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await user.click(screen.getByRole('button', { name: 'Copy my result' }));
    expect(writeText).toHaveBeenCalledTimes(1);
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toBe(
      [
        'How French Is It? – my quiz result',
        'Score: 74 / 100',
        'Best estimated: Computers and electronics',
        'Least well estimated: Construction',
        'Try it: https://axpood.github.io/how-french-is-it/',
      ].join('\n'),
    );
    canonical.remove();
    expect(screen.getByRole('status')).toHaveTextContent('Your result was copied. Nothing was sent or saved.');
  });

  it('shows the text in a selectable field when the clipboard is not available', async () => {
    const user = userEvent.setup();
    renderAt('/quiz');
    await playAll(user, guesses);
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    await user.click(screen.getByRole('button', { name: 'Copy my result' }));
    const field = screen.getByLabelText(/Select the text below and copy it yourself/);
    expect(field).toHaveFocus();
    expect((field as HTMLTextAreaElement).value).toContain('Score: 74 / 100');
    expect(field).toHaveAttribute('readonly');
  });

  it('stores nothing about the player', async () => {
    const user = userEvent.setup();
    localStorage.clear();
    sessionStorage.clear();
    renderAt('/quiz');
    await playAll(user, guesses);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });
});
