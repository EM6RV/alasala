import { z } from "zod";
import { all, one, tx, now, type Tx } from "./db";
import { lyd, round2, toLyd } from "./money";
import { notify } from "./notify";
import { HttpError } from "./security";
import { NEXT_STATUS, PHONE_RE, STATUS, latinDigits } from "./util";

export const zPhone = z.string().transform((s) => latinDigits(s).replace(/[\s-]/g, "")).pipe(z.string().regex(PHONE_RE, "رقم الهاتف لازم يكون بصيغة 09xxxxxxxx"));
export const zItems = z.array(z.object({ id: z.number().int().positive(), qty: z.number().int().min(1).max(9) })).min(1, "السلة فاضية").max(30);
export const zOrder = z.object({
  name: z.string().trim().min(2, "اكتب اسمك").max(80),
  phone: zPhone,
  city: z.string().trim().min(1, "اختار المدينة").max(60),
  area: z.string().trim().max(120).default(""),
  notes: z.string().trim().max(500).default(""),
  items: zItems,
  code: z.string().trim().max(30).default(""),
  currency: z.enum(["LYD", "USD"]).default("LYD"),
  source: z.enum(["tiktok", "instagram", "whatsapp", "direct", "other"]).default("direct"),
});
export type OrderInput = z.infer<typeof zOrder>;

type Q = Pick<Tx, "one" | "all">;
const reader: Q = { one, all };
interface Code { id: number; code: string; kind: "pct" | "usd"; value: number; max_uses: number | null; used: number; expires_at: string | null; active: number }

export async function findCode(q: Q, code: string) {
  const c = await q.one<Code>("SELECT * FROM asala_discount_codes WHERE code=?", [code.trim().toUpperCase()]);
  if (!c || !c.active) return null;
  if (c.expires_at && c.expires_at < now().slice(0, 10)) return null;
  if (c.max_uses != null && c.used >= c.max_uses) return null;
  return c;
}

/** الحساب كله من السيرفر: الأسعار والتكلفة وسعر الصرف من قاعدة البيانات */
export async function priceCart(q: Q, items: { id: number; qty: number }[], city: string, code: string) {
  const rateRow = await q.one<{ value: string }>("SELECT value FROM asala_settings WHERE key='usd_rate'");
  const rate = rateRow ? Number(JSON.parse(rateRow.value)) : 6;
  const merged = new Map<number, number>();
  for (const i of items) merged.set(i.id, (merged.get(i.id) ?? 0) + i.qty);
  const lines = [];
  for (const [id, qty] of merged) {
    const b = await q.one<{ id: number; slug: string; title: string; price_usd: number; cost_usd: number; stock: number; low_stock_at: number; cover_image_id: number | null }>(
      "SELECT id,slug,title,price_usd,cost_usd,stock,low_stock_at,cover_image_id FROM asala_books WHERE id=? AND visible=1", [id]);
    if (!b) continue;
    const price_lyd = toLyd(b.price_usd, rate);
    lines.push({ ...b, qty, price_lyd, cost_lyd: toLyd(b.cost_usd, rate), line: round2(price_lyd * qty) });
  }
  const subtotal = round2(lines.reduce((s, l) => s + l.line, 0));
  const found = code ? await findCode(q, code) : null;
  const discount = found ? Math.min(subtotal, found.kind === "pct" ? round2((subtotal * found.value) / 100) : toLyd(found.value, rate)) : 0;
  const zone = city ? await q.one<{ price: number | null }>("SELECT price FROM asala_shipping_zones WHERE city=? AND active=1", [city]) : undefined;
  const shipping = zone?.price ?? 0;
  return {
    rate, lines, subtotal, discount, code: found, shipping,
    shippingKnown: zone?.price != null, cityOk: !!zone,
    total: round2(Math.max(0, subtotal - discount) + shipping),
  };
}

export const quoteCart = (items: { id: number; qty: number }[], city: string, code: string) => priceCart(reader, items, city, code);

async function nextCode(t: Tx) {
  const r = await t.one<{ n: number }>("SELECT COALESCE(MAX(CAST(code AS INTEGER)),1047)+1 n FROM asala_orders");
  return String(r!.n);
}

