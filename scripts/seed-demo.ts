// بيانات تجريبية لرؤية الرسوم — لا تشغّلها على قاعدة الإنتاج
import "./env";
import { all, one, run, tx } from "../lib/db";
import { toLyd } from "../lib/money";

async function main() {
  if (!process.env.TURSO_DATABASE_URL?.startsWith("file:") && !process.argv.includes("--force"))
    throw new Error("هذه بيانات وهمية. القاعدة ليست ملفًا محليًا؛ لو متأكد أنها قاعدة تجربة أضف --force");
  const books = await all("SELECT id,title,price_usd,cost_usd FROM asala_books");
  if (!books.length) throw new Error("شغّل db:seed أولًا");
  const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400_000).toISOString();
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

  await run("INSERT OR IGNORE INTO asala_discount_codes(code,kind,value,max_uses,created_at) VALUES('ASALA10','pct',10,100,?)", [iso(0)]);
  await run("INSERT OR IGNORE INTO asala_discount_codes(code,kind,value,max_uses,created_at) VALUES('KITAB1','usd',1,100,?)", [iso(0)]);

  if (!(await one("SELECT 1 x FROM asala_orders LIMIT 1"))) {
    const names = ["سالم", "مريم", "أيمن", "هدى", "عمر", "سارة"], cities = ["بنغازي", "طرابلس", "مصراتة", "سبها"];
    for (let i = 0; i < 60; i++) {
      const b = pick(books), qty = 1 + Math.floor(Math.random() * 3), at = iso(59 - i + Math.random() * 0.5), k = Math.floor(Math.random() * names.length);
      const status = i > 55 ? "new" : pick(["delivered", "delivered", "delivered", "delivered", "cancelled"]);
      const price = toLyd(b.price_usd, 6), name = names[k], phone = `091000000${k}`, city = pick(cities);
      await tx(async (t) => {
        const { id } = await t.run(`INSERT INTO asala_orders(code,customer_name,phone,city,area,notes,subtotal,shipping,total,rate,shown_currency,status,source,created_at,updated_at)
          VALUES(?,?,?,?,'','تجريبي',?,0,?,6,'LYD',?,'tiktok',?,?)`, [String(1048 + i), name, phone, city, price * qty, price * qty, status, at, at]);
        await t.run("INSERT INTO asala_order_items(order_id,book_id,title,qty,price_usd,cost_usd,price_lyd,cost_lyd) VALUES(?,?,?,?,?,?,?,?)",
          [id, b.id, b.title, qty, b.price_usd, b.cost_usd, price, toLyd(b.cost_usd, 6)]);
        await t.run("INSERT INTO asala_order_events(order_id,status,note,created_at) VALUES(?,?,'',?)", [id, status, at]);
        await t.run("INSERT OR IGNORE INTO asala_customers(phone,name,city,created_at) VALUES(?,?,?,?)", [phone, name, city, at]);
      });
    }
    for (let d = 0; d < 60; d++)
      for (const source of ["tiktok", "instagram", "whatsapp", "direct"])
        await run("INSERT OR IGNORE INTO asala_visits(day,source,count) VALUES(?,?,?)", [iso(d).slice(0, 10), source, 1 + Math.floor(Math.random() * (source === "tiktok" ? 30 : 8))]);
    const c = await one<{ id: number }>("SELECT id FROM asala_contests ORDER BY id LIMIT 1");
    if (c) for (let i = 1; i <= 40; i++)
      await run("INSERT OR IGNORE INTO asala_contest_entries(contest_id,handle,country,created_at) VALUES(?,?,?,?)", [c.id, `reader_${i}`, i % 3 ? "ليبيا" : "تونس", iso(i % 10)]);
  }
  console.log("تمت إضافة البيانات التجريبية (أكواد: ASALA10 و KITAB1)");
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
