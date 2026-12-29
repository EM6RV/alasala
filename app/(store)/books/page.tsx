import type { Metadata } from "next";
import { Grid } from "@/components/BookCard";
import { RequestBanner } from "@/components/RequestBanner";
import { getBooks } from "@/lib/data";

export const metadata: Metadata = { title: "الروايات" };

export default async function Books() {
  return (
    <div className="wrap pt-8">
      <h1 className="mb-5 text-4xl font-bold text-brown">كل الروايات</h1>
      <Grid books={await getBooks()} />
      <RequestBanner />
    </div>
  );
}
