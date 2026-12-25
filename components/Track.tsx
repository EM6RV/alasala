"use client";
import { useState } from "react";
import { lyd } from "@/lib/money";
import { fmtDateTime, STATUS } from "@/lib/util";
import { post } from "./post";

interface Result { code: string; status: string; total: number; city: string; items: { title: string; qty: number }[]; events: { status: string; created_at: string }[] }

export function Track() {
  const [r, setR] = useState<Result | null>(null);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(""); setR(null);
    try { setR(await post<Result>("/api/track", Object.fromEntries(new FormData(e.currentTarget)))); }
    catch (err) { setError((err as Error).message); }
  }
  return (
    <>
      <form onSubmit={submit} className="card flex flex-col gap-3 p-5">
        <label className="label">رقم الطلب<input name="code" required inputMode="numeric" dir="ltr" className="field" /></label>
        <label className="label">الهاتف<input name="phone" required inputMode="tel" dir="ltr" placeholder="09XXXXXXXX" className="field" /></label>
        {error && <p role="alert" className="font-semibold text-stamp">{error}</p>}
        <button className="btn btn-brown">تتبع</button>
      </form>
      {r && (
        <div className="card mt-4 p-5" role="status">
          <p className="text-lg">طلب <bdi>#{r.code}</bdi> — <strong className="text-rust">{STATUS[r.status]}</strong></p>
          <ul className="mt-2">{r.items.map((i) => <li key={i.title}>{i.title} × {i.qty}</li>)}</ul>
          <p className="mt-2">الإجمالي <bdi>{lyd(r.total)}</bdi> — {r.city}</p>
          <ol className="mt-3 border-r-2 border-ginger pr-3">{r.events.map((ev, i) => <li key={i}>{STATUS[ev.status]} <span className="text-sm">({fmtDateTime(ev.created_at)})</span></li>)}</ol>
        </div>
      )}
    </>
  );
}
