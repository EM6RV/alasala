"use client";
import Link from "next/link";
import { useState } from "react";
import { waLink } from "@/lib/util";
import { post } from "./post";
import { Price, PriceNote, useStore } from "./store";

export function BuyBox({ book, whatsapp }: { book: { id: number; title: string; price_usd: number; stock: number }; whatsapp: string }) {
  const { add } = useStore();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const max = Math.min(9, book.stock);
  return (
    <div className="mt-3">
      <p className="font-head text-4xl font-bold text-brown"><Price value={book.price_usd} /></p>
      <PriceNote value={book.price_usd} />
      {book.stock > 0 ? (
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap gap-3">
            <div className="flex items-center overflow-hidden rounded-lg border border-line bg-card">
              <button className="min-h-11 min-w-11 text-xl" aria-label="أنقص الكمية" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
              <output aria-label="الكمية" className="w-10 text-center font-bold">{qty}</output>
              <button className="min-h-11 min-w-11 text-xl" aria-label="زيد الكمية" disabled={qty >= max} onClick={() => setQty(qty + 1)}>+</button>
            </div>
            <button className="btn btn-brown flex-1" onClick={() => { add(book.id, qty); setAdded(true); }}>أضف للسلة · <Price value={book.price_usd * qty} /></button>
          </div>
          {added && <p role="status" className="card p-3">تمت الإضافة للسلة — <Link href="/checkout" className="font-bold text-rust underline">أكمل الطلب</Link></p>}
          <a className="btn btn-line" target="_blank" rel="noopener" href={waLink(whatsapp, `مرحبا، نبي نطلب «${book.title}» — الكمية ${qty}`)}>اطلب مباشرة عبر واتساب</a>
        </div>
      ) : (
        <ReserveBox bookId={book.id} />
      )}
    </div>
  );
}

function ReserveBox({ bookId }: { bookId: number }) {
  const [state, setState] = useState<{ code?: string; error?: string; busy?: boolean }>({});
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setState({ busy: true });
    try {
      setState(await post<{ code: string }>("/api/reservations", { ...f, qty: Number(f.qty), book_id: bookId }));
    } catch (err) {
      setState({ error: (err as Error).message });
    }
  }
  return (
    <div id="reserve" className="mt-4 rounded-xl border-2 border-dashed border-stamp p-4">
      {state.code ? (
        <p role="status" className="font-semibold">تم حجز نسختك برقم <bdi className="font-bold">{state.code}</bdi>. أول ما تتوفر نكلموك.</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <p className="font-bold text-stamp">النسخ خلصت، بس تقدر تحجز نسختك</p>
          <label className="label">الاسم<input name="name" required minLength={2} autoComplete="name" className="field" /></label>
          <label className="label">الهاتف<input name="phone" required inputMode="tel" autoComplete="tel" placeholder="09XXXXXXXX" className="field" dir="ltr" /></label>
          <label className="label">الكمية<select name="qty" className="field">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n}>{n}</option>)}</select></label>
          <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
          {state.error && <p role="alert" className="font-semibold text-stamp">{state.error}</p>}
          <button className="btn btn-brown" disabled={state.busy}>احجز نسختي</button>
        </form>
      )}
    </div>
  );
}
