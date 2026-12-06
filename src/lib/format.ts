/** Display formatting. Rounding happens here and nowhere else. */

const pct1 = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const int0 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

/** 23.7531 -> "23.8%" */
export function formatPercent(value: number): string {
  return `${pct1.format(value)}%`;
}

/** 23.7531 -> "23.8" (no unit) */
export function formatNumber1(value: number): string {
  return pct1.format(value);
}

/** 12.25 -> "12.3 points", 1 -> "1.0 point" */
export function formatPoints(value: number): string {
  const text = pct1.format(value);
  return `${text} ${text === '1.0' ? 'point' : 'points'}`;
}

export function formatInteger(value: number): string {
  return int0.format(value);
}

/** Lower-cases the first letter, for use inside a sentence. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** ["a"] -> "a"; ["a","b"] -> "a and b"; ["a","b","c"] -> "a, b and c" (British style, no serial comma). */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
