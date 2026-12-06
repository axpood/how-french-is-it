import type { OriginStyle } from '../lib/colours';

/** Turns any string into a safe SVG id fragment. */
export function safeId(text: string): string {
  return text.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function patternId(prefix: string, code: string): string {
  return `${safeId(prefix)}-pat-${safeId(code)}`;
}

/** SVG fill value for an origin: plain colour, or a texture over the colour. */
export function fillFor(prefix: string, code: string, style: OriginStyle): string {
  return style.pattern === 'solid' ? style.fill : `url(#${patternId(prefix, code)})`;
}

/** <defs> with one <pattern> per textured origin. White marks keep the base colour visible. */
export function PatternDefs({ prefix, entries }: { prefix: string; entries: Array<[string, OriginStyle]> }) {
  const textured = entries.filter(([, s]) => s.pattern !== 'solid');
  if (textured.length === 0) return null;
  return (
    <defs>
      {textured.map(([code, s]) => (
        <pattern key={code} id={patternId(prefix, code)} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill={s.fill} />
          {s.pattern === 'diagonal' && <path d="M-2,2 l4,-4 M0,8 l8,-8 M6,10 l4,-4" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.6" />}
          {s.pattern === 'cross' && (
            <path d="M0,0 L8,8 M8,0 L0,8" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.2" />
          )}
          {s.pattern === 'dots' && <circle cx="4" cy="4" r="1.6" fill="#FFFFFF" fillOpacity="0.65" />}
        </pattern>
      ))}
    </defs>
  );
}

/** Small legend swatch with the same colour and texture as the chart. */
export function Swatch({ code, style, prefix }: { code: string; style: OriginStyle; prefix: string }) {
  const id = `${prefix}-sw`;
  return (
    <svg className="swatch" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      <PatternDefs prefix={id} entries={[[code, style]]} />
      <rect x="0.5" y="0.5" width="17" height="17" rx="4" fill={fillFor(id, code, style)} stroke="#FFFFFF" />
    </svg>
  );
}
