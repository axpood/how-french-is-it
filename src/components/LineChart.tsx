import type { SeriesPoint } from '../lib/types';
import { formatPercent } from '../lib/format';
import { useElementWidth } from './useElementWidth';

interface Props {
  series: SeriesPoint[];
  selectedYear: number;
  colour: string;
  /** Accessible summary prefix, e.g. "Share of the value of motor vehicles added in France". */
  label: string;
}

const HEIGHT = 260;
const M = { top: 28, right: 18, bottom: 34, left: 46 };

/** Domestic share over the published years. Hollow dots and dashes mark extrapolated years. */
export function LineChart({ series, selectedYear, colour, label }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const innerW = Math.max(120, width - M.left - M.right);
  const innerH = HEIGHT - M.top - M.bottom;
  const years = series.map((p) => p.year);
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const xs = (year: number) => M.left + ((year - minYear) / (maxYear - minYear || 1)) * innerW;
  const ys = (share: number) => M.top + innerH - (share / 100) * innerH;

  const firstProjection = series.findIndex((p) => p.projection);
  const solid = firstProjection === -1 ? series : series.slice(0, firstProjection);
  const dashed = firstProjection === -1 ? [] : series.slice(Math.max(0, firstProjection - 1));
  const path = (pts: SeriesPoint[]) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${xs(p.year).toFixed(1)},${ys(p.share).toFixed(1)}`).join(' ');

  const tickYears = width < 520 ? [1995, 2005, 2015, 2024] : [1995, 2000, 2005, 2010, 2015, 2020, 2024];
  const selected = series.find((p) => p.year === selectedYear);
  const summary = `${label}: ${series.map((p) => `${p.year} ${formatPercent(p.share)}${p.projection ? ' (extrapolated)' : ''}`).join(', ')}.`;

  return (
    <div ref={ref} className="line-chart">
      <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={summary}>
        {[0, 25, 50, 75, 100].map((t) => (
          <g key={t}>
            <line x1={M.left} x2={M.left + innerW} y1={ys(t)} y2={ys(t)} className="grid" />
            <text x={M.left - 8} y={ys(t)} textAnchor="end" dominantBaseline="central" className="axis-label">
              {t}%
            </text>
          </g>
        ))}
        {tickYears
          .filter((y) => y >= minYear && y <= maxYear)
          .map((y) => (
            <text key={y} x={xs(y)} y={HEIGHT - 10} textAnchor="middle" className="axis-label">
              {y}
            </text>
          ))}
        <path d={path(solid)} fill="none" stroke={colour} strokeWidth={3} strokeLinejoin="round" />
        {dashed.length > 1 && <path d={path(dashed)} fill="none" stroke={colour} strokeWidth={3} strokeDasharray="6 5" />}
        {series.map((p) => (
          <circle
            key={p.year}
            cx={xs(p.year)}
            cy={ys(p.share)}
            r={p.year === selectedYear ? 7 : 5}
            fill={p.projection ? '#FFFFFF' : colour}
            stroke={colour}
            strokeWidth={p.projection ? 2.5 : 2}
          />
        ))}
        {selected && (
          <g>
            <circle cx={xs(selected.year)} cy={ys(selected.share)} r={12} fill="none" stroke="#17365D" strokeWidth={2} />
            <text
              x={Math.min(Math.max(xs(selected.year), M.left + 30), M.left + innerW - 30)}
              y={ys(selected.share) - 18}
              textAnchor="middle"
              className="point-label"
            >
              {formatPercent(selected.share)}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
