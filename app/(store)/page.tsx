import Link from "next/link";
import { Grid, BookCard } from "@/components/BookCard";
import { Price } from "@/components/store";
import { Shelf } from "@/components/Shelf";
import { Ticket } from "@/components/Ticket";
import { imgSrc } from "@/lib/content";
import { getBooks, getCategories, getContest } from "@/lib/data";
import { getSite } from "@/lib/settings";
import { waLink } from "@/lib/util";

export default async function Home() {
  const [site, books, categories, contest] = await Promise.all([getSite(), getBooks(), getCategories(), getContest()]);
  const available = [...books].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0)).slice(0, 6);
  // المنتصف أولًا ثم الجانبين
  const hero = [site.hero1, site.hero2, site.hero3].map((custom, i) => {
    const b = books[i];
    return { href: b ? `/book/${b.slug}` : "/books", alt: b?.title ?? "", src: custom ? imgSrc(custom, "") : b?.cover_image_id ? imgSrc(b.cover_image_id, "") : "" };
  }).filter((h) => h.src);
  const booksImg = imgSrc(site.booksImage, "/assets/books.png");

  return (
    <>
      <section className="relative overflow-hidden bg-brown text-card">
        <img src={imgSrc(site.cornerTl, "/assets/corner-tl.png")} alt="" className="pointer-events-none absolute top-0 left-0 w-28 sm:w-48 lg:w-72" />
        <img src={imgSrc(site.cornerBr, "/assets/corner-br.png")} alt="" className="pointer-events-none absolute right-0 bottom-0 w-28 sm:w-44 lg:w-64" />
        <div className="wrap relative grid items-center gap-8 py-12 sm:grid-cols-2 lg:py-20">
          <div className="text-center sm:text-right">
            <h1 className="text-6xl font-bold !leading-[1.3] sm:text-7xl lg:text-[118px]">{site.heroTitle}</h1>
            <p className="mt-3 text-lg leading-8 lg:text-2xl">{site.heroText}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link href="/books" className="btn btn-gold">{site.heroCta}</Link>
              <Link href="/contest" className="btn border-card">{site.heroCta2}</Link>
            </div>
          </div>
          <div className="relative">
            <div className="fan">
              {hero.map((h, i) => (
                <Link key={i} href={h.href} className="shadow-book"><img src={h.src} alt={h.alt ? `غلاف ${h.alt}` : ""} width={230} height={322} /></Link>
              ))}
            </div>
            {books[0] && (
              <div className="absolute bottom-0 left-0 z-10 grid h-28 w-28 -rotate-12 place-content-center rounded-full bg-gold text-center text-ink shadow-book lg:h-36 lg:w-36">
                <span className="text-sm font-semibold">السعر</span>
                <strong className="font-head text-2xl lg:text-3xl"><Price value={books[0].price_usd} /></strong>
                <span className="text-sm font-semibold">للكتاب</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <section id="shelf" className="wrap reveal pt-12">
        <h2 className="mb-2 text-3xl font-bold text-brown">{site.shelfTitle}</h2>
        <Shelf categories={categories} />
      </section>

      <section className="wrap reveal pt-14">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-3xl font-bold text-brown">{site.booksTitle}</h2>
          <Link href="/books" className="grid min-h-11 place-items-center font-semibold text-rust underline">كل الروايات</Link>
        </div>
        {available.length ? <div className="row-scroll">{available.map((b) => <BookCard key={b.id} book={b} />)}</div> : <Grid books={[]} />}
      </section>

      {contest && <section className="wrap reveal pt-14"><Ticket contest={contest} kicker={site.contestKicker} image={booksImg} /></section>}

      <section id="about" className="reveal mt-16 bg-paper py-12">
        <div className="wrap grid items-center gap-8 sm:grid-cols-2">
          <img src={booksImg} alt="كومة كتب" width={420} height={382} loading="lazy" className="mx-auto w-64 sm:w-full sm:max-w-sm" />
          <div>
            <h2 className="text-3xl font-bold text-brown">{site.aboutTitle}</h2>
            <p className="mt-3 whitespace-pre-line leading-8">{site.aboutText}</p>
            <p className="mt-4 font-head text-2xl text-rust">«{site.slogan}»</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {site.tiktok && <a className="btn btn-line" href={`https://www.tiktok.com/@${site.tiktok}`} target="_blank" rel="noopener">تيك توك <bdi dir="ltr">@{site.tiktok}</bdi></a>}
              <a className="btn btn-brown" href={waLink(site.whatsapp)} target="_blank" rel="noopener">واتساب <bdi dir="ltr">{site.phoneDisplay}</bdi></a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
