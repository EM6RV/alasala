import { safeDecode } from "@/lib/util";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCard } from "@/components/BookCard";
import { BuyBox } from "@/components/BuyBox";
import { Gallery } from "@/components/Gallery";
import { imgSrc } from "@/lib/content";
import { getBook, getBookImages, getBooks, getCities } from "@/lib/data";
import { getRate, getSite } from "@/lib/settings";
import { toLyd } from "@/lib/money";
import { siteUrl } from "@/lib/site-url";

type P = { params: Promise<{ slug: string }> };
const load = async ({ params }: P) => getBook(safeDecode((await params).slug));

export async function generateMetadata(p: P): Promise<Metadata> {
  const b = await load(p);
  if (!b) return {};
  const description = `${b.title} — ${b.author}. ${b.synopsis}`.slice(0, 180);
  return { title: b.title, description, openGraph: { title: b.title, description, images: [imgSrc(b.cover_image_id, "/assets/logo.jpg")] } };
}

export default async function BookPage(p: P) {
  const b = await load(p);
  if (!b) notFound();
  const [books, extra, site, rate] = await Promise.all([getBooks(), getBookImages(b.id), getSite(), getRate()]);
  const others = [...books.filter((x) => x.id !== b.id)].sort((x, y) => Number(y.category_id === b.category_id) - Number(x.category_id === b.category_id)).slice(0, 3);
  const cover = imgSrc(b.cover_image_id, "/assets/logo.jpg");
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: b.title, image: [new URL(cover, siteUrl()).href],
    description: b.synopsis, brand: { "@type": "Brand", name: b.publisher || site.siteName },
    offers: { "@type": "Offer", priceCurrency: "LYD", price: toLyd(b.price_usd, rate), availability: `https://schema.org/${b.stock > 0 ? "InStock" : "OutOfStock"}` },
  };
  return (
    <div className="wrap pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="grid gap-8 sm:grid-cols-2">
        <Gallery title={b.title} images={[cover, ...extra.map((i) => imgSrc(i.image_id, ""))]} inStock={b.stock > 0}
          others={books.filter((x) => x.id !== b.id).slice(0, 4).map((x) => ({ slug: x.slug, title: x.title, src: imgSrc(x.cover_image_id, "/assets/logo.jpg") }))} />
        <div>
          <p className="font-semibold text-rust">{b.category}</p>
          <h1 className="text-4xl font-bold text-brown lg:text-[58px]">{b.title}</h1>
          <p className="text-lg">{b.author}</p>
          <BuyBox book={{ id: b.id, title: b.title, price_usd: b.price_usd, max: Math.max(0, Math.min(9, b.stock)) }} whatsapp={site.whatsapp} cities={await getCities()} />
          <p className="mt-6 whitespace-pre-line leading-8">{b.synopsis}</p>
          <section aria-label="بطاقة استعارة" className="card mt-6 p-5">
            <h2 className="text-xl font-bold text-brown">بطاقة استعارة</h2>
            <dl className="ruled mt-2">
              {[["المؤلف", b.author], ["الناشر", b.publisher], ["التصنيف", b.category], ["الحالة", b.stock > 0 ? "متوفر" : "نفد"]].map(([k, v]) => (
                <div key={k} className="flex gap-3"><dt className="w-20 flex-none font-semibold">{k}</dt><dd className="truncate">{v || "—"}</dd></div>
              ))}
            </dl>
          </section>
        </div>
      </div>
      {others.length > 0 && (
        <section className="pt-14">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-3xl font-bold text-brown">كتب ثانية تعجبك</h2>
            <Link href="/books" className="grid min-h-11 place-items-center font-semibold text-rust underline">الكل</Link>
          </div>
          <div className="row-scroll">{others.map((x) => <BookCard key={x.id} book={x} />)}</div>
        </section>
      )}
    </div>
  );
}
