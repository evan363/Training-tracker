export function MacroBars({ kcal, protein, targets }: { kcal: number; protein: number; targets: { kcal: number | null; protein: number } }) {
  const bar = (label: string, v: number, t: number | null, unit: string) => {
    const pct = t ? Math.min(100, (v / t) * 100) : 0;
    const over = t != null && v > t;
    return (
      <div>
        <div className="flex justify-between text-sm">
          <span>{label}</span>
          <span>
            <b>{v}</b>
            <span className="text-muted">{t ? ` / ${t}${unit}` : unit}</span>
          </span>
        </div>
        <div className="mt-1 h-2 rounded-full bg-surface-2 overflow-hidden">
          <div className={`h-full rounded-full ${over ? "bg-warn" : "bg-accent"}`} style={{ width: `${pct}%` }} />
        </div>
        {t != null && (
          <div className="mt-0.5 text-xs text-muted">{over ? `${Math.round(v - t)}${unit} over` : `${Math.round(t - v)}${unit} to go`}</div>
        )}
      </div>
    );
  };
  return (
    <div className="space-y-3">
      {bar("Calories", kcal, targets.kcal, " kcal")}
      {bar("Protein", protein, targets.protein, " g")}
    </div>
  );
}
