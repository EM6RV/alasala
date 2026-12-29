"use client";
import { useState } from "react";
import { lyd } from "@/lib/money";
import { waLink } from "@/lib/util";
import { post } from "./post";

interface Quote { subtotal: number; discount: number; code: string | null; shipping: number; shippingKnown: boolean; total: number }
interface Done { code: string; wa: string }

/** حجز كتاب نافد (book) أو طلب أي كتاب بالاسم (بدون book) */
export function ReserveForm({ book, cities, whatsapp }: { book?: { id: number; title: string }; cities: string[]; whatsapp: string }) {
  const [qty, setQty] = useState(1);
  const [city, setCity] = useState("");
  const [discount, setDiscount] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  async function preview(n = qty, c = city) {
    if (!book) return;
    setError("");
    try {
      const q = await post<Quote>("/api/quote", { items: [{ id: book.id, qty: n }], city: c, code: discount.trim() });
      setQuote(q);
      if (discount.trim() && !q.code) setError("كود الخصم غير صحيح أو منتهي");
    } catch (e) { setError((e as Error).message); }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const title = book?.title ?? f.book_title;
    try {
      const { code } = await post<{ code: string }>("/api/reservations", {
        name: f.name, phone: f.phone, website: f.website, city, qty, book_id: book?.id, book_title: title, discount_code: discount.trim(),
      });
      const msg = [`مرحبا، نبي نحجز «${title}»`, `رقم الحجز: ${code}`, `الكمية: ${qty}`, `الاسم: ${f.name}`, `رقمي: ${f.phone}`,
        city && `المدينة: ${city}`, discount.trim() && `كود الخصم: ${discount.trim().toUpperCase()}`].filter(Boolean).join("\n");
      setDone({ code, wa: waLink(whatsapp, msg) });
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div id="reserve" className="mt-4 rounded-xl border-2 border-dashed border-stamp p-4">
      {done ? (
        <div role="status" className="flex flex-col gap-3">
          <p className="font-semibold">تم تسجيل حجزك برقم <bdi className="font-bold">{done.code}</bdi>. ابعتلنا على الواتساب باش نأكدلك التوفر وسعر التوصيل.</p>
          <a className="btn btn-brown" href={done.wa} target="_blank" rel="noopener">أرسل الحجز على واتساب</a>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <p className="font-bold text-stamp">{book ? "النسخ خلصت، بس تقدر تحجز نسختك" : "اكتب الكتاب اللي تبيه، ونرد عليك لو نقدر نوفره"}</p>
          {!book && <label className="label">اسم الكتاب (والمؤلف لو تعرفه)<input name="book_title" required minLength={2} maxLength={200} className="field" /></label>}
          <label className="label">الاسم<input name="name" required minLength={2} autoComplete="name" className="field" /></label>
          <label className="label">رقم الواتساب<input name="phone" required inputMode="tel" autoComplete="tel" placeholder="09XXXXXXXX" className="field" dir="ltr" /></label>
          <label className="label">المدينة
            <select required className="field" value={city} onChange={(e) => { setCity(e.target.value); if (quote) preview(qty, e.target.value); }}>
              <option value="">اختار المدينة</option>
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="label">الكمية
            <select className="field" value={qty} onChange={(e) => { const n = Number(e.target.value); setQty(n); if (quote) preview(n); }}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <label className="label">كود الخصم (لو عندك)
            <span className="flex gap-2">
              <input className="field min-w-0 flex-1 uppercase" dir="ltr" value={discount} onChange={(e) => { setDiscount(e.target.value); setQuote(null); }} />
              {book && <button type="button" className="btn btn-line" onClick={() => preview()}>احسب السعر</button>}
            </span>
          </label>
          {quote && (
            <dl className="rounded bg-paper p-3">
              <div className="flex justify-between"><dt>سعر الكتب</dt><dd><bdi>{lyd(quote.subtotal)}</bdi></dd></div>
              {quote.code && <div className="flex justify-between"><dt>خصم {quote.code}</dt><dd><bdi>− {lyd(quote.discount)}</bdi></dd></div>}
              <div className="flex justify-between"><dt>التوصيل</dt><dd><bdi>{quote.shippingKnown ? lyd(quote.shipping) : "نأكده لك"}</bdi></dd></div>
              <div className="flex justify-between font-bold"><dt>الإجمالي</dt><dd><bdi>{lyd(quote.total)}</bdi></dd></div>
            </dl>
          )}
          <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
          {error && <p role="alert" className="font-semibold text-stamp">{error}</p>}
          <button className="btn btn-brown" disabled={busy}>{book ? "احجز نسختي" : "احجز الكتاب"}</button>
        </form>
      )}
    </div>
  );
}
