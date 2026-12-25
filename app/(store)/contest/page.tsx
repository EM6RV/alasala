import type { Metadata } from "next";
import { Ticket } from "@/components/Ticket";
import { imgSrc } from "@/lib/content";
import { getContest } from "@/lib/data";
import { getSite } from "@/lib/settings";
import { waLink } from "@/lib/util";

export const metadata: Metadata = { title: "مسابقة القرّاء" };

export default async function ContestPage() {
  const [c, site] = await Promise.all([getContest(), getSite()]);
  return (
    <div className="wrap pt-8">
      <h1 className="mb-5 text-4xl font-bold text-brown">{site.contestKicker}</h1>
      {c ? (
        <>
          <Ticket contest={c} kicker={site.contestKicker} image={imgSrc(site.booksImage, "/assets/books.png")} full />
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {site.instagram && <a className="btn btn-brown" href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noopener">شارك من انستغرام</a>}
            <a className="btn btn-line" href={waLink(site.whatsapp, `مرحبا، عندي سؤال على ${c.title}`)} target="_blank" rel="noopener">اسألنا على واتساب</a>
          </div>
        </>
      ) : <p className="card p-8 text-center">ما فيش مسابقة جارية توا، استنانا قريب.</p>}
    </div>
  );
}
