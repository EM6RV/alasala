import Link from "next/link";

export const RequestBanner = () => (
  <div className="card mt-6 flex flex-col items-center gap-3 p-5 text-center sm:flex-row sm:justify-between sm:text-right">
    <p className="font-semibold">تدوّر على كتاب مش موجود عندنا؟ احجزه ونرد عليك.</p>
    <Link href="/request" className="btn btn-brown w-full sm:w-auto">احجز كتاب</Link>
  </div>
);
