"use client";
import { useState } from "react";
import { lyd, num, round2, toLyd, usd } from "@/lib/money";
import { fmtDate, fmtDateTime, RES_STATUS, STATUS, waLink, SOURCES } from "@/lib/util";
import { Bars, Chart } from "./Chart";
import { api, Head, Kpi, Loading, PeriodTabs, Sheet, Switch, useAction, useAdmin, useData } from "./ui";

interface Res {
  id: number; code: string; name: string; phone: string; city: string; qty: number; status: string; created_at: string; order_code: string | null;
  book_id: number | null; title: string; stock: number | null; price_usd: number | null;
  discount_code: string | null; discount_kind: string | null; discount_value: number | null; zone_price: number | null;
}
interface ResBook { id: number; title: string; stock: number; price_usd: number }
type Msg = { name: string; code: string; link: string };

export function Reservations() {
  const { data, error, reload } = useData<{ reservations: Res[]; books: ResBook[]; cities: string[] }>("reservations");
  const act = useAction();
  const [messages, setMessages] = useState<Msg[] | null>(null);
  const [conv, setConv] = useState<Res | null>(null);
  const [contact, setContact] = useState<Res | null>(null);
  const { badges } = useAdmin();
  const rate = badges?.rate ?? 0;
  const waiting = data?.reservations.filter((r) => r.status === "waiting").length ?? 0;
  const notify = async (ids?: number[]) => {
    const r = await act(() => api<{ messages: Msg[] }>("reservations/notify", "POST", { ids }), "الرسائل جاهزة");
    if (r) { setMessages(r.messages); reload(); }
  };
  return (
    <>
      <Head title="الحجوزات" />
      <div className="mb-4 flex flex-col items-center justify-between gap-3 rounded-xl bg-brown p-4 text-card sm:flex-row">
        <p className="text-lg font-bold">{waiting} حجوزات بانتظار توفّر النسخ</p>
        <button className="btn btn-gold w-full sm:w-auto" disabled={!waiting} onClick={() => notify()}>أبلغ كل الحاجزين</button>
      </div>
      {!data ? <Loading error={error} /> : !data.reservations.length ? <p className="card p-6 text-center">ما فيش حجوزات.</p> : (
        <div className="sm:card sm:overflow-x-auto sm:p-2">
          <table className="rtable">
            <thead><tr><th>الرقم</th><th>العميل</th><th>الكتاب</th><th>الكمية</th><th>الحالة</th><th>إجراء</th></tr></thead>
            <tbody>{data.reservations.map((r) => (
              <tr key={r.id}>
                <td data-label="الرقم"><bdi>{r.code}</bdi></td>
                <td data-label="العميل"><span>{r.name} <bdi dir="ltr">{r.phone}</bdi><span className="block text-xs">{r.city || "—"} · {fmtDateTime(r.created_at)}</span></span></td>
                <td data-label="الكتاب"><span>{r.title}<span className="block text-xs">{r.book_id ? `المخزون ${r.stock}` : "كتاب مطلوب بالاسم"}{r.discount_code && ` · كود ${r.discount_code}`}</span></span></td>
                <td data-label="الكمية">{r.qty}</td>
                <td data-label="الحالة"><span className={`badge badge-${r.status}`}>{RES_STATUS[r.status]}</span></td>
                <td>{r.status === "converted" ? <span>طلب #{r.order_code}</span> : (
                  <div className="flex w-full flex-wrap gap-2">
                    <button className="btn btn-gold flex-1 !px-3 text-sm" onClick={() => setContact(r)}>تواصل</button>
                    <button className="btn btn-brown flex-1 !px-3 text-sm" disabled={!!r.book_id && (r.stock ?? 0) < r.qty} onClick={() => setConv(r)}>حوّل لطلب</button>
                  </div>
                )}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {messages && (
        <Sheet title="أرسل رسائل واتساب" onClose={() => setMessages(null)}>
          <p className="mb-2">اضغط على كل اسم لفتح الرسالة الجاهزة وأرسلها.</p>
          <div className="flex flex-col gap-2">{messages.map((m) => <a key={m.code} className="btn btn-brown" href={m.link} target="_blank" rel="noopener">{m.name} — {m.code}</a>)}</div>
        </Sheet>
      )}
      {contact && <Contact r={contact} rate={rate} onClose={() => setContact(null)} onDone={() => { setContact(null); reload(); }} />}
      {conv && (
        <Sheet title={`تحويل ${conv.code} لطلب`} onClose={() => setConv(null)}>
          <form className="flex flex-col gap-3" onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            const body = { city: f.city, area: f.area, code: f.code, book_id: f.book_id ? Number(f.book_id) : undefined, shipping: f.shipping ? Number(f.shipping) : undefined };
            const r = await act(() => api<{ code: string }>(`reservations/${conv.id}/convert`, "POST", body), "تم إنشاء الطلب");
            if (r) { setConv(null); reload(); }
          }}>
            {!conv.book_id && (
              <label className="label">الكتاب المطلوب: {conv.title}
                <select name="book_id" required className="field"><option value="">اختار من كتبك</option>{data?.books.map((b) => <option key={b.id} value={b.id}>{b.title} (المخزون {b.stock})</option>)}</select>
              </label>
            )}
            <label className="label">كود الخصم<input name="code" className="field uppercase" dir="ltr" defaultValue={conv.discount_code ?? ""} /></label>
            <label className="label">سعر التوصيل المتفق عليه (د.ل)<input name="shipping" type="number" step="0.01" min="0" className="field" placeholder="سعر المدينة" /></label>
            <label className="label">المدينة<select name="city" required className="field" defaultValue={data?.cities.includes(conv.city) ? conv.city : ""}><option value="">اختار</option>{data?.cities.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="label">الحي<input name="area" className="field" /></label>
            <button className="btn btn-brown">أنشئ الطلب</button>
          </form>
        </Sheet>
      )}
    </>
  );
}

function Contact({ r, rate, onClose, onDone }: { r: Res; rate: number; onClose: () => void; onDone: () => void }) {
  const act = useAction();
  const [price, setPrice] = useState(r.price_usd ? String(toLyd(r.price_usd, rate)) : "");
  const [ship, setShip] = useState(r.zone_price != null ? String(r.zone_price) : "");
  const books = (Number(price) || 0) * r.qty;
  const off = !r.discount_value ? 0 : Math.min(books, r.discount_kind === "pct" ? round2((books * r.discount_value) / 100) : toLyd(r.discount_value, rate));
  const total = round2(books - off + (Number(ship) || 0));
  const hello = `مرحبا ${r.name}، بخصوص حجزك رقم ${r.code} لكتاب «${r.title}» (الكمية ${r.qty}):`;
  const details = [price && `سعر الكتب: ${lyd(books)}`, off > 0 && `خصم ${r.discount_code}: ${lyd(off)}`, ship !== "" && `التوصيل${r.city ? ` إلى ${r.city}` : ""}: ${lyd(Number(ship))}`,
    price && `الإجمالي: ${lyd(total)}`].filter(Boolean).join("\n");
  const send = (status: "notified" | "declined", text: string, label: string, style: string) => (
    <a className={`btn ${style}`} target="_blank" rel="noopener" href={waLink(r.phone, `${hello}\n${text}`)}
      onClick={async () => { await act(() => api(`reservations/${r.id}/status`, "POST", { status })); onDone(); }}>{label}</a>
  );
  return (
    <Sheet title={`تواصل مع ${r.name}`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p><bdi dir="ltr">{r.phone}</bdi> — {r.city || "بدون مدينة"}<br />{r.title} × {r.qty}</p>
        <label className="label">سعر النسخة (د.ل)<input type="number" step="0.01" min="0" className="field" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <label className="label">سعر التوصيل (د.ل)<input type="number" step="0.01" min="0" className="field" value={ship} onChange={(e) => setShip(e.target.value)} /></label>
        {price && <p className="rounded bg-paper p-2 font-bold">الإجمالي: {lyd(total)}{off > 0 && ` (بعد خصم ${lyd(off)})`}</p>}
        {send("notified", `الكتاب متوفر.\n${details}\nتحب نأكد الطلب؟`, "متوفر — أرسل واتساب", "btn-brown")}
        {send("notified", `نقدر نوفره لك.\n${details}\nتحب نطلبه؟`, "نقدر نوفره — أرسل واتساب", "btn-line")}
        {send("declined", "نعتذر منك، ما نقدرش نوفره حاليًا.", "غير متوفر — أرسل اعتذار", "btn-stamp")}
      </div>
    </Sheet>
  );
}

interface Code { id: number; code: string; kind: string; value: number; max_uses: number | null; used: number; expires_at: string | null; active: number }
export function Discounts() {
  const { data, error, reload } = useData<{ codes: Code[]; uses: number; monthValue: number }>("discounts");
  const act = useAction();
  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const ok = await act(() => api("discounts", "POST", { code: f.code, kind: f.kind, value: Number(f.value), max_uses: f.max_uses ? Number(f.max_uses) : null, expires_at: f.expires_at || null }), "تم إنشاء الكود");
    if (ok) { form.reset(); reload(); }
  }
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <Head title="أكواد الخصم" />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Kpi label="أكواد فعالة" value={data?.codes.filter((c) => c.active && (!c.expires_at || c.expires_at >= today) && (c.max_uses == null || c.used < c.max_uses)).length ?? "—"} />
        <Kpi label="مرات الاستخدام" value={data?.uses ?? "—"} />
        <Kpi label="خصومات هذا الشهر" value={data ? lyd(data.monthValue) : "—"} sub="من الطلبات المسلّمة" />
      </div>
      <form onSubmit={create} className="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <label className="label">الكود<input name="code" required className="field uppercase" dir="ltr" /></label>
        <label className="label">النوع<select name="kind" className="field"><option value="pct">نسبة %</option><option value="usd">مبلغ ثابت بالدولار</option></select></label>
        <label className="label">القيمة<input name="value" type="number" step="0.01" min="0.01" required className="field" /></label>
        <label className="label">أقصى عدد استخدام<input name="max_uses" type="number" min="1" className="field" placeholder="بدون حد" /></label>
        <label className="label">تاريخ الانتهاء<input name="expires_at" type="date" className="field" /></label>
        <button className="btn btn-brown self-end">إنشاء الكود</button>
      </form>
      {!data ? <Loading error={error} /> : (
        <div className="sm:card sm:p-2">
          <table className="rtable">
            <thead><tr><th>الكود</th><th>النوع</th><th>القيمة</th><th>الاستخدام</th><th>الانتهاء</th><th>مفعّل</th></tr></thead>
            <tbody>{data.codes.map((c) => (
              <tr key={c.id}>
                <td data-label="الكود"><bdi className="font-bold">{c.code}</bdi></td>
                <td data-label="النوع">{c.kind === "pct" ? "نسبة" : "مبلغ ثابت"}</td>
                <td data-label="القيمة"><bdi>{c.kind === "pct" ? `${c.value}%` : usd(c.value)}</bdi></td>
                <td data-label="الاستخدام"><bdi dir="ltr">{c.used} / {c.max_uses ?? "∞"}</bdi></td>
                <td data-label="الانتهاء">{c.expires_at ? fmtDate(c.expires_at) : "بدون"}</td>
                <td data-label="مفعّل"><Switch on={!!c.active} label={`تفعيل ${c.code}`} onChange={async () => { await act(() => api(`discounts/${c.id}/toggle`, "POST")); reload(); }} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

interface Report {
  totals: Record<string, number>; series: { key: string; revenue: number; profit: number }[];
  cities: { city: string; orders: number; revenue: number; shipping: number }[]; books: { title: string; qty: number; profit: number }[]; sources: { source: string; count: number }[];
}
export function Analytics() {
  const [period, setPeriod] = useState("30");
  const { data, error } = useData<Report>(`analytics?period=${period}`);
  const exp = (type: string, label: string) => <a className="btn btn-line flex-1 text-sm" href={`/api/admin/analytics.csv?period=${period}&type=${type}`}>{label}</a>;
  return (
    <>
      <Head title="الأرباح والتحليلات"><PeriodTabs value={period} onChange={setPeriod} /></Head>
      {!data ? <Loading error={error} /> : (
        <div className="flex flex-col gap-4">
          <p className="text-sm">الأرباح من الطلبات المسلّمة فقط، بالدينار وبسعر الصرف والتكلفة وقت الشراء، بعد الخصم ودون رسوم التوصيل.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi label="إجمالي الإيرادات" value={lyd(data.totals.revenue)} />
            <Kpi label="تكلفة الكتب" value={lyd(data.totals.cost)} />
            <Kpi label="صافي الربح" value={lyd(data.totals.profit)} sub={`الهامش ${num(data.totals.margin)}%`} />
            <Kpi label="معدل التحويل" value={`${num(data.totals.conversion)}%`} sub={`${data.totals.orders} طلب من ${data.totals.visits} زيارة`} />
          </div>
          <section className="card p-4"><h2 className="text-xl font-bold">الإيرادات مقابل الربح</h2><Chart data={data.series} /></section>
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="card p-4"><h2 className="mb-2 text-xl font-bold">المبيعات حسب المدينة</h2><Bars unit="د.ل" rows={data.cities.map((c) => ({ label: c.city, value: c.revenue }))} /></section>
            <section className="card p-4"><h2 className="mb-2 text-xl font-bold">من وين جاء الزوار</h2><Bars rows={data.sources.map((s) => ({ label: SOURCES[s.source] ?? s.source, value: Number(s.count) }))} /></section>
            <section className="card p-4"><h2 className="mb-2 text-xl font-bold">أرباح كل كتاب</h2><Bars unit="د.ل" rows={data.books.map((b) => ({ label: `${b.title} (${b.qty})`, value: b.profit }))} /></section>
            <section className="card p-4">
              <h2 className="mb-2 text-xl font-bold">تحليل التوصيل</h2>
              <p>رسوم التوصيل المحصّلة: <strong>{lyd(data.totals.shipping)}</strong></p>
              <ul>{data.cities.map((c) => <li key={c.city} className="flex justify-between gap-2 border-b border-line py-1"><span>{c.city} ({c.orders} طلب)</span><bdi>{lyd(c.shipping)}</bdi></li>)}</ul>
            </section>
          </div>
          <div className="flex flex-wrap gap-2">{exp("series", "تصدير الإيرادات")}{exp("books", "تصدير أرباح الكتب")}{exp("sources", "تصدير الزوار")}</div>
        </div>
      )}
    </>
  );
}

interface Customer { id: number; name: string; city: string; phone: string; orders: number; total: number; last: string | null }
export function Customers() {
  const { data, error } = useData<{ customers: Customer[] }>("customers");
  const [open, setOpen] = useState<number | null>(null);
  const [q, setQ] = useState("");
  return (
    <>
      <Head title="العملاء" />
      <label className="label mb-3 sm:max-w-xs">بحث<input className="field" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {!data ? <Loading error={error} /> : (
        <div className="sm:card sm:p-2">
          <table className="rtable">
            <thead><tr><th>الاسم</th><th>المدينة</th><th>الهاتف</th><th>الطلبات</th><th>إجمالي الشراء</th><th>آخر طلب</th><th /></tr></thead>
            <tbody>{data.customers.filter((c) => `${c.name} ${c.phone} ${c.city}`.includes(q)).map((c) => (
              <tr key={c.id}>
                <td data-label="الاسم">{c.name}</td><td data-label="المدينة">{c.city}</td><td data-label="الهاتف"><bdi dir="ltr">{c.phone}</bdi></td>
                <td data-label="الطلبات">{c.orders}</td><td data-label="الإجمالي"><bdi>{lyd(c.total)}</bdi></td><td data-label="آخر طلب">{fmtDate(c.last)}</td>
                <td><button className="btn btn-line btn-full !px-3" onClick={() => setOpen(c.id)}>الملف</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {open && <CustomerSheet id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
function CustomerSheet({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, error } = useData<{ customer: { name: string; phone: string; city: string; notes: string | null }; orders: { id: number; code: string; total: number; status: string; created_at: string }[] }>(`customers/${id}`);
  const act = useAction();
  return (
    <Sheet title={data?.customer.name ?? "العميل"} side onClose={onClose}>
      {!data ? <Loading error={error} /> : (
        <div className="flex flex-col gap-3">
          <p><bdi dir="ltr">{data.customer.phone}</bdi> — {data.customer.city}</p>
          <a className="btn btn-brown" target="_blank" rel="noopener" href={waLink(data.customer.phone, `مرحبا ${data.customer.name}`)}>واتساب</a>
          <ul>{data.orders.map((o) => <li key={o.id}><a className="flex min-h-11 items-center justify-between gap-2 border-b border-line" href={`/admin/orders?open=${o.id}`}><span>#{o.code} · {fmtDate(o.created_at)}</span><span>{lyd(o.total)} · {STATUS[o.status]}</span></a></li>)}</ul>
          <form className="flex flex-col gap-2" onSubmit={async (e) => { e.preventDefault(); await act(() => api(`customers/${id}`, "PUT", Object.fromEntries(new FormData(e.currentTarget))), "تم حفظ الملاحظات"); }}>
            <label className="label">ملاحظات داخلية<textarea name="notes" rows={4} className="field" defaultValue={data.customer.notes ?? ""} /></label>
            <button className="btn btn-line">حفظ</button>
          </form>
        </div>
      )}
    </Sheet>
  );
}
