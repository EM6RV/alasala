import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { z } from "zod";
import { all, one, run, now } from "../db";
import { checkPassword, sessionVersion } from "../auth";
import { DEFAULT_SITE, BODY_FONTS, HEADING_FONTS } from "../content";
import { adminLog, notify } from "../notify";
import { HttpError } from "../security";
import { bust, readRate, readSite, writeSetting } from "../settings";
import { COOKIE, MAX_AGE, makeToken } from "../session";
import { latinDigits, SOURCES } from "../util";
import { overview, report, type Period } from "./reports";
import { csv } from "./csv";
import type { Routes } from "./router";

const period = (u: URL): Period => (["7", "30", "year"].includes(u.searchParams.get("period") ?? "") ? (u.searchParams.get("period") as Period) : "30");

const zCode = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,20}$/, "الكود: من 3 إلى 20 حرف إنجليزي أو رقم"),
  kind: z.enum(["pct", "usd"]),
  value: z.number().positive("القيمة لازم تكون أكبر من صفر"),
  max_uses: z.number().int().positive().nullable(),
  expires_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
}).refine((c) => c.kind !== "pct" || c.value <= 100, { message: "النسبة ما تزيدش على 100" });

const zContest = z.object({
  title: z.string().trim().min(1, "العنوان مطلوب").max(200),
  description: z.string().trim().max(3000).default(""),
  prize: z.string().trim().max(200).default(""),
  starts_at: z.string().max(10).default(""),
  ends_at: z.string().max(10).default(""),
  countries: z.string().trim().max(100).default(""),
  active: z.number().int().min(0).max(1),
});
const zZone = z.object({ city: z.string().trim().min(1, "اسم المدينة مطلوب").max(60), price: z.number().min(0).nullable(), active: z.number().int().min(0).max(1) });

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "لون غير صحيح");
const imageId = z.string().regex(/^\d*$/);
const zSite = z.object(Object.fromEntries(Object.keys(DEFAULT_SITE).map((k) => [k, z.string().max(2000)])) as Record<keyof typeof DEFAULT_SITE, z.ZodString>)
  .extend({
    brown: color, brownDark: color, cream: color, gold: color,
    headingFont: z.enum(Object.keys(HEADING_FONTS) as [string]), bodyFont: z.enum(Object.keys(BODY_FONTS) as [string]),
    logoImage: imageId, booksImage: imageId, cornerTl: imageId, cornerBr: imageId, hero1: imageId, hero2: imageId, hero3: imageId,
    whatsapp: z.string().regex(/^\d{9,15}$/, "رقم الواتساب بالصيغة الدولية، مثال 218917069131"),
    tiktok: z.string().regex(/^[\w.]*$/, "اسم حساب تيك توك بدون @"), instagram: z.string().regex(/^[\w.]*$/, "اسم حساب انستغرام بدون @"),
    facebook: z.string().regex(/^[\w.-]*$/, "اسم صفحة فيسبوك فقط"),
  });

const TABLES = ["categories", "books", "book_images", "images", "orders", "order_items", "order_events", "customers", "notifications", "contests",
  "contest_entries", "contest_winners", "shipping_zones", "settings", "rate_history", "reservations", "discount_codes", "discount_uses", "visits", "admin_log"];

