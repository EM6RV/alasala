import { z } from "zod";
import { all, one, run, tx, now } from "../db";
import { saveImage } from "../images";
import { adminLog } from "../notify";
import { HttpError } from "../security";
import { bust } from "../settings";
import { round2 } from "../money";
import { slugify } from "../util";
import type { Routes } from "./router";

const money = z.number().min(0).max(100000);
const zBook = z.object({
  title: z.string().trim().min(1, "العنوان مطلوب").max(200),
  author: z.string().trim().max(200).default(""),
  publisher: z.string().trim().max(200).default(""),
  category_id: z.number().int().nullable(),
  price_usd: money.positive("السعر لازم يكون أكبر من صفر"),
  cost_usd: money,
  stock: z.number().int().min(0).max(100000),
  low_stock_at: z.number().int().min(0).max(100000),
  synopsis: z.string().trim().max(5000).default(""),
  cover_image_id: z.number().int().nullable(),
  images: z.array(z.number().int()).max(8).default([]),
  visible: z.number().int().min(0).max(1).default(1),
  stock_was: z.number().int().min(0).optional(),
});

async function uniqueSlug(table: "asala_books" | "asala_categories", title: string) {
  const base = slugify(title);
  let slug = base;
  for (let n = 2; await one(`SELECT 1 x FROM ${table} WHERE slug=?`, [slug]); n++) slug = `${base}-${n}`;
  return slug;
}

async function saveBook(id: number, b: z.infer<typeof zBook>) {
  const cols = [b.title, b.author, b.publisher, b.category_id, b.price_usd, b.cost_usd, b.stock, b.low_stock_at, b.synopsis, b.cover_image_id, b.visible, now()];
  const old = id ? await one<{ stock: number }>("SELECT stock FROM asala_books WHERE id=?", [id]) : undefined;
  if (id && !old) throw new HttpError("الكتاب غير موجود", 404);
  if (id)
    // نطبّق فرق المخزون فقط على القيمة الحالية
    await run(`UPDATE asala_books SET title=?,author=?,publisher=?,category_id=?,price_usd=?,cost_usd=?,stock=MAX(0, stock + ? - ${b.stock_was === undefined ? "stock" : Number(b.stock_was)}),low_stock_at=?,synopsis=?,cover_image_id=?,visible=?,updated_at=? WHERE id=?`, [...cols, id]);
  else {
    const r = await run(`INSERT INTO asala_books(title,author,publisher,category_id,price_usd,cost_usd,stock,low_stock_at,synopsis,cover_image_id,visible,updated_at,created_at,slug)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [...cols, now(), await uniqueSlug("asala_books", b.title)]);
    id = Number(r.lastInsertRowid);
  }
  await tx(async (t) => {
    await t.run("DELETE FROM asala_book_images WHERE book_id=?", [id]);
    for (const [i, img] of b.images.entries()) await t.run("INSERT INTO asala_book_images(book_id,image_id,sort) VALUES(?,?,?)", [id, img, i]);
  });
  await adminLog("book_save", `${id} ${b.title}`);
  bust("catalog");
  const waiting = (await one<{ n: number }>("SELECT COUNT(*) n FROM asala_reservations WHERE book_id=? AND status='waiting'", [id]))!.n;
  return { id, alert: waiting && b.stock > (old?.stock ?? 0) ? `توفر «${b.title}» — فيه ${waiting} حجوزات بانتظاره` : null };
}

const zCat = z.object({
  name: z.string().trim().min(1, "الاسم مطلوب").max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  fg: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  height: z.number().int().min(140).max(320),
  width: z.number().int().min(44).max(120),
  visible: z.number().int().min(0).max(1),
});

export const catalogRoutes: Routes = {
  "POST images": async ({ req }) => {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) throw new HttpError("اختار صورة");
    if (file.size > 3 * 1024 * 1024) throw new HttpError("الصورة أكبر من 3MB");
    return { id: await saveImage(Buffer.from(await file.arrayBuffer())) };
  },
  "GET books": async () => ({
    books: await all(`SELECT b.*, c.name category,
      (SELECT COUNT(*) FROM asala_reservations r WHERE r.book_id=b.id AND r.status NOT IN ('converted','declined')) reservations,
      (SELECT group_concat(image_id) FROM (SELECT image_id FROM asala_book_images WHERE book_id=b.id ORDER BY sort)) images
      FROM asala_books b LEFT JOIN asala_categories c ON c.id=b.category_id ORDER BY b.id DESC`),
    categories: await all("SELECT id,name FROM asala_categories WHERE slug NOT IN ('new','popular') ORDER BY sort"),
  }),
  "POST books": async ({ body }) => saveBook(0, await body(zBook)),
  "PUT books/:id": async ({ id, body }) => saveBook(id, await body(zBook)),
  "POST books/:id/visible": async ({ id, body }) => {
    const { visible } = await body(z.object({ visible: z.boolean() }));
    await run("UPDATE asala_books SET visible=?, updated_at=? WHERE id=?", [visible ? 1 : 0, now(), id]);
    bust("catalog");
    return { ok: true };
  },
  "POST books/bulk-price": async ({ body }) => {
    const { ids, mode, value } = await body(z.object({ ids: z.array(z.number().int()).min(1, "حدد كتب أولًا"), mode: z.enum(["set", "add", "pct"]), value: z.number() }));
    const changes: [number, number][] = [];
    for (const id of ids) {
      const b = await one<{ price_usd: number }>("SELECT price_usd FROM asala_books WHERE id=?", [id]);
      if (!b) continue;
      const price = round2(mode === "set" ? value : mode === "add" ? b.price_usd + value : b.price_usd * (1 + value / 100));
      if (price <= 0) throw new HttpError("السعر الناتج لازم يكون أكبر من صفر");
      changes.push([price, id]);
    }
    for (const [price, id] of changes) await run("UPDATE asala_books SET price_usd=?, updated_at=? WHERE id=?", [price, now(), id]);
    await adminLog("bulk_price", `${ids.join(",")} ${mode} ${value}`);
    bust("catalog");
    return { ok: true };
  },

  "GET categories": async () => ({ categories: await all("SELECT * FROM asala_categories ORDER BY sort,id") }),
  "POST categories": async ({ body }) => {
    const c = await body(zCat);
    await run(`INSERT INTO asala_categories(name,slug,color,fg,height,width,visible,sort) VALUES(?,?,?,?,?,?,?,(SELECT COALESCE(MAX(sort),0)+1 FROM asala_categories))`,
      [c.name, await uniqueSlug("asala_categories", c.name), c.color, c.fg, c.height, c.width, c.visible]);
    bust("catalog");
    return { ok: true };
  },
  "PUT categories/:id": async ({ id, body }) => {
    const c = await body(zCat);
    await run("UPDATE asala_categories SET name=?,color=?,fg=?,height=?,width=?,visible=? WHERE id=?", [c.name, c.color, c.fg, c.height, c.width, c.visible, id]);
    bust("catalog");
    return { ok: true };
  },
  "POST categories/order": async ({ body }) => {
    const { ids } = await body(z.object({ ids: z.array(z.number().int()) }));
    for (const [i, id] of ids.entries()) await run("UPDATE asala_categories SET sort=? WHERE id=?", [i + 1, id]);
    bust("catalog");
    return { ok: true };
  },
};
