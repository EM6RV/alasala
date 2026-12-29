import { unstable_cache } from "next/cache";
import { all, one } from "./db";

export interface Category { id: number; name: string; slug: string; color: string; fg: string; height: number; width: number; sort: number; visible: number }
export interface Book {
  id: number; slug: string; title: string; author: string; publisher: string; category_id: number; category: string | null;
  synopsis: string; price_usd: number; stock: number; cover_image_id: number | null; created_at: string; sold: number;
}
export interface Contest { id: number; title: string; description: string; prize: string; starts_at: string; ends_at: string; countries: string }

// التكلفة لا تُقرأ هنا أبدًا حتى لا تصل لواجهة الزبون
const BOOK_SQL = `SELECT b.id,b.slug,b.title,b.author,b.publisher,b.category_id,c.name category,b.synopsis,b.price_usd,b.stock,b.cover_image_id,b.created_at,
  COALESCE((SELECT SUM(i.qty) FROM asala_order_items i JOIN asala_orders o ON o.id=i.order_id WHERE i.book_id=b.id AND o.status!='cancelled'),0) sold
  FROM asala_books b LEFT JOIN asala_categories c ON c.id=b.category_id WHERE b.visible=1`;
const opts = { tags: ["catalog"], revalidate: 60 };

export const getBooks = unstable_cache(() => all<Book>(`${BOOK_SQL} ORDER BY b.created_at DESC, b.id`), ["asala-books"], opts);
export const getCategories = unstable_cache(() => all<Category>("SELECT * FROM asala_categories WHERE visible=1 ORDER BY sort,id"), ["asala-cats"], opts);
export const getContest = unstable_cache(
  async () => (await one<Contest>("SELECT * FROM asala_contests WHERE active=1 ORDER BY id DESC LIMIT 1")) ?? null, ["asala-contest"], opts);
export const getBookImages = unstable_cache(
  (bookId: number) => all<{ image_id: number }>("SELECT image_id FROM asala_book_images WHERE book_id=? ORDER BY sort,id", [bookId]), ["asala-book-images"], opts);

export const getCities = async () => (await all<{ city: string }>("SELECT city FROM asala_shipping_zones WHERE active=1 ORDER BY id")).map((r) => r.city);

export async function getBook(slug: string) {
  return (await getBooks()).find((b) => b.slug === slug);
}
// قسما «جديد الكتب» و«الأكثر طلبًا» يتعبّوا تلقائيًا
export function booksIn(slug: string, categoryId: number, books: Book[]) {
  if (slug === "new") return books.slice(0, 12);
  if (slug === "popular") return books.filter((b) => b.sold > 0).sort((a, b) => b.sold - a.sold).slice(0, 12);
  return books.filter((b) => b.category_id === categoryId);
}
