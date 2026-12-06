import { useId } from 'react';
import type { Origin } from '../lib/types';
import type { OriginStyle } from '../lib/colours';
import { formatPercent } from '../lib/format';
import { PatternDefs, Swatch, fillFor, safeId } from './Patterns';
import { useElementWidth } from './useElementWidth';

interface Props {
  origins: Origin[];
  styles: Record<string, OriginStyle>;
  /** Short accessible summary prefix, e.g. "Motor vehicles bought in France, 2022". */
  label: string;
}

const BAR_HEIGHT = 56;
const MIN_LABEL_WIDTH = 48;

/** One horizontal bar split by origin of value added (stacked to 100%). */
export function StackedBar({ origins, styles, label }: Props) {
  const prefix = safeId(useId());
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const total = origins.reduce((s, o) => s + o.share, 0) || 1;
  let x = 0;
  const segments = origins.map((o) => {
    const w = (o.share / total) * width;
    const seg = { origin: o, x, w };
    x += w;
    return seg;
  });
  const summary = `${label}: ${origins.map((o) => `${o.name} ${formatPercent(o.share)}`).join(', ')}.`;

  return (
    <div className="stacked">
      <div ref={ref} className="stacked__bar">
        <svg width={width} height={BAR_HEIGHT} viewBox={`0 0 ${width} ${BAR_HEIGHT}`} role="img" aria-label={summary}>
          <PatternDefs prefix={prefix} entries={origins.map((o) => [o.code, styles[o.code]])} />
          {segments.map(({ origin, x: sx, w }) => {
            const style = styles[origin.code];
            const text = formatPercent(origin.share);
            const showLabel = w >= MIN_LABEL_WIDTH;
            const pillW = Math.min(w - 6, text.length * 8 + 12);
            return (
              <g key={origin.code}>
                <rect x={sx} y={0} width={Math.max(0, w)} height={BAR_HEIGHT} fill={fillFor(prefix, origin.code, style)} stroke="#FFFFFF" strokeWidth={2} />
                {showLabel && (
                  <>
                    {style.pattern !== 'solid' && (
                      <rect x={sx + w / 2 - pillW / 2} y={BAR_HEIGHT / 2 - 12} width={pillW} height={24} rx={6} fill={style.fill} />
                    )}
                    <text x={sx + w / 2} y={BAR_HEIGHT / 2} dominantBaseline="central" textAnchor="middle" className="stacked__value">
                      {text}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <ol className="legend" aria-hidden="true">
        {origins.map((o) => (
          <li key={o.code} className="legend__item">
            <Swatch code={o.code} style={styles[o.code]} prefix={`${prefix}-${safeId(o.code)}`} />
            <span className="legend__name">{o.name}</span>
            <span className="legend__value">{formatPercent(o.share)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
