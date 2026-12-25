"use client";
import Link from "next/link";
import { useState } from "react";

export function Gallery({ title, images, inStock, others }: { title: string; images: string[]; inStock: boolean; others: { slug: string; title: string; src: string }[] }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <div className="plate ruled-bg relative grid place-items-center p-8">
        <img src={images[i]} alt={`غلاف ${title}`} width={320} height={448} className="shadow-book aspect-[5/7] w-[68%] max-w-xs rounded object-cover" />
        <span className={`stamp absolute top-4 left-4 !rotate-6 text-xl ${inStock ? "" : "stamp-out"}`}>{inStock ? "متوفر" : "نفد"}</span>
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {images.length > 1 && images.map((src, n) => (
          <button key={src} onClick={() => setI(n)} aria-label={`صورة ${n + 1}`} aria-pressed={i === n} className={`flex-none rounded border-2 ${i === n ? "border-brown" : "border-transparent"}`}>
            <img src={src} alt="" width={56} height={78} loading="lazy" className="h-20 w-14 rounded object-cover" />
          </button>
        ))}
        {others.map((o) => (
          <Link key={o.slug} href={`/book/${o.slug}`} aria-label={o.title} className="flex-none rounded border-2 border-transparent">
            <img src={o.src} alt="" width={56} height={78} loading="lazy" className="h-20 w-14 rounded object-cover" />
          </Link>
        ))}
      </div>
    </div>
  );
}
