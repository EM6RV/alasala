import Link from "next/link";
import { BottomNav, CartLink, CurrencyToggle, StoreProvider, VisitTracker } from "@/components/store";
import { imgSrc } from "@/lib/content";
import { getRate, getSite } from "@/lib/settings";
import { waLink } from "@/lib/util";

const LINKS = [["/", "الرئيسية"], ["/#shelf", "الأقسام"], ["/books", "الروايات"], ["/request", "احجز كتاب"], ["/contest", "مسابقة القرّاء"], ["/#about", "من نحن"]];

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [site, rate] = await Promise.all([getSite(), getRate()]);
  const logo = imgSrc(site.logoImage, "/assets/logo.jpg");
  return (
    <StoreProvider rate={rate}>
      <VisitTracker />
      {site.announcement && <p className="bg-brown-dark px-4 py-2 text-center text-sm text-card">{site.announcement}</p>}
      <header className="border-b border-line bg-cream">
        <div className="wrap flex flex-wrap items-center gap-x-3 py-2">
          <Link href="/" className="flex min-h-11 items-center gap-2">
            <img src={logo} alt="" width={46} height={46} className="h-11 w-11 rounded-full object-cover" />
            <span className="font-head text-lg font-bold text-brown sm:text-2xl">{site.siteName}</span>
          </Link>
          <div className="mr-auto flex items-center gap-2 lg:order-3 lg:mr-0"><CurrencyToggle /><CartLink /></div>
          <nav aria-label="الرئيسية" className="hidden w-full justify-center gap-1 sm:flex lg:mr-auto lg:w-auto">
            {LINKS.map(([href, label]) => <Link key={href} href={href} className="grid min-h-11 place-items-center px-3 font-medium hover:text-rust">{label}</Link>)}
          </nav>
        </div>
      </header>
      <main className="min-h-[60vh]">{children}</main>
      <footer className="bg-brown-dark pt-8 sm:mt-16 sm:pt-10 pb-24 text-card sm:pb-10">
        <div className="wrap grid gap-4 text-center sm:grid-cols-3 sm:gap-6 sm:text-right">
          <div>
            <img src={logo} alt={site.siteName} width={72} height={72} loading="lazy" className="mx-auto h-18 w-18 rounded-full object-cover sm:mx-0" />
            <p className="mt-3 leading-7">{site.footerText}</p>
          </div>
          <nav aria-label="روابط" className="grid grid-cols-3 sm:flex sm:flex-col">
            {[...LINKS, ["/track", "تتبع طلبك"]].map(([href, label]) => <Link key={href} href={href} className="flex min-h-11 items-center justify-center sm:justify-start">{label}</Link>)}
          </nav>
          <div className="flex flex-col items-center sm:items-start">
            <a className="flex min-h-11 items-center" href={waLink(site.whatsapp)} target="_blank" rel="noopener">واتساب: <bdi dir="ltr" className="mr-1">{site.phoneDisplay}</bdi></a>
            {site.tiktok && <a className="flex min-h-11 items-center" href={`https://www.tiktok.com/@${site.tiktok}`} target="_blank" rel="noopener">تيك توك: <bdi dir="ltr" className="mr-1">@{site.tiktok}</bdi></a>}
            {site.instagram && <a className="flex min-h-11 items-center" href={`https://instagram.com/${site.instagram}`} target="_blank" rel="noopener">انستغرام: <bdi dir="ltr" className="mr-1">@{site.instagram}</bdi></a>}
            {site.facebook && <a className="flex min-h-11 items-center" href={`https://facebook.com/${site.facebook}`} target="_blank" rel="noopener">فيسبوك</a>}
          </div>
        </div>
      </footer>
      <BottomNav />
    </StoreProvider>
  );
}
