import { describe, expect, it } from 'vitest';
import {
  bestAndWorst,
  CLOSE_THRESHOLD,
  estimateSummary,
  resultText,
  summarySentence,
  finalScore,
  gapFeedback,
  questionPoints,
  QUIZ_SECTORS,
  QUIZ_YEAR,
  type QuestionResult,
} from '../src/lib/quiz';

describe('questionPoints: max(0, round(100 − 2.5 × |estimate − actual|))', () => {
  it('gives 100 for an exact guess', () => {
    expect(questionPoints(23.8, 23.8)).toBe(100);
    expect(questionPoints(0, 0)).toBe(100);
    expect(questionPoints(100, 100)).toBe(100);
  });

  it('gives 0 when the gap is 40 points or more', () => {
    expect(questionPoints(60, 20)).toBe(0);
    expect(questionPoints(0, 76.2)).toBe(0);
    expect(questionPoints(100, 0)).toBe(0);
  });

  it('applies the formula at the boundaries (rounding half up)', () => {
    // gap 0.2 -> 99.5 -> 100
    expect(questionPoints(24, 23.8)).toBe(100);
    // gap 0.4 -> 99 -> 99
    expect(questionPoints(24, 23.6)).toBe(99);
    // gap 39.8 -> 0.5 -> 1
    expect(questionPoints(60, 20.2)).toBe(1);
    // gap 39.9 -> 0.25 -> 0
    expect(questionPoints(60, 20.1)).toBe(0);
    // gap 5 -> 87.5 -> 88
    expect(questionPoints(25, 20)).toBe(88);
    // gap 10 -> 75
    expect(questionPoints(10, 20)).toBe(75);
  });

  it('is symmetric (over- and under-estimates score the same)', () => {
    expect(questionPoints(30, 20)).toBe(questionPoints(10, 20));
  });

  it('rejects values outside 0–100 with a clear error', () => {
    expect(() => questionPoints(-1, 20)).toThrow(/between 0 and 100/);
    expect(() => questionPoints(20, 101)).toThrow(/between 0 and 100/);
    expect(() => questionPoints(Number.NaN, 20)).toThrow(RangeError);
  });
});

describe('finalScore: mean of the question points', () => {
  it('returns 100 when every answer is perfect and 0 when every answer scores 0', () => {
    expect(finalScore(Array(8).fill(100))).toBe(100);
    expect(finalScore(Array(8).fill(0))).toBe(0);
  });

  it('returns the arithmetic mean', () => {
    expect(finalScore([100, 50])).toBe(75);
    expect(finalScore([88, 75, 0, 100])).toBeCloseTo(65.75, 10);
  });

  it('returns 0 for an empty quiz and rejects invalid points', () => {
    expect(finalScore([])).toBe(0);
    expect(() => finalScore([101])).toThrow(RangeError);
  });
});

describe('gapFeedback', () => {
  it(`says "Close" when the gap is at most ${CLOSE_THRESHOLD} points`, () => {
    expect(gapFeedback(28.8, 23.8)).toMatchObject({ close: true, headline: 'Close', direction: 'over' });
    expect(gapFeedback(18.8, 23.8)).toMatchObject({ close: true, headline: 'Close', direction: 'under' });
  });

  it('says "Off by X points" with the direction when the gap is larger', () => {
    const over = gapFeedback(40, 23.8);
    expect(over.close).toBe(false);
    expect(over.headline).toBe('Off by 16.2 points');
    expect(over.detail).toBe('You overestimated by 16.2 points.');
    const under = gapFeedback(10, 23.8);
    expect(under.headline).toBe('Off by 13.8 points');
    expect(under.detail).toBe('You underestimated by 13.8 points.');
  });

  it('just above the threshold is not "Close"', () => {
    expect(gapFeedback(28.9, 23.8).close).toBe(false);
  });

  it('handles an exact guess', () => {
    expect(gapFeedback(50, 50)).toMatchObject({ close: true, direction: 'exact', gap: 0 });
  });
});

describe('bestAndWorst', () => {
  const r = (sectorId: string, estimate: number, actual: number): QuestionResult => ({
    sectorId,
    estimate,
    actual,
    points: questionPoints(estimate, actual),
  });

  it('finds the smallest and largest gaps', () => {
    const results = [r('A', 50, 45), r('B', 10, 60), r('C', 30, 31)];
    const { best, worst } = bestAndWorst(results);
    expect(best.map((x) => x.sectorId)).toEqual(['C']);
    expect(worst.map((x) => x.sectorId)).toEqual(['B']);
  });

  it('keeps ties in quiz order', () => {
    const results = [r('A', 50, 40), r('B', 40, 50)];
    expect(bestAndWorst(results).best.map((x) => x.sectorId)).toEqual(['A', 'B']);
  });

  it('returns empty lists for no results', () => {
    expect(bestAndWorst([])).toEqual({ best: [], worst: [] });
  });
});

describe('quiz configuration', () => {
  it('asks 8 distinct sectors about a non-projection year', () => {
    expect(QUIZ_SECTORS).toHaveLength(8);
    expect(new Set(QUIZ_SECTORS).size).toBe(8);
    expect(QUIZ_YEAR).toBe(2022);
  });
});

describe('estimateSummary, summarySentence and resultText', () => {
  const r = (estimate: number, actual: number) => ({ sectorId: 'X', estimate, actual, points: 0 });

  it('counts over-, under- and exact estimates', () => {
    expect(estimateSummary([r(50, 40), r(10, 40.5), r(30, 30), r(80, 79.9)])).toEqual({ over: 2, under: 1, exact: 1, total: 4 });
    expect(estimateSummary([])).toEqual({ over: 0, under: 0, exact: 0, total: 0 });
  });

  it('writes the summary sentence from the counts', () => {
    expect(summarySentence({ over: 5, under: 3, exact: 0, total: 8 }, 'France')).toBe(
      'You overestimated the share added in France in 5 of 8 sectors and underestimated it in 3.',
    );
    expect(summarySentence({ over: 2, under: 5, exact: 1, total: 8 }, 'France')).toBe(
      'You overestimated the share added in France in 2 of 8 sectors, underestimated it in 5 and matched it exactly in 1.',
    );
    expect(summarySentence({ over: 7, under: 0, exact: 1, total: 8 }, 'France')).toBe(
      'You overestimated the share added in France in 7 of 8 sectors and matched it exactly in 1.',
    );
    expect(summarySentence({ over: 8, under: 0, exact: 0, total: 8 }, 'France')).toBe('You overestimated the share added in France in all 8 sectors.');
    expect(summarySentence({ over: 0, under: 8, exact: 0, total: 8 }, 'France')).toBe(
      'You overestimated the share added in France in none of the 8 sectors: you underestimated it in all of them.',
    );
    expect(summarySentence({ over: 0, under: 6, exact: 2, total: 8 }, 'France')).toBe(
      'You overestimated the share added in France in none of the 8 sectors: you underestimated it in 6 and matched it exactly in 2.',
    );
    expect(summarySentence({ over: 0, under: 0, exact: 8, total: 8 }, 'France')).toBe(
      'You overestimated the share added in France in none of the 8 sectors: you matched it exactly in 8.',
    );
  });

  it('builds the copied text without any personal data', () => {
    expect(resultText({ score: 74.125, best: ['A'], worst: ['B', 'C'], url: 'https://example.org/' })).toBe(
      'How French Is It? – my quiz result\nScore: 74 / 100\nBest estimated: A\nLeast well estimated: B, C\nTry it: https://example.org/',
    );
  });
});
