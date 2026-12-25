import { all, one } from "../db";
import { round2 } from "../money";

export type Period = "7" | "30" | "year";
const TZ = 2 * 3600_000; // ليبيا UTC+2
const local = (iso: string) => new Date(new Date(iso).getTime() + TZ).toISOString();

function buckets(period: Period) {
  const today = new Date(Date.now() + TZ);
  const keys: string[] = [];
  if (period === "year") for (let i = 11; i >= 0; i--) keys.push(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  else for (let i = Number(period) - 1; i >= 0; i--) keys.push(new Date(today.getTime() - i * 86400_000).toISOString().slice(0, 10));
  return keys;
}

interface O { id: number; city: string; status: string; subtotal: number; discount: number; shipping: number; total: number; created_at: string }
interface I { order_id: number; book_id: number; title: string; qty: number; price_lyd: number; cost_lyd: number }

/** الأرباح من الطلبات المسلّمة فقط، بالدينار، من اللقطة المحفوظة وقت الشراء */
export async function report(period: Period) {
  const keys = buckets(period);
  const since = new Date(new Date(`${keys[0]}${period === "year" ? "-01" : ""}T00:00:00Z`).getTime() - TZ).toISOString();
  const orders = await all<O>("SELECT id,city,status,subtotal,discount,shipping,total,created_at FROM asala_orders WHERE created_at>=?", [since]);
  const items = await all<I>(
    "SELECT i.order_id,i.book_id,i.title,i.qty,i.price_lyd,i.cost_lyd FROM asala_order_items i JOIN asala_orders o ON o.id=i.order_id WHERE o.created_at>=?", [since]);
  const byOrder = new Map<number, I[]>();
  for (const i of items) byOrder.set(i.order_id, [...(byOrder.get(i.order_id) ?? []), i]);

  const series = new Map(keys.map((k) => [k, { key: k, revenue: 0, profit: 0 }]));
  const cities = new Map<string, { city: string; orders: number; revenue: number; shipping: number }>();
  const books = new Map<number, { title: string; qty: number; revenue: number; profit: number }>();
  let revenue = 0, cost = 0, discounts = 0, shipping = 0, delivered = 0;

  for (const o of orders.filter((x) => x.status === "delivered")) {
    const lines = byOrder.get(o.id) ?? [];
    const rev = o.subtotal - o.discount;
    const c = lines.reduce((s, l) => s + l.cost_lyd * l.qty, 0);
    delivered++; revenue += rev; cost += c; discounts += o.discount; shipping += o.shipping;
    const b = series.get(local(o.created_at).slice(0, period === "year" ? 7 : 10));
    if (b) { b.revenue += rev; b.profit += rev - c; }
    const ct = cities.get(o.city) ?? { city: o.city, orders: 0, revenue: 0, shipping: 0 };
    ct.orders++; ct.revenue += rev; ct.shipping += o.shipping; cities.set(o.city, ct);
    for (const l of lines) {
      const gross = l.price_lyd * l.qty;
      const net = gross - (o.subtotal ? (o.discount * gross) / o.subtotal : 0);
      const bk = books.get(l.book_id) ?? { title: l.title, qty: 0, revenue: 0, profit: 0 };
      bk.qty += l.qty; bk.revenue += net; bk.profit += net - l.cost_lyd * l.qty; books.set(l.book_id, bk);
    }
  }
  const placed = orders.filter((o) => o.status !== "cancelled");
  const sources = await all<{ source: string; count: number }>("SELECT source,SUM(count) count FROM asala_visits WHERE day>=? GROUP BY source ORDER BY count DESC",
    [local(since).slice(0, 10)]);
  const visits = sources.reduce((s, x) => s + Number(x.count), 0);
  const r = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? round2(v) : v])) as T;
  return {
    totals: r({
      revenue, cost, profit: revenue - cost, margin: revenue ? ((revenue - cost) / revenue) * 100 : 0, discounts, shipping, delivered,
      orders: placed.length, average: placed.length ? placed.reduce((s, o) => s + o.total, 0) / placed.length : 0,
      visits, conversion: visits ? (placed.length / visits) * 100 : 0,
    }),
    series: [...series.values()].map(r),
    cities: [...cities.values()].map(r).sort((a, b) => b.revenue - a.revenue),
    books: [...books.values()].map(r).sort((a, b) => b.profit - a.profit),
    sources,
  };
}

export async function overview(period: Period) {
  const rep = await report(period);
  const newCount = (await one<{ n: number }>("SELECT COUNT(*) n FROM asala_orders WHERE status='new'"))!.n;
  const low = await all("SELECT id,title,stock,low_stock_at FROM asala_books WHERE visible=1 AND stock<=low_stock_at ORDER BY stock");
  const best = await all(`SELECT i.title,SUM(i.qty) qty FROM asala_order_items i JOIN asala_orders o ON o.id=i.order_id
    WHERE o.status!='cancelled' GROUP BY i.book_id ORDER BY qty DESC LIMIT 5`);
  const latest = await all("SELECT id,code,customer_name,city,total,status,created_at FROM asala_orders ORDER BY id DESC LIMIT 6");
  return { ...rep, newCount, low, best, latest };
}
