import "./env";
import { readFile } from "node:fs/promises";
import { all, one, run, now } from "../lib/db";
import { saveImage } from "../lib/images";

const CATS = [ // name, slug, color, fg, height, width
  ["رعب", "horror", "#5E2B0C", "#F9F0DE", 270, 66], ["فانتازيا", "fantasy", "#8F2A1B", "#F9F0DE", 248, 60], ["خيال", "fiction", "#E0A94A", "#2B140A", 226, 72],
  ["تشويق", "thriller", "#3A1807", "#E0A94A", 260, 56], ["روايات عربية", "arabic", "#C46A24", "#2B140A", 280, 68], ["جديد الكتب", "new", "#D2BB93", "#2B140A", 232, 62], ["الأكثر طلبًا", "popular", "#4A3A1E", "#F9F0DE", 254, 64],
] as const;
const PH = "[نبذة — تُكتب من لوحة التحكم]";
const BOOKS = [ // slug, title, author, publisher, stock, cover
  ["vengansa-3", "فينغانزا ٣ — صحوة دراكولا", "محمد الشيخ", "صفحات كتابية", 20, "cover-vengansa-3.jpg"],
  ["vengansa-2", "فينغانزا ٢ — ثأر في بلاد غريبة", "محمد الشيخ", "صفحات كتابية", 12, "cover-vengansa-2.jpg"],
  ["curses-from-the-past", "لعنات من الماضي", "أحمد سمير وعبد الله العروني", "[يُحدَّد]", 0, "cover-curses.jpg"],
] as const;

async function main() {
  // البذر مرة وحدة فقط، حتى ما ترجعش أشياء عدّلها المدير عند كل تشغيل
  if (await one("SELECT 1 x FROM asala_settings WHERE key='seeded'")) return console.log("بيانات البداية موجودة من قبل");
  for (const [i, c] of CATS.entries())
    await run("INSERT OR IGNORE INTO asala_categories(name,slug,color,fg,height,width,sort) VALUES(?,?,?,?,?,?,?)", [...c, i + 1]);
  await run("INSERT OR IGNORE INTO asala_settings(key,value) VALUES('usd_rate','6')");
  if (!(await one("SELECT 1 x FROM asala_rate_history LIMIT 1"))) await run("INSERT INTO asala_rate_history(rate,created_at) VALUES(6,?)", [now()]);
  const horror = (await one<{ id: number }>("SELECT id FROM asala_categories WHERE slug='horror'"))?.id ?? null;
  if (!(await all("SELECT 1 x FROM asala_books LIMIT 1")).length) {
    for (const [i, [slug, title, author, publisher, stock, cover]] of BOOKS.entries()) {
      const img = await saveImage(await readFile(`public/assets/${cover}`));
      // ترتيب العرض: الأحدث أولًا
      const at = new Date(Date.now() - i * 1000).toISOString();
      await run(`INSERT INTO asala_books(slug,title,author,publisher,category_id,synopsis,price_usd,cost_usd,stock,cover_image_id,created_at,updated_at) VALUES(?,?,?,?,?,?,5,3,?,?,?,?)`,
        [slug, title, author, publisher, horror, PH, stock, img, at, now()]);
    }
  }
  if (!(await all("SELECT 1 x FROM asala_contests LIMIT 1")).length)
    await run("INSERT INTO asala_contests(title,description,prize,starts_at,ends_at,countries,active) VALUES(?,?,?,'','',?,1)",
      ["مسابقة القرّاء على انستغرام — ليبيا وتونس", "", "[كتب هدية]", "ليبيا، تونس"]);
  for (const city of ["بنغازي", "طرابلس", "مصراتة", "سبها", "البيضاء", "أخرى"])
    await run("INSERT OR IGNORE INTO asala_shipping_zones(city,price) VALUES(?,NULL)", [city]);
  await run("INSERT OR IGNORE INTO asala_settings(key,value) VALUES('seeded','true')");
  console.log("تمت إضافة بيانات البداية");
}
main().catch((e) => { console.error(e); process.exit(1); });
