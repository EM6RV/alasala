"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { lyd, usd } from "@/lib/money";
import { fmtDateTime, NEXT_STATUS, STATUS, waLink } from "@/lib/util";
import { api, Head, Loading, Sheet, useAction, useData } from "./ui";

export interface Order {
  id: number; code: string; customer_name: string; phone: string; city: string; area: string; notes: string; books: string;
  subtotal: number; discount: number; discount_code: string | null; shipping: number; total: number; rate: number; shown_currency: string; status: string; source: string; created_at: string;
}
const NEXT_LABEL: Record<string, string> = { preparing: "ابدأ التجهيز", shipping: "أرسل للتوصيل", delivered: "تم التسليم" };
const message = (o: Order) => ({
  new: `مرحبا ${o.customer_name}، وصلنا طلبك رقم ${o.code} بقيمة ${lyd(o.total)}. تأكد لنا الطلب؟`,
  preparing: `مرحبا ${o.customer_name}، طلبك رقم ${o.code} قيد التجهيز.`,
  shipping: `مرحبا ${o.customer_name}، طلبك رقم ${o.code} في الطريق. المبلغ عند الاستلام ${lyd(o.total)}.`,
  delivered: `مرحبا ${o.customer_name}، نتمنى الكتب عجبتك. شكرًا لاختيارك مكتبة الأصالة.`,
  cancelled: `مرحبا ${o.customer_name}، بخصوص طلبك رقم ${o.code} الملغي.`,
}[o.status]);

