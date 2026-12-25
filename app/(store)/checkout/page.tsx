import type { Metadata } from "next";
import { Checkout } from "@/components/Checkout";
import { all } from "@/lib/db";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = { title: "السلة والطلب" };

export default async function CheckoutPage() {
  const zones = await all<{ city: string; price: number | null }>("SELECT city,price FROM asala_shipping_zones WHERE active=1 ORDER BY id");
  return (
    <div className="wrap pt-6">
      <h1 className="text-4xl font-bold text-brown">سلتك</h1>
      <Checkout zones={zones} whatsapp={(await getSite()).whatsapp} />
    </div>
  );
}