export async function createOrderIn(t: Tx, input: OrderInput, opts: { shipping?: number } = {}) {
  const q = await priceCart(t, input.items, input.city, input.code);
  // سعر توصيل اتفق عليه المدير مع الزبون
  if (opts.shipping !== undefined) {
    q.total = round2(q.total - q.shipping + opts.shipping);
    q.shipping = opts.shipping;
    q.shippingKnown = true;
  }
  if (!q.cityOk) throw new HttpError("المدينة غير متاحة للتوصيل");
  if (q.lines.length !== new Set(input.items.map((i) => i.id)).size) throw new HttpError("فيه كتاب في السلة ما عاد متوفر، حدّث السلة");
  for (const l of q.lines) if (l.stock < l.qty) throw new HttpError(l.stock > 0 ? `الكمية المطلوبة من «${l.title}» غير متوفرة، نقّصها` : `«${l.title}» نفد`, 409);
  if (input.code && !q.code) throw new HttpError("الكود غير صحيح أو منتهي");
  const code = await nextCode(t);
  const at = now();
  const { id } = await t.run(
    `INSERT INTO asala_orders(code,customer_name,phone,city,area,notes,subtotal,discount,discount_code,shipping,total,rate,shown_currency,source,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [code, input.name, input.phone, input.city, input.area, input.notes, q.subtotal, q.discount, q.code?.code ?? null, q.shipping, q.total, q.rate, input.currency, input.source, at, at]);
  for (const l of q.lines) {
    await t.run("INSERT INTO asala_order_items(order_id,book_id,title,qty,price_usd,cost_usd,price_lyd,cost_lyd) VALUES(?,?,?,?,?,?,?,?)",
      [id, l.id, l.title, l.qty, l.price_usd, l.cost_usd, l.price_lyd, l.cost_lyd]);
    await t.run("UPDATE asala_books SET stock=stock-?, updated_at=? WHERE id=?", [l.qty, at, l.id]);
    const left = l.stock - l.qty;
    if (left <= l.low_stock_at) await notify("stock", left ? `قارب على النفاد: «${l.title}» باقي ${left}` : `نفد المخزون: «${l.title}»`, "/admin/books", t);
  }
  if (q.code) {
    await t.run("UPDATE asala_discount_codes SET used=used+1 WHERE id=?", [q.code.id]);
    await t.run("INSERT INTO asala_discount_uses(code_id,order_id,amount_lyd,created_at) VALUES(?,?,?,?)", [q.code.id, id, q.discount, at]);
  }
  await t.run("INSERT INTO asala_order_events(order_id,status,note,created_at) VALUES(?,?,?,?)", [id, "new", "", at]);
  await t.run("INSERT INTO asala_customers(phone,name,city,created_at) VALUES(?,?,?,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name, city=excluded.city",
    [input.phone, input.name, input.city, at]);
  await notify("order", `طلب جديد #${code} من ${input.name} — ${lyd(q.total)}`, `/admin/orders?open=${id}`, t);
  return { id, code, total: q.total, subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, shippingKnown: q.shippingKnown, discountCode: q.code?.code ?? null,
    lines: q.lines.map((l) => ({ title: l.title, qty: l.qty, line: l.line })) };
}
export const createOrder = (input: OrderInput) => tx((t) => createOrderIn(t, input));

export function setOrderStatus(id: number, status: string, note = "") {
  return tx(async (t) => {
    const o = await t.one<{ status: string; code: string }>("SELECT status,code FROM asala_orders WHERE id=?", [id]);
    if (!o) throw new HttpError("الطلب غير موجود", 404);
    const allowed = NEXT_STATUS[o.status] === status || (status === "cancelled" && !["delivered", "cancelled"].includes(o.status));
    if (!allowed) throw new HttpError(`ما ينفعش تغيير الحالة من «${STATUS[o.status]}» إلى «${STATUS[status] ?? status}»`, 409);
    const at = now();
    await t.run("UPDATE asala_orders SET status=?, updated_at=? WHERE id=?", [status, at, id]);
    await t.run("INSERT INTO asala_order_events(order_id,status,note,created_at) VALUES(?,?,?,?)", [id, status, note, at]);
    if (status === "cancelled") {
      for (const i of await t.all<{ book_id: number; qty: number }>("SELECT book_id,qty FROM asala_order_items WHERE order_id=?", [id]))
        await t.run("UPDATE asala_books SET stock=stock+? WHERE id=?", [i.qty, i.book_id]);
      for (const u of await t.all<{ id: number; code_id: number }>("SELECT id,code_id FROM asala_discount_uses WHERE order_id=?", [id])) {
        await t.run("UPDATE asala_discount_codes SET used=MAX(0,used-1) WHERE id=?", [u.code_id]);
        await t.run("DELETE FROM asala_discount_uses WHERE id=?", [u.id]);
      }
    }
    if (status === "delivered") await notify("delivered", `تم تسليم الطلب #${o.code}`, `/admin/orders?open=${id}`, t);
  });
}

export const zReservation = z.object({
  name: z.string().trim().min(2, "اكتب اسمك").max(80),
  phone: zPhone,
  city: z.string().trim().max(60).default(""),
  book_id: z.number().int().positive().optional(),
  book_title: z.string().trim().max(200).default(""),
  qty: z.number().int().min(1).max(9).default(1),
  discount_code: z.string().trim().toUpperCase().max(30).default(""),
});
export function createReservation(r: z.infer<typeof zReservation>) {
  return tx(async (t) => {
    let title = r.book_title;
    if (r.book_id) {
      const b = await t.one<{ title: string; stock: number }>("SELECT title,stock FROM asala_books WHERE id=? AND visible=1", [r.book_id]);
      if (!b) throw new HttpError("الكتاب غير موجود", 404);
      if (b.stock > 0) throw new HttpError("الكتاب متوفر الآن، تقدر تطلبه مباشرة", 409);
      title = b.title;
    }
    if (!title) throw new HttpError("اكتب اسم الكتاب اللي تبيه");
    if (r.discount_code && !(await findCode(t, r.discount_code))) throw new HttpError("كود الخصم غير صحيح أو منتهي");
    const n = await t.one<{ n: number }>("SELECT COALESCE(MAX(id),0)+1 n FROM asala_reservations");
    const code = `R-${100 + n!.n}`;
    await t.run("INSERT INTO asala_reservations(code,book_id,book_title,name,phone,city,qty,discount_code,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
      [code, r.book_id ?? null, title, r.name, r.phone, r.city, r.qty, r.discount_code || null, now()]);
    await notify("reservation", `حجز جديد ${code}: ${r.name} يبي «${title}» × ${r.qty}`, "/admin/reservations", t);
    return code;
  });
}
