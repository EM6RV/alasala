import type { Metadata } from "next";
import { ReserveForm } from "@/components/ReserveForm";
import { getCities } from "@/lib/data";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = { title: "احجز كتاب" };

export default async function RequestPage() {
  const [cities, site] = await Promise.all([getCities(), getSite()]);
  return (
    <div className="wrap !max-w-lg pt-6">
      <h1 className="text-4xl font-bold text-brown">احجز كتاب</h1>
      <ReserveForm cities={cities} whatsapp={site.whatsapp} />
    </div>
  );
}
