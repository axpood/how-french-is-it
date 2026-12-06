import { formatPercent } from '../lib/format';

/** Small line from the first to the last point, with both end values written. */
export function MiniLine({ points, colour, label }: { points: Array<{ year: number; share: number }>; colour: string; label: string }) {
  const W = 300;
  const H = 130;
  const m = { top: 26, right: 12, bottom: 26, left: 12 };
  const years = points.map((p) => p.year);
  const min = Math.min(...years);
  const max = Math.max(...years);
  const x = (y: number) => m.left + ((y - min) / (max - min || 1)) * (W - m.left - m.right);
  const y = (s: number) => m.top + (1 - s / 100) * (H - m.top - m.bottom);
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.year).toFixed(1)},${y(p.share).toFixed(1)}`).join(' ');
  const first = points[0];
  const last = points[points.length - 1];
  const summary = `${label}: ${points.map((p) => `${p.year} ${formatPercent(p.share)}`).join(', ')}.`;
  return (
    <svg className="mini-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
      <line x1={m.left} x2={W - m.right} y1={y(0)} y2={y(0)} className="grid" />
      <line x1={m.left} x2={W - m.right} y1={y(100)} y2={y(100)} className="grid" />
      <path d={d} fill="none" stroke={colour} strokeWidth={3} strokeLinejoin="round" />
      {points.map((p) => (
        <circle key={p.year} cx={x(p.year)} cy={y(p.share)} r={3.5} fill={colour} />
      ))}
      <text x={x(first.year)} y={y(first.share) - 10} className="mini-chart__label" textAnchor="start">
        {formatPercent(first.share)}
      </text>
      <text x={x(last.year)} y={y(last.share) - 10} className="mini-chart__label" textAnchor="end">
        {formatPercent(last.share)}
      </text>
      <text x={x(first.year)} y={H - 6} className="mini-chart__axis" textAnchor="start">
        {first.year}
      </text>
      <text x={x(last.year)} y={H - 6} className="mini-chart__axis" textAnchor="end">
        {last.year}
      </text>
    </svg>
  );
}

/** Small horizontal bars on a light 100 % track, value written next to each label. */
export function MiniBars({ rows, label }: { rows: Array<{ key: string; label: string; value: number; colour: string }>; label: string }) {
  const summary = `${label}: ${rows.map((r) => `${r.label} ${formatPercent(r.value)}`).join(', ')}.`;
  return (
    <div className="mini-bars" role="img" aria-label={summary}>
      {rows.map((r) => (
        <div key={r.key} className="mini-bars__row" aria-hidden="true">
          <span className="mini-bars__label">{r.label}</span>
          <span className="mini-bars__value">{formatPercent(r.value)}</span>
          <svg className="mini-bars__bar" viewBox="0 0 100 12" preserveAspectRatio="none" focusable="false">
            <rect x="0" y="0" width="100" height="12" className="ranking__track" />
            <rect x="0" y="0" width={Math.max(0, Math.min(100, r.value))} height="12" fill={r.colour} />
          </svg>
        </div>
      ))}
    </div>
  );
}
