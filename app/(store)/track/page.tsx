import type { Metadata } from "next";
import { Track } from "@/components/Track";

export const metadata: Metadata = { title: "تتبع الطلب" };
export default function TrackPage() {
  return (
    <div className="wrap !max-w-lg pt-6">
      <h1 className="mb-4 text-4xl font-bold text-brown">تتبع طلبك</h1>
      <Track />
    </div>
  );
}
