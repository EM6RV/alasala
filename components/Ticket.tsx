import Link from "next/link";
import type { Contest } from "@/lib/data";
import { fmtDate } from "@/lib/util";

export function Ticket({ contest, kicker, image, full }: { contest: Contest; kicker: string; image: string; full?: boolean }) {
  return (
    <div className="ticket grid gap-4 p-5 text-center sm:gap-6 sm:text-right sm:grid-cols-[1fr_auto] sm:p-10">
      <div>
        <p className="text-sm font-semibold text-gold">{kicker}</p>
        <h2 className="mt-1 text-xl font-bold sm:text-3xl">{contest.title}</h2>
        {contest.description && <p className="mt-3 whitespace-pre-line leading-8">{contest.description}</p>}
        {(contest.ends_at || contest.countries) && (
          <p className="mt-3 text-sm">{contest.countries && `الدول: ${contest.countries}`}{contest.ends_at && ` — آخر موعد: ${fmtDate(contest.ends_at)}`}</p>
        )}
        {!full && <Link href="/contest" className="btn btn-gold mt-5">تفاصيل المسابقة</Link>}
      </div>
      <div className="flex flex-col items-center justify-center gap-2 border-t-2 border-dashed border-gold pt-3 sm:pt-5 sm:border-t-0 sm:border-r-2 sm:pt-0 sm:pr-8">
        <img src={image} alt="" width={180} height={164} loading="lazy" className="w-24 sm:w-44" />
        <p className="text-sm text-gold">الجائزة</p>
        <p className="font-head text-xl font-bold">{contest.prize}</p>
      </div>
    </div>
  );
}
