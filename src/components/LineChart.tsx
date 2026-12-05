"use client";

// Small dependency-free SVG line chart for phone screens.
// One y-axis per chart. Up to two series: slot 1 blue, slot 2 orange (validated against the dark surface).
// Touch or hover shows a crosshair with every series' value at that date. "Data" toggles a table view.

import { useMemo, useRef, useState } from "react";

export interface Series {
  label: string;
  points: { x: string; y: number }[]; // x = YYYY-MM-DD
  color: string;
  dots?: boolean; // markers only, no line (raw readings)
  step?: boolean; // step line (training max)
}

export function LineChart({
  series,
  height = 180,
  unit = "",
  yPad = 1,
  decimals = 1,
}: {
  series: Series[];
  height?: number;
  unit?: string;
  yPad?: number;
  decimals?: number;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  const all = series.flatMap((s) => s.points);
  const dates = useMemo(() => [...new Set(all.map((p) => p.x))].sort(), [all]);

  if (all.length < 2) return <div className="text-sm text-muted py-6 text-center">Need at least two readings.</div>;

  const W = 340;
  const H = height;
  const L = 36, R = 10, T = 14, B = 22;
  const xs = all.map((p) => Date.parse(p.x));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const ys = all.map((p) => p.y);
  let y0 = Math.min(...ys) - yPad, y1 = Math.max(...ys) + yPad;
  if (y1 - y0 < 2) { y0 -= 1; y1 += 1; }
  const sx = (x: string) => L + ((Date.parse(x) - x0) / Math.max(1, x1 - x0)) * (W - L - R);
  const sy = (y: number) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const ticks = niceTicks(y0, y1, 4);
  const fmt = (n: number) => (decimals === 0 ? String(Math.round(n)) : String(Math.round(n * 10 ** decimals) / 10 ** decimals));

  function onMove(clientX: number) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * W;
    let best = dates[0], bestD = Infinity;
    for (const d of dates) {
      const dist = Math.abs(sx(d) - vx);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    setHover(best);
  }

  const valueAt = (s: Series, d: string) => {
    if (s.step) {
      const prior = s.points.filter((p) => p.x <= d);
      return prior.length ? prior[prior.length - 1].y : null;
    }
    return s.points.find((p) => p.x === d)?.y ?? null;
  };

  const path = (s: Series) => {
    if (!s.step) return s.points.map((p, i) => `${i ? "L" : "M"}${sx(p.x)},${sy(p.y)}`).join("");
    let d = "";
    s.points.forEach((p, i) => {
      d += i === 0 ? `M${sx(p.x)},${sy(p.y)}` : `H${sx(p.x)}V${sy(p.y)}`;
    });
    return d + `H${W - R}`;
  };

  return (
    <figure>
      {series.length > 1 && (
        <figcaption className="mb-1.5 flex flex-wrap gap-3 text-xs text-muted">
          {series.map((s) => (
            <span key={s.label} className="flex items-center gap-1.5">
              {s.dots ? (
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
              ) : (
                <span className="inline-block h-0.5 w-3.5 rounded" style={{ background: s.color }} />
              )}
              {s.label}
            </span>
          ))}
        </figcaption>
      )}
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full touch-pan-y select-none"
          role="img"
          aria-label={series.map((s) => s.label).join(", ")}
          onPointerMove={(e) => onMove(e.clientX)}
          onPointerDown={(e) => onMove(e.clientX)}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} stroke="var(--border)" strokeWidth="1" />
              <text x={L - 6} y={sy(t) + 3.5} textAnchor="end" fontSize="10" fill="var(--muted)">
                {fmt(t)}
              </text>
            </g>
          ))}
          <text x={L} y={H - 6} fontSize="10" fill="var(--muted)">{short(dates[0])}</text>
          <text x={W - R} y={H - 6} fontSize="10" fill="var(--muted)" textAnchor="end">{short(dates[dates.length - 1])}</text>

          {series.map((s) =>
            s.dots ? (
              <g key={s.label}>
                {s.points.map((p) => (
                  <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r="3" fill={s.color} opacity="0.55" />
                ))}
              </g>
            ) : (
              <g key={s.label}>
                <path d={path(s)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {!s.step && s.points.length <= 16 &&
                  s.points.map((p) => (
                    <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r="4" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
                  ))}
              </g>
            ),
          )}

          {/* direct label: latest value of the first line series, in text ink */}
          {(() => {
            const s = series.find((x) => !x.dots) ?? series[0];
            const p = s.points[s.points.length - 1];
            const lx = s.step ? W - R : Math.min(sx(p.x), W - R);
            return (
              <text x={lx} y={Math.max(sy(p.y) - 9, 10)} fontSize="11" fontWeight="600" fill="var(--fg)" textAnchor="end">
                {fmt(p.y)}{unit}
              </text>
            );
          })()}

          {hover && (
            <g pointerEvents="none">
              <line x1={sx(hover)} x2={sx(hover)} y1={T} y2={H - B} stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 3" />
              {series.map((s) => {
                const v = valueAt(s, hover);
                return v == null ? null : (
                  <circle key={s.label} cx={sx(hover)} cy={sy(v)} r="4.5" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
                );
              })}
            </g>
          )}
        </svg>
        {hover && (
          <div
            className="pointer-events-none absolute top-0 whitespace-nowrap rounded-lg border border-border bg-bg/95 px-2 py-1 text-xs shadow"
            style={{ left: `${(sx(hover) / W) * 100}%`, transform: `translateX(${sx(hover) > W / 2 ? "-105%" : "5%"})` }}
          >
            <div className="text-muted">{short(hover)}</div>
            {series.map((s) => {
              const v = valueAt(s, hover);
              return v == null ? null : (
                <div key={s.label} className="flex items-center gap-1.5 text-fg">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
                  {s.label}: <b>{fmt(v)}{unit}</b>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <button className="mt-1 text-xs text-muted underline" onClick={() => setShowTable(!showTable)}>
        {showTable ? "Hide data" : "Data"}
      </button>
      {showTable && (
        <table className="mt-2 w-full text-xs">
          <thead>
            <tr className="text-muted">
              <th className="text-left font-normal py-1">Date</th>
              {series.map((s) => (
                <th key={s.label} className="text-right font-normal py-1">{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {[...dates].reverse().map((d) => (
              <tr key={d}>
                <td className="py-1">{d}</td>
                {series.map((s) => {
                  const v = s.points.find((p) => p.x === d)?.y;
                  return <td key={s.label} className="py-1 text-right">{v == null ? "" : fmt(v)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}

function short(d: string) {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function niceTicks(lo: number, hi: number, count: number) {
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(Math.round(t * 1000) / 1000);
  return out;
}
