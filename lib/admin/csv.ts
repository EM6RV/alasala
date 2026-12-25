const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // منع حقن المعادلات في Excel
  return `"${s.replace(/"/g, '""')}"`;
};
export const csv = (name: string, head: string[], rows: unknown[][]) =>
  new Response("\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` },
  });
