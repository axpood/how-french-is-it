import { formatPercent } from '../lib/format';

export interface RankingRow {
  key: string;
  label: string;
  value: number;
  href: string;
  /** Extra words for screen readers, read after the visible label and value, e.g. "added in France. Open in the Explorer". */
  srSuffix: string;
}

/**
 * Ranked horizontal bars. Each row is a real link (label, bar and value), so it can be
 * reached with Tab and opened with Enter. The bar itself is a small SVG drawn on a
 * light 100 % track; the value is always written as text, never shown by colour alone.
 */
export function RankingChart({ rows, colour, label, ranked = true }: { rows: RankingRow[]; colour: string; label: string; ranked?: boolean }) {
  return (
    <ol className="ranking" aria-label={label}>
      {rows.map((r, i) => {
        const w = Math.max(0, Math.min(100, r.value));
        return (
          <li key={r.key} className="ranking__item">
            <a className="ranking__link" href={r.href}>
              <span className="ranking__rank" aria-hidden="true">
                {ranked ? i + 1 : '–'}
              </span>
              <span className="ranking__label">{r.label}</span>
              <span className="ranking__value">{formatPercent(r.value)}</span>
              <span className="sr-only"> {r.srSuffix}</span>
              <svg className="ranking__bar" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                <rect x="0" y="0" width="100" height="12" rx="0" className="ranking__track" />
                <rect x="0" y="0" width={w} height="12" fill={colour} />
              </svg>
            </a>
          </li>
        );
      })}
    </ol>
  );
}