export const miscRoutes: Routes = {
  "GET badges": async () => ({
    rate: await readRate(),
    rateAt: (await one<{ created_at: string }>("SELECT created_at FROM asala_rate_history ORDER BY id DESC LIMIT 1"))?.created_at ?? null,
    history: await all("SELECT rate,created_at FROM asala_rate_history ORDER BY id DESC LIMIT 3"),
    newOrders: (await one<{ n: number }>("SELECT COUNT(*) n FROM asala_orders WHERE status='new'"))!.n,
    reservations: (await one<{ n: number }>("SELECT COUNT(*) n FROM asala_reservations WHERE status='waiting'"))!.n,
    unread: (await one<{ n: number }>("SELECT COUNT(*) n FROM asala_notifications WHERE read=0"))!.n,
    latest: await all("SELECT * FROM asala_notifications ORDER BY id DESC LIMIT 8"),
  }),
  "PUT rate": async ({ body }) => {
    const { rate } = await body(z.object({ rate: z.number().min(0.01, "سعر غير صحيح").max(10000) }));
    await writeSetting("usd_rate", rate);
    await run("INSERT INTO asala_rate_history(rate,created_at) VALUES(?,?)", [rate, now()]);
    await notify("rate", `تم تحديث سعر الدولار: 1$ = ${rate.toFixed(2)} د.ل`, "/admin");
    bust("rate", "catalog");
    return { ok: true };
  },
  "GET overview": async ({ url }) => overview(period(url)),
  "GET analytics": async ({ url }) => report(period(url)),
  "GET analytics.csv": async ({ url }) => {
    const r = await report(period(url));
    return url.searchParams.get("type") === "books"
      ? csv("book-profits", ["الكتاب", "المباع", "الإيراد", "الربح"], r.books.map((b) => [b.title, b.qty, b.revenue, b.profit]))
      : url.searchParams.get("type") === "sources"
        ? csv("visitors", ["المصدر", "الزوار"], r.sources.map((s) => [SOURCES[s.source] ?? s.source, s.count]))
        : csv("revenue", ["الفترة", "الإيرادات", "صافي الربح"], r.series.map((s) => [s.key, s.revenue, s.profit]));
  },

  "GET notifications": async ({ url }) => {
    const kind = url.searchParams.get("kind");
    return { notifications: await all(`SELECT * FROM asala_notifications ${kind ? "WHERE kind=?" : ""} ORDER BY id DESC LIMIT 300`, kind ? [kind] : []) };
  },
  "POST notifications/read": async ({ body }) => {
    const { id } = await body(z.object({ id: z.number().int().optional() }));
    await run(`UPDATE asala_notifications SET read=1 ${id ? "WHERE id=?" : ""}`, id ? [id] : []);
    return { ok: true };
  },

  "GET discounts": async () => ({
    codes: await all("SELECT * FROM asala_discount_codes ORDER BY id DESC"),
    uses: (await one<{ n: number }>("SELECT COUNT(*) n FROM asala_discount_uses"))!.n,
    monthValue: (await one<{ v: number }>("SELECT COALESCE(SUM(discount),0) v FROM asala_orders WHERE status='delivered' AND created_at>=?", [now().slice(0, 7)]))!.v,
  }),
  "POST discounts": async ({ body }) => {
    const c = await body(zCode);
    if (await one("SELECT 1 x FROM asala_discount_codes WHERE code=?", [c.code])) throw new HttpError("الكود موجود من قبل", 409);
    await run("INSERT INTO asala_discount_codes(code,kind,value,max_uses,expires_at,created_at) VALUES(?,?,?,?,?,?)", [c.code, c.kind, c.value, c.max_uses, c.expires_at, now()]);
    await adminLog("code_create", c.code);
    return { ok: true };
  },
  "POST discounts/:id/toggle": async ({ id }) => {
    await run("UPDATE asala_discount_codes SET active=1-active WHERE id=?", [id]);
    return { ok: true };
  },

  "GET customers": async () => ({
    customers: await all(`SELECT c.id,c.name,c.city,c.phone,COUNT(o.id) orders,COALESCE(SUM(o.total),0) total,MAX(o.created_at) last
      FROM asala_customers c LEFT JOIN asala_orders o ON o.phone=c.phone AND o.status!='cancelled' GROUP BY c.id ORDER BY last DESC`),
  }),
  "GET customers/:id": async ({ id }) => {
    const customer = await one("SELECT * FROM asala_customers WHERE id=?", [id]);
    if (!customer) throw new HttpError("العميل غير موجود", 404);
    return { customer, orders: await all("SELECT id,code,total,status,created_at FROM asala_orders WHERE phone=? ORDER BY id DESC", [customer.phone]) };
  },
  "PUT customers/:id": async ({ id, body }) => {
    const { notes } = await body(z.object({ notes: z.string().max(3000) }));
    await run("UPDATE asala_customers SET notes=? WHERE id=?", [notes, id]);
    return { ok: true };
  },

  "GET contests": async () => ({
    contests: await all(`SELECT c.*,(SELECT COUNT(*) FROM asala_contest_entries e WHERE e.contest_id=c.id) entries FROM asala_contests c ORDER BY id DESC`),
  }),
  "GET contests/:id": async ({ id }) => ({
    entries: await all("SELECT * FROM asala_contest_entries WHERE contest_id=? ORDER BY id DESC", [id]),
    winners: await all(`SELECT w.drawn_at,e.handle,e.country FROM asala_contest_winners w JOIN asala_contest_entries e ON e.id=w.entry_id WHERE w.contest_id=? ORDER BY w.id DESC`, [id]),
  }),
  "POST contests": async ({ body }) => {
    const c = await body(zContest);
    if (c.active) await run("UPDATE asala_contests SET active=0");
    await run("INSERT INTO asala_contests(title,description,prize,starts_at,ends_at,countries,active) VALUES(?,?,?,?,?,?,?)",
      [c.title, c.description, c.prize, c.starts_at, c.ends_at, c.countries, c.active]);
    bust("catalog");
    return { ok: true };
  },
  "PUT contests/:id": async ({ id, body }) => {
    const c = await body(zContest);
    if (c.active) await run("UPDATE asala_contests SET active=0 WHERE id!=?", [id]);
    await run("UPDATE asala_contests SET title=?,description=?,prize=?,starts_at=?,ends_at=?,countries=?,active=? WHERE id=?",
      [c.title, c.description, c.prize, c.starts_at, c.ends_at, c.countries, c.active, id]);
    bust("catalog");
    return { ok: true };
  },
  // سطر لكل مشارك: الحساب,الدولة
  "POST contests/:id/entries": async ({ id, body }) => {
    const { text } = await body(z.object({ text: z.string().max(200_000) }));
    let added = 0;
    for (const line of text.split(/\r?\n/)) {
      const [handle, country = ""] = line.split(/[,;\t]/).map((s) => s.replace(/^"|"$/g, "").trim());
      const h = handle?.replace(/^@/, "").slice(0, 60);
      if (!h || ["الحساب", "handle", "account"].includes(h.toLowerCase())) continue;
      const r = await run("INSERT OR IGNORE INTO asala_contest_entries(contest_id,handle,country,created_at) VALUES(?,?,?,?)", [id, h, country.slice(0, 30), now()]);
      added += r.rowsAffected;
    }
    if (added) await notify("contest", `${added} مشاركين جدد في المسابقة`, "/admin/contests");
    return { added };
  },
  "DELETE entries/:id": async ({ id }) => {
    if (await one("SELECT 1 x FROM asala_contest_winners WHERE entry_id=?", [id])) throw new HttpError("هذا المشارك فائز، ما ينحذفش");
    await run("DELETE FROM asala_contest_entries WHERE id=?", [id]);
    return { ok: true };
  },
  "POST contests/:id/draw": async ({ id }) => {
    const pool = await all<{ id: number; handle: string; country: string }>(
      "SELECT id,handle,country FROM asala_contest_entries WHERE contest_id=? AND id NOT IN (SELECT entry_id FROM asala_contest_winners WHERE contest_id=?)", [id, id]);
    if (!pool.length) throw new HttpError("ما فيش مشاركين للسحب");
    const w = pool[randomInt(pool.length)];
    await run("INSERT INTO asala_contest_winners(contest_id,entry_id,drawn_at) VALUES(?,?,?)", [id, w.id, now()]);
    await adminLog("contest_draw", `${id}:${w.handle}`);
    return { winner: w };
  },

  "GET content": async () => ({ site: await readSite() }),
  "PUT content": async ({ body }) => {
    const raw = await body(z.record(z.string(), z.string()));
    if (raw.whatsapp) raw.whatsapp = latinDigits(raw.whatsapp).replace(/\D/g, "");
    const site = zSite.parse({ ...(await readSite()), ...raw });
    await writeSetting("site", site);
    await adminLog("content_save");
    bust("site");
    return { ok: true };
  },

  "GET shipping": async () => ({ zones: await all("SELECT * FROM asala_shipping_zones ORDER BY id") }),
  "POST shipping": async ({ body }) => {
    const z_ = await body(zZone);
    if (await one("SELECT 1 x FROM asala_shipping_zones WHERE city=?", [z_.city])) throw new HttpError("المدينة موجودة", 409);
    await run("INSERT INTO asala_shipping_zones(city,price,active) VALUES(?,?,?)", [z_.city, z_.price, z_.active]);
    return { ok: true };
  },
  "PUT shipping/:id": async ({ id, body }) => {
    const z_ = await body(zZone);
    await run("UPDATE asala_shipping_zones SET city=?,price=?,active=? WHERE id=?", [z_.city, z_.price, z_.active, id]);
    return { ok: true };
  },

  "POST password": async ({ body }) => {
    const { current, next } = await body(z.object({ current: z.string(), next: z.string().min(8, "كلمة المرور الجديدة 8 أحرف على الأقل").max(72) }));
    if (!(await checkPassword(current))) throw new HttpError("كلمة المرور الحالية غلط", 403);
    await writeSetting("admin_password_hash", await bcrypt.hash(next, 12));
    const v = (await sessionVersion()) + 1;
    await writeSetting("session_version", v); // يخرّج كل الأجهزة الثانية
    (await cookies()).set(COOKIE, makeToken(v), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE });
    await adminLog("password_change");
    return { ok: true };
  },
  "GET backup": async () => {
    const data: Record<string, unknown> = { exported_at: now() };
    for (const t of TABLES) {
      let rows = await all(`SELECT * FROM asala_${t}`);
      if (t === "images") rows = rows.map((r) => ({ ...r, data: Buffer.from(r.data).toString("base64") }));
      if (t === "settings") rows = rows.filter((r) => r.key !== "admin_password_hash");
      data[t] = rows;
    }
    return new Response(JSON.stringify(data), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="alasala-backup-${now().slice(0, 10)}.json"` },
    });
  },
};
