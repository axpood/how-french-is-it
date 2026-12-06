import type { SeriesPoint } from '../lib/types';
import { formatPercent } from '../lib/format';
import { useElementWidth } from './useElementWidth';

export type MarkerShape = 'circle' | 'square' | 'triangle' | 'diamond';

export interface LineSeries {
  key: string;
  label: string;
  colour: string;
  marker: MarkerShape;
  points: SeriesPoint[];
}

interface Props {
  series: LineSeries[];
  /** Accessible summary prefix. */
  label: string;
  selectedYear?: number;
  height?: number;
}

const M = { top: 40, right: 18, bottom: 38, left: 56 };

export function Marker({ shape, x, y, size, colour, hollow }: { shape: MarkerShape; x: number; y: number; size: number; colour: string; hollow: boolean }) {
  const fill = hollow ? '#FFFFFF' : colour;
  const common = { fill, stroke: colour, strokeWidth: hollow ? 2.5 : 1.5 };
  if (shape === 'square') return <rect x={x - size} y={y - size} width={size * 2} height={size * 2} {...common} />;
  if (shape === 'triangle') {
    const h = size * 1.25;
    return <path d={`M${x},${y - h} L${x + h},${y + h * 0.8} L${x - h},${y + h * 0.8} Z`} {...common} />;
  }
  if (shape === 'diamond') {
    const h = size * 1.3;
    return <path d={`M${x},${y - h} L${x + h},${y} L${x},${y + h} L${x - h},${y} Z`} {...common} />;
  }
  return <circle cx={x} cy={y} r={size} {...common} />;
}

/** Year ticks that never overlap: keeps a year only if it is far enough from the previous one, and always keeps the last year. */
function pickTicks(years: number[], xs: (y: number) => number, minGap: number): number[] {
  // The first label is left-aligned and the last right-aligned, so their neighbours need more room.
  const edgeGap = minGap + 22;
  const first = years[0];
  const last = years[years.length - 1];
  const out: number[] = [first];
  for (const y of years.slice(1, -1)) {
    const prev = out[out.length - 1];
    const need = prev === first ? edgeGap : minGap;
    if (xs(y) - xs(prev) >= need && xs(last) - xs(y) >= edgeGap) out.push(y);
  }
  if (last !== first) out.push(last);
  return out;
}

/**
 * Several series on a 0–100 % scale and a true time axis (gaps between published years are kept).
 * Published years: solid line and filled markers. Extrapolated years: dashed line, hollow markers,
 * and a shaded band labelled "Extrapolated" on the chart itself. Each series also has its own marker
 * shape, so colour is never the only cue.
 */
export function MultiLineChart({ series, label, selectedYear, height = 300 }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const innerW = Math.max(120, width - M.left - M.right);
  const innerH = height - M.top - M.bottom;
  const years = series[0]?.points.map((p) => p.year) ?? [];
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const xs = (year: number) => M.left + ((year - minYear) / (maxYear - minYear || 1)) * innerW;
  const ys = (share: number) => M.top + innerH - (share / 100) * innerH;
  const projectionYears = series[0]?.points.filter((p) => p.projection).map((p) => p.year) ?? [];
  const lastPublished = Math.max(...years.filter((y) => !projectionYears.includes(y)));
  const bandStart = projectionYears.length > 0 ? (xs(lastPublished) + xs(Math.min(...projectionYears))) / 2 : null;
  const ticks = pickTicks(years, xs, 52);
  const path = (pts: SeriesPoint[]) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${xs(p.year).toFixed(1)},${ys(p.share).toFixed(1)}`).join(' ');
  const summary = `${label}. ${series
    .map((s) => `${s.label}: ${s.points.map((p) => `${p.year} ${formatPercent(p.share)}${p.projection ? ' (extrapolated)' : ''}`).join(', ')}`)
    .join('. ')}.`;

  return (
    <div ref={ref} className="line-chart">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary}>
        {bandStart !== null && (
          <g>
            <rect x={bandStart} y={M.top} width={M.left + innerW - bandStart + 6} height={innerH} className="band" />
            <text x={M.left + innerW + 6} y={M.top - 12} textAnchor="end" className="band-label">
              Extrapolated
            </text>
            <line x1={bandStart} x2={M.left + innerW + 6} y1={M.top - 4} y2={M.top - 4} className="band-rule" />
          </g>
        )}
        {[0, 25, 50, 75, 100].map((t) => (
          <g key={t}>
            <line x1={M.left} x2={M.left + innerW} y1={ys(t)} y2={ys(t)} className="grid" />
            <text x={M.left - 8} y={ys(t)} textAnchor="end" dominantBaseline="central" className="axis-label">
              {t}%
            </text>
          </g>
        ))}
        {ticks.map((y) => (
          <text key={y} x={xs(y)} y={height - 10} textAnchor={y === maxYear ? 'end' : y === minYear ? 'start' : 'middle'} className="axis-label">
            {y}
          </text>
        ))}
        {selectedYear !== undefined && years.includes(selectedYear) && (
          <line x1={xs(selectedYear)} x2={xs(selectedYear)} y1={M.top} y2={M.top + innerH} className="selected-year" />
        )}
        {series.map((s) => {
          const first = s.points.findIndex((p) => p.projection);
          const solid = first === -1 ? s.points : s.points.slice(0, first);
          const dashed = first === -1 ? [] : s.points.slice(Math.max(0, first - 1));
          return (
            <g key={s.key}>
              <path d={path(solid)} fill="none" stroke={s.colour} strokeWidth={3} strokeLinejoin="round" />
              {dashed.length > 1 && <path d={path(dashed)} fill="none" stroke={s.colour} strokeWidth={3} strokeDasharray="6 5" />}
              {s.points.map((p) => (
                <Marker
                  key={p.year}
                  shape={s.marker}
                  x={xs(p.year)}
                  y={ys(p.share)}
                  size={p.year === selectedYear ? 6.5 : 4.5}
                  colour={s.colour}
                  hollow={p.projection}
                />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Legend for a MultiLineChart: one entry per series, plus the published / extrapolated line styles. */
export function LineLegend({ series }: { series: LineSeries[] }) {
  const neutral = '#4A5B73';
  return (
    <div className="chart-key" aria-hidden="true">
      {series.map((s) => (
        <span key={s.key} className="chart-key__item">
          <svg width="34" height="16" viewBox="0 0 34 16">
            <line x1="0" y1="8" x2="34" y2="8" stroke={s.colour} strokeWidth="3" />
            <Marker shape={s.marker} x={17} y={8} size={5} colour={s.colour} hollow={false} />
          </svg>
          {s.label}
        </span>
      ))}
      <span className="chart-key__item">
        <svg width="34" height="16" viewBox="0 0 34 16">
          <line x1="0" y1="8" x2="34" y2="8" stroke={neutral} strokeWidth="3" />
          <circle cx="17" cy="8" r="4.5" fill={neutral} />
        </svg>
        Published estimate
      </span>
      <span className="chart-key__item">
        <svg width="34" height="16" viewBox="0 0 34 16">
          <line x1="0" y1="8" x2="34" y2="8" stroke={neutral} strokeWidth="3" strokeDasharray="6 5" />
          <circle cx="17" cy="8" r="4.5" fill="#FFFFFF" stroke={neutral} strokeWidth="2.5" />
        </svg>
        Extrapolated estimate (shaded area)
      </span>
    </div>
  );
}