export function Orders() {
  const [filter, setFilter] = useState({ status: "", q: "", city: "", from: "", to: "" });
  const [open, setOpen] = useState<number | null>(null);
  const qs = new URLSearchParams(filter).toString();
  const { data, error, reload } = useData<{ orders: Order[]; counts: Record<string, number>; cities: string[] }>(`orders?${qs}`);
  const act = useAction();

  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("open")) setOpen(Number(p.get("open")));
    if (p.get("status")) setFilter((f) => ({ ...f, status: p.get("status")! }));
  }, []);

  const move = async (id: number, status: string) => {
    if (status === "cancelled" && !confirm("متأكد تبي تلغي الطلب؟ المخزون بيرجع.")) return;
    await act(() => api(`orders/${id}/status`, "POST", { status }), `الحالة: ${STATUS[status]}`);
    reload();
  };
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFilter((f) => ({ ...f, [k]: e.target.value }));
  const total = Object.values(data?.counts ?? {}).reduce((s, n) => s + n, 0);

  return (
    <>
      <Head title="الطلبات"><a className="btn btn-line" href={`/api/admin/orders.csv?${qs}`}>تصدير CSV</a></Head>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {[["", "الكل"], ...Object.entries(STATUS)].map(([v, l]) => (
          <button key={v} className="tab" aria-pressed={filter.status === v} onClick={() => setFilter((f) => ({ ...f, status: v }))}>{l} ({v ? data?.counts[v] ?? 0 : total})</button>
        ))}
      </div>
      <div className="mb-3 grid gap-2 sm:grid-cols-4">
        <label className="label">بحث<input className="field" placeholder="رقم، اسم، هاتف" value={filter.q} onChange={set("q")} /></label>
        <label className="label">المدينة<select className="field" value={filter.city} onChange={set("city")}><option value="">كل المدن</option>{data?.cities.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="label">من<input type="date" className="field" value={filter.from} onChange={set("from")} /></label>
        <label className="label">إلى<input type="date" className="field" value={filter.to} onChange={set("to")} /></label>
      </div>
      {!data ? <Loading error={error} /> : !data.orders.length ? <p className="card p-6 text-center">ما فيش طلبات.</p> : (
        <div className="sm:card sm:overflow-x-auto sm:p-2">
          <table className="rtable">
            <thead><tr><th>الرقم</th><th>العميل</th><th>المدينة</th><th>الكتب</th><th>المبلغ</th><th>الحالة</th><th>إجراء</th></tr></thead>
            <tbody>{data.orders.map((o) => (
              <tr key={o.id}>
                <td data-label="الرقم"><button className="min-h-11 min-w-11 font-bold text-rust underline" onClick={() => setOpen(o.id)}>#{o.code}</button></td>
                <td data-label="العميل">{o.customer_name}</td><td data-label="المدينة">{o.city}</td>
                <td data-label="الكتب" className="sm:max-w-56">{o.books}</td>
                <td data-label="المبلغ"><span><bdi className="font-bold">{lyd(o.total)}</bdi>{o.discount_code && <span className="block text-xs">{o.discount_code} − {lyd(o.discount)}</span>}</span></td>
                <td data-label="الحالة"><span className={`badge badge-${o.status}`}>{STATUS[o.status]}</span></td>
                <td>{NEXT_STATUS[o.status] ? <button className="btn btn-brown btn-full !px-3 text-sm" onClick={() => move(o.id, NEXT_STATUS[o.status]!)}>{NEXT_LABEL[NEXT_STATUS[o.status]!]}</button> : <button className="btn btn-line btn-full !px-3 text-sm" onClick={() => setOpen(o.id)}>تفاصيل</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {open && <Detail key={`${open}-${data?.orders.find((o) => o.id === open)?.status}`} id={open} move={move} onClose={() => setOpen(null)} />}
    </>
  );
}

function Detail({ id, move, onClose }: { id: number; move: (id: number, s: string) => void; onClose: () => void }) {
  const { data, error } = useData<{ order: Order; items: { title: string; qty: number; price_usd: number; price_lyd: number }[]; events: { status: string; created_at: string }[] }>(`orders/${id}`);
  const o = data?.order;
  return (
    <Sheet title={o ? `طلب #${o.code}` : "الطلب"} side onClose={onClose}>
      {!o ? <Loading error={error} /> : (
        <div className="flex flex-col gap-3">
          <span className={`badge badge-${o.status} self-start`}>{STATUS[o.status]}</span>
          <div className="card p-3">
            <p className="font-bold">{o.customer_name}</p>
            <p><bdi dir="ltr">{o.phone}</bdi></p>
            <p>{o.city} — {o.area || "بدون حي"}</p>
            {o.notes && <p className="mt-1 whitespace-pre-line">ملاحظات: {o.notes}</p>}
          </div>
          <div className="card p-3">
            {data.items.map((i) => <p key={i.title} className="flex justify-between gap-2"><span>{i.title} × {i.qty} <small>({usd(i.price_usd)})</small></span><bdi>{lyd(i.price_lyd * i.qty)}</bdi></p>)}
            <hr className="my-2 border-line" />
            {o.discount_code && <p className="flex justify-between"><span>خصم {o.discount_code}</span><bdi>− {lyd(o.discount)}</bdi></p>}
            <p className="flex justify-between"><span>التوصيل</span><bdi>{lyd(o.shipping)}</bdi></p>
            <p className="flex justify-between font-bold"><span>الإجمالي</span><bdi>{lyd(o.total)}</bdi></p>
            <p className="text-sm">سعر الصرف وقت الطلب: {o.rate.toFixed(2)}</p>
          </div>
          <ol className="border-r-2 border-ginger pr-3 text-sm">{data.events.map((e, i) => <li key={i}>{STATUS[e.status]} — {fmtDateTime(e.created_at)}</li>)}</ol>
          <a className="btn btn-brown" target="_blank" rel="noopener" href={waLink(o.phone, message(o))}>تواصل واتساب</a>
          <Link className="btn btn-line" href={`/admin/print/${o.id}`} target="_blank">طباعة فاتورة / ملصق شحن</Link>
          {NEXT_STATUS[o.status] && <button className="btn btn-gold" onClick={() => move(o.id, NEXT_STATUS[o.status]!)}>{NEXT_LABEL[NEXT_STATUS[o.status]!]}</button>}
          {!["delivered", "cancelled"].includes(o.status) && <button className="btn btn-stamp" onClick={() => move(o.id, "cancelled")}>إلغاء الطلب</button>}
        </div>
      )}
    </Sheet>
  );
}
