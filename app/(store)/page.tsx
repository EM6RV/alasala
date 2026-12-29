import Link from "next/link";
import { Grid, BookCard } from "@/components/BookCard";
import { Price } from "@/components/store";
import { RequestBanner } from "@/components/RequestBanner";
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
        {/* زوايا الورق للشاشات العريضة فقط: على الهاتف تزاحم العنوان */}
        <img src={imgSrc(site.cornerTl, "/assets/corner-tl.png")} alt="" className="pointer-events-none absolute top-0 left-0 hidden w-48 sm:block lg:w-72" />
        <img src={imgSrc(site.cornerBr, "/assets/corner-br.png")} alt="" className="pointer-events-none absolute right-0 bottom-0 hidden w-44 sm:block lg:w-64" />
        <div className="wrap relative grid items-center gap-x-8 gap-y-4 pt-6 pb-7 sm:grid-cols-2 sm:py-12 lg:py-20">
          <div className="text-center sm:col-start-1 sm:row-start-1 sm:self-end sm:text-right">
            <h1 className="text-[46px] font-bold !leading-[1.4] sm:text-7xl sm:!leading-[1.3] lg:text-[118px]">{site.heroTitle}</h1>
            <p className="mx-auto max-w-xs text-base leading-7 sm:mx-0 sm:mt-3 sm:max-w-none sm:text-lg sm:leading-8 lg:text-2xl">{site.heroText}</p>
          </div>
          <div className="relative sm:col-start-2 sm:row-span-2 sm:row-start-1">
            <div className="fan">
              {hero.map((h, i) => (
                <Link key={i} href={h.href} className="shadow-book"><img src={h.src} alt={h.alt ? `غلاف ${h.alt}` : ""} width={230} height={322} /></Link>
              ))}
            </div>
            {books[0] && (
              <div className="relative z-10 mx-auto mt-4 flex w-fit items-baseline gap-2 rounded-full bg-gold px-5 py-1 text-ink shadow-book sm:absolute sm:bottom-0 sm:left-0 sm:mt-0 sm:grid sm:h-28 sm:w-28 sm:-rotate-12 sm:place-content-center sm:gap-0 sm:p-0 sm:text-center lg:h-36 lg:w-36">
                <span className="text-sm font-semibold">السعر</span>
                <strong className="font-head text-xl sm:text-2xl lg:text-3xl"><Price value={books[0].price_usd} /></strong>
                <span className="text-sm font-semibold">للكتاب</span>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:col-start-1 sm:row-start-2 sm:flex sm:flex-wrap sm:self-start">
            <Link href="/books" className="btn btn-gold !px-2">{site.heroCta}</Link>
            <Link href="/contest" className="btn border-card !px-2">{site.heroCta2}</Link>
          </div>
        </div>
      </section>

      <section id="shelf" className="wrap reveal pt-8 sm:pt-12">
        <h2 className="mb-2 text-2xl font-bold text-brown sm:text-3xl">{site.shelfTitle}</h2>
        <Shelf categories={categories} />
      </section>

      <section className="wrap reveal pt-10 sm:pt-14">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-brown sm:text-3xl">{site.booksTitle}</h2>
          <Link href="/books" className="grid min-h-11 place-items-center font-semibold text-rust underline">كل الروايات</Link>
        </div>
        {available.length ? <div className="row-scroll">{available.map((b) => <BookCard key={b.id} book={b} />)}</div> : <Grid books={[]} />}
      </section>

      <section className="wrap pt-2"><RequestBanner /></section>

      {contest && <section className="wrap reveal pt-10 sm:pt-14"><Ticket contest={contest} kicker={site.contestKicker} image={booksImg} /></section>}

      <section id="about" className="reveal mt-10 bg-paper py-8 sm:mt-16 sm:py-12">
        <div className="wrap grid items-center gap-4 text-center sm:grid-cols-2 sm:gap-8 sm:text-right">
          <img src={booksImg} alt="كومة كتب" width={420} height={382} loading="lazy" className="mx-auto w-40 sm:w-full sm:max-w-sm" />
          <div>
            <h2 className="text-2xl font-bold text-brown sm:text-3xl">{site.aboutTitle}</h2>
            <p className="mt-3 whitespace-pre-line leading-8">{site.aboutText}</p>
            <p className="mt-4 font-head text-2xl text-rust">«{site.slogan}»</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3 sm:justify-start">
              {site.tiktok && <a className="btn btn-line" href={`https://www.tiktok.com/@${site.tiktok}`} target="_blank" rel="noopener">تيك توك <bdi dir="ltr">@{site.tiktok}</bdi></a>}
              <a className="btn btn-brown" href={waLink(site.whatsapp)} target="_blank" rel="noopener">واتساب <bdi dir="ltr">{site.phoneDisplay}</bdi></a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
