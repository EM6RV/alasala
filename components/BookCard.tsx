import Link from "next/link";
import type { Book } from "@/lib/data";
import { imgSrc } from "@/lib/content";
import { AddButton, Price } from "./store";

export function BookCard({ book }: { book: Book }) {
  return (
    <article className="card lift flex flex-col p-2 sm:p-3">
      <Link href={`/book/${book.slug}`} className="plate relative grid place-items-center p-3 sm:p-4">
        <img src={imgSrc(book.cover_image_id, "/assets/logo.jpg")} alt={`غلاف ${book.title}`} width={200} height={280} loading="lazy" className="shadow-book aspect-[5/7] w-[68%] rounded object-cover" />
        <span className={`stamp absolute top-3 left-2 !rotate-6 ${book.stock > 0 ? "" : "stamp-out"}`}>{book.stock > 0 ? "متوفر" : "نفد"}</span>
      </Link>
      <div className="ruled mt-2 flex-1">
        <h3 className="line-clamp-2 !h-[73px] text-lg font-bold !leading-9 sm:line-clamp-1 sm:!h-[37px]"><Link href={`/book/${book.slug}`}>{book.title}</Link></h3>
        <p className="truncate text-sm !leading-9">{book.author}</p>
        <p className="truncate text-sm !leading-9 text-rust">{book.category}</p>
      </div>
      <div className="mt-2 flex flex-col items-stretch gap-1 text-center sm:mt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <span className="font-head text-2xl font-bold text-brown"><Price value={book.price_usd} /></span>
        <AddButton id={book.id} available={book.stock > 0} slug={book.slug} />
      </div>
    </article>
  );
}
export const Grid = ({ books }: { books: Book[] }) =>
  books.length ? (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">{books.map((b) => <BookCard key={b.id} book={b} />)}</div>
  ) : (
    <p className="card p-8 text-center">ما فيش كتب هنا لتوا، ارجعلنا قريب.</p>
  );
