/** Shared select options. */
export const CONSUMERS = ['FRA', 'NLD', 'DEU'];

export function yearOptions(years: number[], projectionYears: number[]) {
  return years.map((y) => ({ value: y, label: projectionYears.includes(y) ? `${y} (extrapolated estimate)` : String(y) }));
}
