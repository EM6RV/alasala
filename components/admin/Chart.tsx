import { num } from "@/lib/money";

/** خطّان: الإيرادات وصافي الربح */
export function Chart({ data }: { data: { key: string; revenue: number; profit: number }[] }) {
  const W = 600, H = 220, L = 44, B = 24, T = 10;
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const min = Math.min(0, ...data.map((d) => d.profit));
  const x = (i: number) => L + (i * (W - L - 10)) / Math.max(1, data.length - 1);
  const y = (v: number) => T + ((max - v) * (H - T - B)) / (max - min);
  const line = (k: "revenue" | "profit") => data.map((d, i) => `${x(i)},${y(d[k])}`).join(" ");
  const step = Math.ceil(data.length / 6);
  return (
    <figure>
      <figcaption className="mb-2 flex gap-4 text-sm font-semibold">
        <span className="flex items-center gap-1"><i className="inline-block h-1 w-5 bg-brown" />الإيرادات</span>
        <span className="flex items-center gap-1"><i className="inline-block w-5 border-t-4 border-dashed border-ginger" />صافي الربح</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} direction="ltr" className="w-full" role="img" aria-label={`المبيعات والأرباح، أعلى قيمة ${num(max)} دينار`}>
        {[0, 0.5, 1].map((f) => { const v = min + (max - min) * f; return (
          <g key={f}><line x1={L} x2={W - 10} y1={y(v)} y2={y(v)} stroke="#dcc7a0" /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#2b140a">{num(Math.round(v))}</text></g>
        ); })}
        <polyline points={line("revenue")} fill="none" stroke="var(--brown)" strokeWidth="2.5" />
        <polyline points={line("profit")} fill="none" stroke="#c46a24" strokeWidth="2.5" strokeDasharray="6 4" />
        {data.map((d, i) => (
          <g key={d.key}>
            <circle cx={x(i)} cy={y(d.revenue)} r="3" fill="var(--brown)"><title>{`${d.key}: الإيرادات ${num(d.revenue)}، الربح ${num(d.profit)}`}</title></circle>
            {i % step === 0 && <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="#2b140a">{d.key.length > 7 ? d.key.slice(5) : d.key.slice(2)}</text>}
          </g>
        ))}
      </svg>
    </figure>
  );
}
export function Bars({ rows, unit = "" }: { rows: { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm">ما فيش بيانات لتوا.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex justify-between gap-2 text-sm font-semibold"><span className="truncate">{r.label}</span><bdi>{num(r.value)} {unit}</bdi></div>
          <div className="h-2 rounded bg-paper"><div className="h-2 rounded bg-brown" style={{ width: `${Math.max(0, (r.value / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
