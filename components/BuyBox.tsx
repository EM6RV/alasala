"use client";
import Link from "next/link";
import { useState } from "react";
import { waLink } from "@/lib/util";
import { ReserveForm } from "./ReserveForm";
import { Price, PriceNote, useStore } from "./store";

export function BuyBox({ book, whatsapp, cities }: { book: { id: number; title: string; price_usd: number; max: number }; whatsapp: string; cities: string[] }) {
  const { add } = useStore();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const max = book.max;
  return (
    <div className="mt-3">
      <p className="font-head text-4xl font-bold text-brown"><Price value={book.price_usd} /></p>
      <PriceNote value={book.price_usd} />
      {max > 0 ? (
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
        <ReserveForm book={book} cities={cities} whatsapp={whatsapp} />
      )}
    </div>
  );
}

