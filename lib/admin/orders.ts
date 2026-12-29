import { z } from "zod";
import { all, one, run, tx, now } from "../db";
import { createOrderIn, setOrderStatus, zOrder } from "../orders";
import { HttpError } from "../security";
import { bust } from "../settings";
import { fmtDateTime, STATUS, waLink } from "../util";
import { adminLog } from "../notify";
import { csv } from "./csv";
import type { Routes } from "./router";

async function listOrders(url: URL) {
  const where: string[] = [], args: string[] = [];
  const p = (k: string) => url.searchParams.get(k)?.trim() ?? "";
  if (p("status") in STATUS) { where.push("o.status=?"); args.push(p("status")); }
  if (p("city")) { where.push("o.city=?"); args.push(p("city")); }
  if (p("from")) { where.push("o.created_at>=?"); args.push(p("from")); }
  if (p("to")) { where.push("o.created_at<?"); args.push(p("to") + "T99"); }
  if (p("q")) { where.push("(o.code LIKE ? OR o.customer_name LIKE ? OR o.phone LIKE ?)"); const q = `%${p("q").replace("#", "")}%`; args.push(q, q, q); }
  return all(`SELECT o.*, (SELECT group_concat(title || ' × ' || qty, '، ') FROM asala_order_items WHERE order_id=o.id) books
    FROM asala_orders o ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY o.id DESC LIMIT 1000`, args);
}

const convert = z.object({
  city: z.string().min(1, "اختار المدينة"), area: z.string().max(120).default(""),
  book_id: z.number().int().positive().optional(), code: z.string().max(30).default(""), shipping: z.number().min(0).max(10000).optional(),
});

export const orderRoutes: Routes = {
  "GET orders": async ({ url }) => ({
    orders: await listOrders(url),
    counts: Object.fromEntries((await all<{ status: string; n: number }>("SELECT status,COUNT(*) n FROM asala_orders GROUP BY status")).map((r) => [r.status, r.n])),
    cities: (await all<{ city: string }>("SELECT city FROM asala_shipping_zones ORDER BY id")).map((r) => r.city),
  }),
  "GET orders.csv": async ({ url }) =>
    csv("orders", ["رقم الطلب", "التاريخ", "العميل", "الهاتف", "المدينة", "الحي", "الكتب", "المجموع", "الخصم", "الكود", "التوصيل", "الإجمالي", "سعر الصرف", "الحالة"],
      (await listOrders(url)).map((o) => [o.code, fmtDateTime(o.created_at), o.customer_name, o.phone, o.city, o.area, o.books, o.subtotal, o.discount, o.discount_code, o.shipping, o.total, o.rate, STATUS[o.status]])),
  "GET orders/:id": async ({ id }) => {
    const order = await one("SELECT * FROM asala_orders WHERE id=?", [id]);
    if (!order) throw new HttpError("الطلب غير موجود", 404);
    return {
      order,
      items: await all("SELECT title,qty,price_usd,price_lyd FROM asala_order_items WHERE order_id=?", [id]),
      events: await all("SELECT status,note,created_at FROM asala_order_events WHERE order_id=? ORDER BY id", [id]),
    };
  },
  "POST orders/:id/status": async ({ id, body }) => {
    const { status, note } = await body(z.object({ status: z.string(), note: z.string().max(300).default("") }));
    await setOrderStatus(id, status, note);
    await adminLog("order_status", `${id}:${status}`);
    bust("catalog");
    return { ok: true };
  },

  "GET reservations": async () => ({
    reservations: await all(`SELECT r.*, COALESCE(b.title, r.book_title) title, b.stock, b.price_usd, o.code order_code,
      d.kind discount_kind, d.value discount_value, z.price zone_price
      FROM asala_reservations r LEFT JOIN asala_books b ON b.id=r.book_id LEFT JOIN asala_orders o ON o.id=r.order_id
      LEFT JOIN asala_discount_codes d ON d.code=r.discount_code AND d.active=1 AND (d.expires_at IS NULL OR d.expires_at='' OR d.expires_at>=date('now')) AND (d.max_uses IS NULL OR d.used<d.max_uses)
      LEFT JOIN asala_shipping_zones z ON z.city=r.city
      ORDER BY r.status IN ('converted','declined'), r.id DESC`),
    books: await all("SELECT id,title,stock,price_usd FROM asala_books ORDER BY title"),
    cities: (await all<{ city: string }>("SELECT city FROM asala_shipping_zones WHERE active=1 ORDER BY id")).map((r) => r.city),
  }),
  "POST reservations/:id/status": async ({ id, body }) => {
    const { status } = await body(z.object({ status: z.enum(["notified", "declined", "waiting"]) }));
    await run("UPDATE asala_reservations SET status=?, notified_at=? WHERE id=? AND status!='converted'", [status, now(), id]);
    return { ok: true };
  },
  // يحدّث الحالة ويجهّز روابط واتساب (الإرسال نفسه يتم من واتساب)
  "POST reservations/notify": async ({ body }) => {
    const { ids } = await body(z.object({ ids: z.array(z.number().int()).optional() }));
    const rows = (await all<{ id: number; name: string; phone: string; title: string; qty: number; code: string }>(
      `SELECT r.id,r.name,r.phone,r.qty,r.code,b.title FROM asala_reservations r JOIN asala_books b ON b.id=r.book_id
       WHERE r.status NOT IN ('converted','declined') AND b.stock>0 ${ids ? "" : "AND r.status='waiting'"}`)).filter((r) => !ids || ids.includes(r.id));
    if (!rows.length) throw new HttpError("ما فيش حجوزات كتابها متوفر. زيد المخزون أولًا");
    for (const r of rows) await run("UPDATE asala_reservations SET status='notified', notified_at=? WHERE id=?", [now(), r.id]);
    return {
      messages: rows.map((r) => ({
        name: r.name, code: r.code,
        link: waLink(r.phone, `مرحبا ${r.name}، نسخ «${r.title}» توفرت في مكتبة الأصالة. حجزك رقم ${r.code} (الكمية ${r.qty}). تحب نجهزه لك؟`),
      })),
    };
  },
  "POST reservations/:id/convert": async ({ id, body }) => {
    const { city, area, book_id, code, shipping } = await body(convert);
    const order = await tx(async (t) => {
      const r = await t.one<{ name: string; phone: string; book_id: number | null; qty: number; status: string; code: string }>("SELECT * FROM asala_reservations WHERE id=?", [id]);
      if (!r) throw new HttpError("الحجز غير موجود", 404);
      if (r.status === "converted") throw new HttpError("الحجز تحوّل من قبل", 409);
      const bookId = r.book_id ?? book_id;
      if (!bookId) throw new HttpError("اختار الكتاب من القائمة (أضفه أولًا لو جديد)");
      const input = zOrder.parse({ name: r.name, phone: r.phone, city, area, code, notes: `من الحجز ${r.code}`, items: [{ id: bookId, qty: r.qty }] });
      const o = await createOrderIn(t, input, { shipping });
      await t.run("UPDATE asala_reservations SET status='converted', order_id=?, city=? WHERE id=?", [o.id, city, id]);
      return o;
    });
    bust("catalog");
    return { code: order.code };
  },
};
