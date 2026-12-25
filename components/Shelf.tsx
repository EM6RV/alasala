import Link from "next/link";
import type { Category } from "@/lib/data";

export const Shelf = ({ categories }: { categories: Category[] }) => (
  <div>
    <nav aria-label="الأقسام" className="shelf-scroll px-3">
      {categories.map((c) => (
        <Link key={c.id} href={`/category/${c.slug}`} className="spine h-[calc(var(--h)*0.8)] w-[max(44px,calc(var(--w)*0.7))] sm:w-[var(--w)] lg:h-[var(--h)]"
          style={{ background: c.color, color: c.fg, "--h": `${c.height}px`, "--w": `${c.width}px` } as React.CSSProperties}>
          {c.name}
        </Link>
      ))}
    </nav>
    <div className="plank" />
  </div>
);
