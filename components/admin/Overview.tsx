"use client";
import Link from "next/link";
import { useState } from "react";
import { lyd, num } from "@/lib/money";
import { fmtDateTime, STATUS } from "@/lib/util";
import { Chart } from "./Chart";
import { Head, Kpi, Loading, PeriodTabs, useAdmin, useData } from "./ui";

interface Data {
  totals: { revenue: number; profit: number; margin: number; orders: number; average: number };
  series: { key: string; revenue: number; profit: number }[];
  newCount: number;
  low: { id: number; title: string; stock: number }[];
  best: { title: string; qty: number }[];
  latest: { id: number; code: string; customer_name: string; city: string; total: number; status: string; created_at: string }[];
}

export function Overview() {
  const [period, setPeriod] = useState("30");
  const { data, error } = useData<Data>(`overview?period=${period}`);
  const { badges, openRate } = useAdmin();
  const days = badges?.rateAt ? Math.floor((Date.now() - new Date(badges.rateAt).getTime()) / 86400_000) : null;
  const stale = badges && (days === null || days > 7);
  const rateCard = badges && (
    <div className={`card flex flex-col justify-center gap-2 p-4 ${stale ? "!border-stamp !bg-[#f6d9cf]" : "!bg-[#f8e3a8]"}`} role={stale ? "alert" : undefined}>
      <p className="font-semibold">{stale ? "سعر الدولار يحتاج تحديث — " : ""}{badges.rateAt ? `آخر تحديث: ${fmtDateTime(badges.rateAt)}` : "السعر ما تحدّثش من البداية"}</p>
      <p className="kpi"><bdi dir="ltr">1$ = {badges.rate.toFixed(2)} د.ل</bdi></p>
      <button className="btn btn-brown" onClick={openRate}>حدّث السعر</button>
    </div>
  );
  return (
    <>
      <Head title="نظرة عامة"><PeriodTabs value={period} onChange={setPeriod} /></Head>
      {!data ? <Loading error={error} /> : (
        <div className="flex flex-col gap-4">
          <div className="sm:hidden">{rateCard}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi label="الإيرادات" value={lyd(data.totals.revenue)} sub="من الطلبات المسلّمة" />
            <Kpi label="صافي الربح" value={lyd(data.totals.profit)} sub={`الهامش ${num(data.totals.margin)}%`} />
            <Kpi label="عدد الطلبات" value={num(data.totals.orders)} sub={`متوسط الطلب ${lyd(data.totals.average)}`} />
            <Kpi label="طلبات جديدة" value={num(data.newCount)}><Link href="/admin/orders?status=new" className="btn btn-gold mt-1 !px-3 text-sm">افتحها</Link></Kpi>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <section className="card p-4 sm:col-span-2"><h2 className="text-xl font-bold">المبيعات والأرباح</h2><Chart data={data.series} /></section>
            <div className="hidden sm:flex sm:flex-col">{rateCard}</div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="card p-4">
              <h2 className="text-xl font-bold">تنبيهات المخزون</h2>
              {data.low.length ? <ul>{data.low.map((b) => <li key={b.id} className="flex justify-between gap-2 border-b border-line py-2"><span className="truncate">{b.title}</span><strong className={b.stock ? "" : "text-stamp"}>{b.stock ? `باقي ${b.stock}` : "نفد"}</strong></li>)}</ul> : <p>المخزون تمام.</p>}
            </section>
            <section className="card p-4">
              <h2 className="text-xl font-bold">الأكثر مبيعًا</h2>
              {data.best.length ? <ol>{data.best.map((b) => <li key={b.title} className="flex justify-between gap-2 border-b border-line py-2"><span className="truncate">{b.title}</span><strong>{b.qty}</strong></li>)}</ol> : <p>ما فيش مبيعات لتوا.</p>}
            </section>
          </div>
          <section className="sm:card sm:p-4">
            <h2 className="mb-2 text-xl font-bold">آخر الطلبات</h2>
            <table className="rtable">
              <thead><tr><th>الرقم</th><th>العميل</th><th>المدينة</th><th>المبلغ</th><th>الحالة</th><th /></tr></thead>
              <tbody>{data.latest.map((o) => (
                <tr key={o.id}>
                  <td data-label="الرقم">#{o.code}</td><td data-label="العميل">{o.customer_name}</td><td data-label="المدينة">{o.city}</td>
                  <td data-label="المبلغ"><bdi>{lyd(o.total)}</bdi></td><td data-label="الحالة"><span className={`badge badge-${o.status}`}>{STATUS[o.status]}</span></td>
                  <td><Link className="btn btn-line btn-full !px-3" href={`/admin/orders?open=${o.id}`}>فتح</Link></td>
                </tr>
              ))}</tbody>
            </table>
            {!data.latest.length && <p>ما فيش طلبات لتوا.</p>}
          </section>
        </div>
      )}
    </>
  );
}
