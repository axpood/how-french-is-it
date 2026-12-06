/**
 * Quiz rules (pure functions). The formulas are shown on the Method page.
 *
 *   points  = max(0, round(100 − 2.5 × |estimate − actual|))   (shares in percentage points)
 *   score   = mean of the points of all questions               (out of 100)
 *   "Close" when |estimate − actual| ≤ 5 points, otherwise "Off by X points".
 */
import { formatPoints } from './format';

/** The 8 quiz sectors, in the order they are asked. */
export const QUIZ_SECTORS = ['C26', 'C13T15', 'C29', 'C21', 'D', 'C10T12', 'I', 'F'] as const;
export const QUIZ_COUNTRY = 'FRA';
/** Latest year not built from extrapolated tables. */
export const QUIZ_YEAR = 2022;

export const POINTS_PER_PERCENTAGE_POINT = 2.5;
export const CLOSE_THRESHOLD = 5;

export function questionPoints(estimate: number, actual: number): number {
  assertShare(estimate, 'estimate');
  assertShare(actual, 'actual value');
  const gap = Math.abs(estimate - actual);
  return Math.max(0, Math.round(100 - POINTS_PER_PERCENTAGE_POINT * gap));
}

export function finalScore(points: number[]): number {
  if (points.length === 0) return 0;
  for (const p of points) {
    if (!Number.isFinite(p) || p < 0 || p > 100) throw new RangeError(`Invalid question score: ${p}.`);
  }
  return points.reduce((s, p) => s + p, 0) / points.length;
}

export type GapDirection = 'over' | 'under' | 'exact';

export interface GapFeedback {
  close: boolean;
  gap: number;
  direction: GapDirection;
  /** "Close" or "Off by X points" */
  headline: string;
  /** e.g. "You overestimated by 12.0 points." */
  detail: string;
}

export function gapFeedback(estimate: number, actual: number): GapFeedback {
  assertShare(estimate, 'estimate');
  assertShare(actual, 'actual value');
  const signed = estimate - actual;
  const gap = Math.abs(signed);
  const direction: GapDirection = signed > 0 ? 'over' : signed < 0 ? 'under' : 'exact';
  const close = gap <= CLOSE_THRESHOLD;
  const headline = close ? 'Close' : `Off by ${formatPoints(gap)}`;
  let detail: string;
  if (direction === 'exact') detail = 'Spot on: your guess matches the official figure.';
  else if (direction === 'over') detail = `You overestimated by ${formatPoints(gap)}.`;
  else detail = `You underestimated by ${formatPoints(gap)}.`;
  return { close, gap, direction, headline, detail };
}

export interface QuestionResult {
  sectorId: string;
  estimate: number;
  actual: number;
  points: number;
}

/** Best- and worst-estimated questions (by gap). Ties keep quiz order. */
export function bestAndWorst(results: QuestionResult[]): { best: QuestionResult[]; worst: QuestionResult[] } {
  if (results.length === 0) return { best: [], worst: [] };
  const gaps = results.map((r) => Math.abs(r.estimate - r.actual));
  const min = Math.min(...gaps);
  const max = Math.max(...gaps);
  return {
    best: results.filter((_, i) => gaps[i] === min),
    worst: results.filter((_, i) => gaps[i] === max),
  };
}

export interface EstimateSummary {
  over: number;
  under: number;
  exact: number;
  total: number;
}

/** How many guesses were above, below or equal to the official figure. */
export function estimateSummary(results: QuestionResult[]): EstimateSummary {
  const over = results.filter((r) => r.estimate > r.actual).length;
  const under = results.filter((r) => r.estimate < r.actual).length;
  return { over, under, exact: results.length - over - under, total: results.length };
}

/**
 * "You overestimated the share added in France in 5 of 8 sectors and underestimated it in 3."
 * Counts of zero are left out of the sentence.
 */
export function summarySentence(summary: EstimateSummary, placeName: string): string {
  const { over, under, exact, total } = summary;
  const subject = `You overestimated the share added in ${placeName}`;
  if (total === 0) return '';
  if (over === total) return `${subject} in all ${total} ${total === 1 ? 'sector' : 'sectors'}.`;
  const rest: string[] = [];
  if (under > 0) rest.push(under === total - over && over === 0 ? 'you underestimated it in all of them' : `underestimated it in ${under}`);
  if (exact > 0) rest.push(`matched it exactly in ${exact}`);
  if (over === 0) {
    const tail = rest.length === 2 ? `${rest[0].replace(/^underestimated/, 'you underestimated')} and ${rest[1]}` : rest[0].replace(/^underestimated/, 'you underestimated').replace(/^matched/, 'you matched');
    return `${subject} in none of the ${total} sectors: ${tail}.`;
  }
  return `${subject} in ${over} of ${total} sectors${rest.length === 2 ? `, ${rest[0]} and ${rest[1]}` : ` and ${rest[0]}`}.`;
}

/** Plain text copied by "Copy my result". Contains no personal data. */
export function resultText({ score, best, worst, url }: { score: number; best: string[]; worst: string[]; url: string }): string {
  return [
    'How French Is It? – my quiz result',
    `Score: ${Math.round(score)} / 100`,
    `Best estimated: ${best.join(', ')}`,
    `Least well estimated: ${worst.join(', ')}`,
    `Try it: ${url}`,
  ].join('\n');
}

function assertShare(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError(`The ${name} must be a number between 0 and 100 (received ${value}).`);
  }
}
