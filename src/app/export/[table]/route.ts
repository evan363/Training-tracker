import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireUser } from "@/auth";
import { EXPORT_TABLES } from "@/lib/export";

export async function GET(_req: Request, ctx: RouteContext<"/export/[table]">) {
  try {
    await requireUser();
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }
  const { table } = await ctx.params;
  const name = table.replace(/\.csv$/, "");
  if (!EXPORT_TABLES.includes(name as never)) return new Response("Not found", { status: 404 });

  // name is whitelisted above, so the identifier is safe to inline
  const result = await db.execute(sql.raw(`select * from "${name}" order by 1`));
  const cols = result.fields.map((f) => f.name);
  const esc = (v: unknown) => {
    if (v == null) return "";
    const s = v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.join(";") : typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(","), ...result.rows.map((r) => cols.map((c) => esc((r as Record<string, unknown>)[c])).join(","))].join("\n");
  return new Response(csv + "\n", {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}.csv"`,
      "cache-control": "no-store",
    },
  });
}
