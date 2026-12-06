import { useId } from 'react';
import type { OriginStyle } from '../lib/colours';
import { formatPercent } from '../lib/format';
import { PatternDefs, fillFor, safeId } from './Patterns';
import { useElementWidth } from './useElementWidth';

export interface HBarRow {
  key: string;
  label: string;
  value: number;
  style: OriginStyle;
  /** Optional outline (used for the quiz guess). */
  outline?: string;
  /** Optional dark label colour for light fills. */
  dark?: boolean;
}

const ROW_H = 44;
const GAP = 14;

/** Horizontal bars on a 0–100 % scale, with the value written next to each bar. */
export function HBarChart({ rows, label, labelWidth = 140 }: { rows: HBarRow[]; label: string; labelWidth?: number }) {
  const prefix = safeId(useId());
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const narrow = width < 420;
  const lw = narrow ? 0 : labelWidth;
  // Narrow screens: label and value on one line above a full-width bar (baseline defect B3).
  const valueSpace = narrow ? 0 : 68;
  const trackW = Math.max(80, width - lw - valueSpace);
  const rowBlock = narrow ? ROW_H + 28 : ROW_H;
  const height = rows.length * rowBlock + (rows.length - 1) * GAP + 26;
  const summary = `${label}: ${rows.map((r) => `${r.label} ${formatPercent(r.value)}`).join(', ')}.`;

  return (
    <div ref={ref} className="hbar">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary}>
        <PatternDefs prefix={prefix} entries={rows.map((r) => [r.key, r.style])} />
        {(narrow ? [0, 50, 100] : [0, 25, 50, 75, 100]).map((t) => {
          const x = lw + (t / 100) * trackW;
          return (
            <g key={t}>
              <line x1={x} x2={x} y1={0} y2={height - 22} className="grid" />
              <text x={x} y={height - 6} textAnchor={t === 0 ? 'start' : t === 100 ? 'end' : 'middle'} className="axis-label">
                {t}%
              </text>
            </g>
          );
        })}
        {rows.map((r, i) => {
          const top = i * (rowBlock + GAP);
          const barY = narrow ? top + 28 : top;
          const w = (Math.max(0, Math.min(100, r.value)) / 100) * trackW;
          return (
            <g key={r.key}>
              <text
                x={narrow ? 0 : lw - 10}
                y={narrow ? top + 11 : top + ROW_H / 2}
                textAnchor={narrow ? 'start' : 'end'}
                dominantBaseline="central"
                className="bar-label"
              >
                {r.label}
              </text>
              <rect x={lw} y={barY} width={trackW} height={ROW_H} rx={6} className="track" />
              <rect
                x={lw}
                y={barY}
                width={Math.max(2, w)}
                height={ROW_H}
                rx={6}
                fill={fillFor(prefix, r.key, r.style)}
                stroke={r.outline ?? 'none'}
                strokeWidth={r.outline ? 2 : 0}
              />
              {narrow ? (
                <text x={width} y={top + 11} textAnchor="end" dominantBaseline="central" className="bar-value">
                  {formatPercent(r.value)}
                </text>
              ) : (
                <text x={lw + w + 8} y={barY + ROW_H / 2} dominantBaseline="central" className="bar-value">
                  {formatPercent(r.value)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
