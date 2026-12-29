"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { imgSrc } from "@/lib/content";
import { lyd, usd } from "@/lib/money";
import { waLink } from "@/lib/util";
import { post } from "./post";
import { useStore } from "./store";

interface Quote {
  rate: number; subtotal: number; discount: number; shipping: number; shippingKnown: boolean; total: number; code: string | null;
  lines: { id: number; slug: string; title: string; qty: number; max: number; short: boolean; price_usd: number; price_lyd: number; line: number; cover: number | null }[];
}
interface Done {
  code: string; total: number; discount: number; shipping: number; shippingKnown: boolean; discountCode: string | null;
  lines: { title: string; qty: number; line: number }[];
}

export function Checkout({ zones, whatsapp }: { zones: { city: string; price: number | null }[]; whatsapp: string }) {
  const { cart, ready, setQty, clear, currency } = useStore();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [city, setCity] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [code, setCode] = useState("");
  const [codeMsg, setCodeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<(Done & { wa: string }) | null>(null);
  const key = JSON.stringify(cart);

  const refresh = useCallback(async (useCode: string) => {
    if (!cart.length) return setQuote(null);
    try {
      const q = await post<Quote>("/api/quote", { items: cart, city, code: useCode });
      setQuote(q);
      setError("");
      // كتاب انحذف أو انخفى: نشيله من السلة حتى ما يتعطلش الطلب
      for (const item of cart) if (!q.lines.some((l) => l.id === item.id)) setQty(item.id, 0);
      if (useCode && !q.code) { setCode(""); setCodeMsg({ ok: false, text: "الكود غير صحيح أو منتهي" }); }
      return q;
    } catch (e) { setError((e as Error).message); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, city]);
  useEffect(() => { if (ready) refresh(code); }, [ready, refresh, code]);

  async function applyCode() {
    const c = codeInput.trim().toUpperCase();
    if (!c) return;
    const q = await refresh(c);
    if (q?.code) { setCode(q.code); setCodeMsg({ ok: true, text: `تم تطبيق الكود ${q.code}` }); }
    else if (q) { setCode(""); setCodeMsg({ ok: false, text: "الكود غير صحيح أو منتهي" }); }
  }

  const money = (l: number) => (currency === "USD" && quote ? usd(l / quote.rate) : lyd(l));

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const o = await post<Done>("/api/orders", { ...f, city, items: cart, code, currency, source: localStorage.getItem("asala_source") ?? "direct" });
      const msg = [`طلب جديد رقم ${o.code}`, ...o.lines.map((l) => `- ${l.title} × ${l.qty} = ${lyd(l.line)}`),
        o.discountCode ? `خصم ${o.discountCode}: ${lyd(o.discount)}` : "", o.shippingKnown ? `التوصيل: ${lyd(o.shipping)}` : "التوصيل: يُحدَّد",
        `الإجمالي: ${lyd(o.total)}`, `الاسم: ${f.name}`, `الهاتف: ${f.phone}`, `المدينة: ${city} ${f.area}`].filter(Boolean).join("\n");
      setDone({ ...o, wa: waLink(whatsapp, msg) });
      clear();
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
      refresh(code);
    } finally { setBusy(false); }
  }

  if (done)
    return (
      <div className="card mx-auto mt-6 max-w-lg p-8 text-center">
        <span className="stamp text-2xl">تم</span>
        <h1 className="mt-4 text-4xl font-bold text-brown">وصل طلبك</h1>
        <p className="mt-2 text-lg">رقم الطلب <bdi className="font-bold">#{done.code}</bdi></p>
        <p className="mt-1">تدفع عند الاستلام <bdi className="font-bold">{lyd(done.total)}</bdi>{!done.shippingKnown && " + التوصيل"}</p>
        <div className="mt-6 flex flex-col gap-3">
          <a href={done.wa} target="_blank" rel="noopener" className="btn btn-brown">أكّد الطلب بالواتساب</a>
          <Link href="/track" className="btn btn-line">تتبع طلبك</Link>
          <Link href="/" className="btn">الرجوع للرئيسية</Link>
        </div>
      </div>
    );
  if (ready && cart.length > 0 && !quote && error)
    return (
      <div className="card mx-auto mt-6 max-w-lg p-8 text-center">
        <p role="alert" className="mb-4 font-semibold text-stamp">{error}</p>
        <button className="btn btn-brown" onClick={() => refresh(code)}>حاول مرة ثانية</button>
      </div>
    );
  if (!ready || (cart.length > 0 && !quote)) return <p className="py-20 text-center">لحظة...</p>;
  if (!cart.length || !quote?.lines.length)
    return (
      <div className="card mx-auto mt-6 max-w-lg p-8 text-center">
        <p className="mb-4 text-lg">سلتك فاضية</p>
        {cart.length > 0 && <button className="btn btn-line ml-2" onClick={clear}>أفرغ السلة</button>}
        <Link href="/books" className="btn btn-brown">تصفّح الروايات</Link>
      </div>
    );

  return (
    <div className="mt-4 grid items-start gap-6 lg:grid-cols-2">
      <section aria-label="ملخص السلة" className="card p-4 lg:order-2">
        <ul className="divide-y divide-line">
          {quote.lines.map((l) => (
            <li key={l.id} className="flex gap-3 py-3">
              <img src={imgSrc(l.cover, "/assets/logo.jpg")} alt="" width={52} height={72} className="h-18 w-13 flex-none rounded object-cover" />
              <div className="min-w-0 flex-1">
                <Link href={`/book/${l.slug}`} className="block truncate font-semibold">{l.title}</Link>
                <p className="text-sm">{money(l.price_lyd)}</p>
                {l.short && <p className="text-sm font-bold text-stamp">{l.max ? "الكمية المطلوبة غير متوفرة، نقّصها" : "نفد، احذفه من السلة"}</p>}
                <div className="mt-1 flex flex-wrap items-center">
                  <button className="min-h-11 min-w-11 rounded border border-line" aria-label="أنقص" onClick={() => setQty(l.id, l.qty - 1)}>−</button>
                  <span className="w-9 text-center font-bold">{l.qty}</span>
                  <button className="min-h-11 min-w-11 rounded border border-line" aria-label="زيد" disabled={l.qty >= l.max} onClick={() => setQty(l.id, l.qty + 1)}>+</button>
                  <button className="mr-auto min-h-11 px-3 text-sm text-stamp underline" onClick={() => setQty(l.id, 0)}>حذف</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-line pt-3">
          <label className="label">عندك كود خصم؟
            <span className="flex gap-2">
              <input className="field min-w-0 flex-1 uppercase" dir="ltr" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && applyCode()} />
              <button type="button" className="btn btn-line" onClick={applyCode}>تطبيق</button>
            </span>
          </label>
          {codeMsg && <p role="status" className={`mt-1 text-sm font-semibold ${codeMsg.ok ? "text-rust" : "text-stamp"}`}>{codeMsg.text}</p>}
        </div>
        <dl className="mt-4 space-y-1">
          <Row k="المجموع الفرعي" v={money(quote.subtotal)} />
          {quote.code && <Row k={`خصم ${quote.code}`} v={`− ${money(quote.discount)}`} />}
          <Row k="التوصيل" v={!city ? "اختار المدينة" : quote.shippingKnown ? money(quote.shipping) : "يُحدَّد عند التأكيد"} />
          <div className="flex justify-between border-t border-line pt-2 font-head text-2xl font-bold text-brown"><dt>الإجمالي</dt><dd><bdi>{money(quote.total)}</bdi></dd></div>
        </dl>
        {currency === "USD" && <p className="mt-2 rounded bg-paper p-2 font-semibold">تدفع عند الاستلام <bdi>{lyd(quote.total)}</bdi> بسعر اليوم</p>}
      </section>

      <form onSubmit={submit} className="card flex flex-col gap-3 p-4">
        <h2 className="text-2xl font-bold text-brown">بيانات التوصيل</h2>
        <label className="label">الاسم<input name="name" required minLength={2} autoComplete="name" className="field" /></label>
        <label className="label">الهاتف<input name="phone" required inputMode="tel" autoComplete="tel" placeholder="09XXXXXXXX" dir="ltr" className="field" /></label>
        <label className="label">المدينة
          <select required className="field" value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">اختار المدينة</option>
            {zones.map((z) => <option key={z.city} value={z.city}>{z.city}{z.price != null ? ` — ${lyd(z.price)}` : ""}</option>)}
          </select>
        </label>
        <label className="label">الحي<input name="area" className="field" /></label>
        <label className="label">ملاحظات<textarea name="notes" rows={3} className="field" /></label>
        <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
        <p className="rounded bg-paper p-3 font-semibold">طريقة الدفع: عند الاستلام بالدينار الليبي — <bdi>{lyd(quote.total)}</bdi></p>
        {error && <p role="alert" className="font-semibold text-stamp">{error}</p>}
        <button className="btn btn-brown" disabled={busy}>{busy ? "لحظة..." : "أكّد الطلب"}</button>
      </form>
    </div>
  );
}
const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-3"><dt>{k}</dt><dd><bdi>{v}</bdi></dd></div>;
