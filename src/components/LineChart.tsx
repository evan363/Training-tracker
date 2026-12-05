// Small dependency-free SVG line chart for phone screens.
// Points: raw readings as faint dots, an optional smoothed line drawn on top.

export interface Series {
  label: string;
  points: { x: string; y: number }[]; // x = YYYY-MM-DD
  color: string;
  dots?: boolean; // show as dots only
}

export function LineChart({
  series,
  height = 180,
  unit = "",
  yPad = 1,
}: {
  series: Series[];
  height?: number;
  unit?: string;
  yPad?: number;
}) {
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return <div className="text-sm text-muted py-6 text-center">Need at least two readings.</div>;

  const W = 340;
  const H = height;
  const L = 36, R = 8, T = 10, B = 22;
  const xs = all.map((p) => Date.parse(p.x));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const ys = all.map((p) => p.y);
  let y0 = Math.min(...ys) - yPad, y1 = Math.max(...ys) + yPad;
  if (y1 - y0 < 2) { y0 -= 1; y1 += 1; }
  const sx = (x: string) => L + ((Date.parse(x) - x0) / Math.max(1, x1 - x0)) * (W - L - R);
  const sy = (y: number) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);

  const ticks = niceTicks(y0, y1, 4);
  const first = new Date(x0).toISOString().slice(5, 10);
  const last = new Date(x1).toISOString().slice(5, 10);

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={series.map((s) => s.label).join(", ")}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="var(--border)" strokeWidth="1" />
            <text x={L - 6} y={sy(t) + 4} textAnchor="end" fontSize="10" fill="var(--muted)">
              {fmt(t)}
            </text>
          </g>
        ))}
        <text x={L} y={H - 6} fontSize="10" fill="var(--muted)">{first}</text>
        <text x={W - R} y={H - 6} fontSize="10" fill="var(--muted)" textAnchor="end">{last}</text>
        {series.map((s) =>
          s.dots ? (
            <g key={s.label}>
              {s.points.map((p) => (
                <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r="2.5" fill={s.color} opacity="0.45" />
              ))}
            </g>
          ) : (
            <g key={s.label}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="2.25"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={s.points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ")}
              />
              {s.points.length <= 20 &&
                s.points.map((p) => <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r="3" fill={s.color} />)}
              {(() => {
                const p = s.points[s.points.length - 1];
                return (
                  <text x={Math.min(sx(p.x), W - R - 2)} y={sy(p.y) - 7} fontSize="11" fontWeight="600" fill={s.color} textAnchor="end">
                    {fmt(p.y)}{unit}
                  </text>
                );
              })()}
            </g>
          ),
        )}
      </svg>
      {series.length > 1 && (
        <figcaption className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
          {series.map((s) => (
            <span key={s.label} className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-3 rounded-sm" style={{ background: s.color, opacity: s.dots ? 0.5 : 1 }} />
              {s.label}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

function fmt(n: number) {
  return Math.abs(n) >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
}

function niceTicks(lo: number, hi: number, count: number) {
  const span = hi - lo;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(Math.round(t * 1000) / 1000);
  return out;
}
