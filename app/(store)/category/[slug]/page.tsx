import { safeDecode } from "@/lib/util";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Grid } from "@/components/BookCard";
import { Shelf } from "@/components/Shelf";
import { booksIn, getBooks, getCategories } from "@/lib/data";

type P = { params: Promise<{ slug: string }> };
const find = async ({ params }: P) => {
  const slug = safeDecode((await params).slug);
  return (await getCategories()).find((c) => c.slug === slug);
};
export async function generateMetadata(p: P): Promise<Metadata> {
  return { title: (await find(p))?.name };
}
export default async function CategoryPage(p: P) {
  const c = await find(p);
  if (!c) notFound();
  return (
    <div className="wrap pt-8">
      <h1 className="mb-5 text-4xl font-bold text-brown">{c.name}</h1>
      <Grid books={booksIn(c.slug, c.id, await getBooks())} />
      <div className="mt-14"><Shelf categories={await getCategories()} /></div>
    </div>
  );
}
