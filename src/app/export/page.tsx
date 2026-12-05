import { EXPORT_TABLES } from "@/lib/export";

export default function Page() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Export</h1>
      <p className="text-sm text-muted">One CSV per table. Opens straight into Sheets or Excel.</p>
      <ul className="card divide-y divide-border">
        {EXPORT_TABLES.map((t) => (
          <li key={t}>
            <a href={`/export/${t}.csv`} className="flex justify-between py-3 text-sm" download>
              <span>{t}</span>
              <span className="text-accent">CSV</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
