"use client";
import { useState } from "react";
import { imgSrc } from "@/lib/content";
import { lyd, num, round2, toLyd, usd } from "@/lib/money";
import { api, Drop, Head, Loading, Sheet, Switch, uploadImage, useAction, useAdmin, useData } from "./ui";

interface Book {
  id: number; title: string; author: string; publisher: string; category_id: number | null; category: string; synopsis: string; price_usd: number; cost_usd: number;
  stock: number; low_stock_at: number; cover_image_id: number | null; images: string | null; visible: number; reservations: number;
}

export function Books() {
  const { data, error, reload } = useData<{ books: Book[]; categories: { id: number; name: string }[] }>("books");
  const { badges } = useAdmin();
  const rate = badges?.rate ?? 0;
  const act = useAction();
  const [edit, setEdit] = useState<Book | "new" | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [bulk, setBulk] = useState(false);
  const money = (u: number) => <span><bdi>{usd(u)}</bdi><span className="block text-sm">≈ {lyd(toLyd(u, rate))}</span></span>;

  return (
    <>
      <Head title="الكتب والمخزون">
        <button className="btn btn-brown flex-1" onClick={() => setEdit("new")}>إضافة كتاب</button>
        <button className="btn btn-line flex-1" disabled={!picked.length} onClick={() => setBulk(true)}>تعديل الأسعار ({picked.length})</button>
      </Head>
      {!data ? <Loading error={error} /> : (
        <div className="sm:card sm:overflow-x-auto sm:p-2">
          <table className="rtable">
            <thead><tr><th>تحديد</th><th>الغلاف</th><th>العنوان</th><th>المؤلف</th><th>السعر</th><th>التكلفة</th><th>الهامش</th><th>المخزون</th><th>ظاهر</th><th /></tr></thead>
            <tbody>{data.books.map((b) => {
              const margin = round2(b.price_usd - b.cost_usd);
              return (
                <tr key={b.id}>
                  <td data-label="تحديد"><label className="grid h-11 w-11 place-items-center"><input type="checkbox" className="h-5 w-5" aria-label={`حدد ${b.title}`} checked={picked.includes(b.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, b.id] : p.filter((x) => x !== b.id)))} /></label></td>
                  <td data-label="الغلاف"><img src={imgSrc(b.cover_image_id, "/assets/logo.jpg")} alt="" className="h-16 w-12 rounded object-cover" /></td>
                  <td data-label="العنوان" className="font-semibold">{b.title}</td>
                  <td data-label="المؤلف">{b.author}</td>
                  <td data-label="السعر">{money(b.price_usd)}</td>
                  <td data-label="التكلفة">{money(b.cost_usd)}</td>
                  <td data-label="الهامش"><span><bdi>{usd(margin)}</bdi><span className="block text-sm">{lyd(toLyd(margin, rate))} · {num(b.price_usd ? (margin / b.price_usd) * 100 : 0)}%</span></span></td>
                  <td data-label="المخزون">{b.stock > 0 ? <strong className={b.stock <= b.low_stock_at ? "text-rust" : ""}>{b.stock}</strong> : <strong className="text-stamp">نفد · {b.reservations} حجوزات</strong>}</td>
                  <td data-label="ظاهر"><Switch on={!!b.visible} label={`إظهار ${b.title}`} onChange={async (v) => { await act(() => api(`books/${b.id}/visible`, "POST", { visible: v }), v ? "صار ظاهر" : "تم الإخفاء"); reload(); }} /></td>
                  <td><button className="btn btn-line btn-full !px-3" onClick={() => setEdit(b)}>تعديل</button></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
      {edit && data && <BookForm book={edit === "new" ? null : edit} categories={data.categories} rate={rate} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {bulk && <Bulk ids={picked} onClose={() => setBulk(false)} onDone={() => { setBulk(false); setPicked([]); reload(); }} />}
    </>
  );
}

function BookForm({ book, categories, rate, onClose, onSaved }: { book: Book | null; categories: { id: number; name: string }[]; rate: number; onClose: () => void; onSaved: () => void }) {
  const act = useAction();
  const { toast } = useAdmin();
  const [cover, setCover] = useState<number | null>(book?.cover_image_id ?? null);
  const [images, setImages] = useState<number[]>(book?.images ? book.images.split(",").map(Number) : []);
  const [price, setPrice] = useState(String(book?.price_usd ?? 5));
  const [cost, setCost] = useState(String(book?.cost_usd ?? 0));
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body = {
      title: f.title, author: f.author, publisher: f.publisher, synopsis: f.synopsis, category_id: f.category_id ? Number(f.category_id) : null,
      price_usd: Number(price), cost_usd: Number(cost), stock: Number(f.stock), low_stock_at: Number(f.low_stock_at), cover_image_id: cover, images, visible: book?.visible ?? 1, stock_was: book?.stock,
    };
    setBusy(true);
    const r = await act(() => api<{ alert: string | null }>(book ? `books/${book.id}` : "books", book ? "PUT" : "POST", body), "تم الحفظ");
    setBusy(false);
    if (!r) return;
    if (r.alert) toast(r.alert);
    onSaved();
  }
  const upload = (then: (id: number) => void) => async (file: File) => { const id = await act(() => uploadImage(file), "تم رفع الصورة"); if (id) then(id); };
  const input = (name: keyof Book, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="label">{label}<input name={name} className="field" defaultValue={book ? String(book[name] ?? "") : (props.placeholder ?? "")} {...props} placeholder={undefined} /></label>
  );
  const lydHint = (v: string) => <span className="text-sm font-normal">≈ {lyd(toLyd(Number(v) || 0, rate))}</span>;
  return (
    <Sheet title={book ? "تعديل كتاب" : "إضافة كتاب"} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">{input("title", "العنوان", { required: true })}</div>
        {input("author", "المؤلف")}
        {input("publisher", "الناشر")}
        <label className="label">القسم<select name="category_id" className="field" defaultValue={book?.category_id ?? categories[0]?.id}><option value="">بدون</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="label">السعر بالدولار<input type="number" step="0.01" min="0.01" required className="field" value={price} onChange={(e) => setPrice(e.target.value)} />{lydHint(price)}</label>
        <label className="label">سعر التكلفة بالدولار<input type="number" step="0.01" min="0" required className="field" value={cost} onChange={(e) => setCost(e.target.value)} />{lydHint(cost)}</label>
        {input("stock", "المخزون", { type: "number", min: 0, required: true, placeholder: "0" })}
        {input("low_stock_at", "حد التنبيه", { type: "number", min: 0, required: true, placeholder: "5" })}
        <label className="label sm:col-span-2">النبذة<textarea name="synopsis" rows={4} className="field" defaultValue={book?.synopsis ?? "[نبذة — تُكتب من لوحة التحكم]"} /></label>
        <div className="sm:col-span-2"><Drop label="غلاف الكتاب" src={cover ? `/api/img/${cover}` : undefined} onFile={upload(setCover)} /></div>
        <div className="sm:col-span-2">
          <div className="mb-2 flex flex-wrap gap-2">{images.map((id) => (
            <button type="button" key={id} aria-label="احذف الصورة" className="relative" onClick={() => setImages((x) => x.filter((i) => i !== id))}>
              <img src={`/api/img/${id}`} alt="" className="h-20 w-14 rounded object-cover" /><span className="absolute inset-x-0 bottom-0 bg-stamp text-xs text-card">حذف</span>
            </button>
          ))}</div>
          {images.length < 8 && <Drop label="صورة إضافية" onFile={upload((id) => setImages((x) => [...x, id]))} />}
        </div>
        <button className="btn btn-brown sm:col-span-2" disabled={busy}>حفظ</button>
        {book && !!book.visible && <button type="button" className="btn btn-stamp sm:col-span-2" onClick={async () => { await act(() => api(`books/${book.id}/visible`, "POST", { visible: false }), "تم إخفاء الكتاب"); onSaved(); }}>حذف (إخفاء من الموقع)</button>}
      </form>
    </Sheet>
  );
}

function Bulk({ ids, onClose, onDone }: { ids: number[]; onClose: () => void; onDone: () => void }) {
  const act = useAction();
  const [mode, setMode] = useState("set");
  const [value, setValue] = useState("");
  return (
    <Sheet title={`تعديل أسعار ${ids.length} كتب`} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={async (e) => { e.preventDefault(); if (await act(() => api("books/bulk-price", "POST", { ids, mode, value: Number(value) }), "تم تعديل الأسعار")) onDone(); }}>
        <label className="label">الطريقة<select className="field" value={mode} onChange={(e) => setMode(e.target.value)}><option value="set">سعر جديد ($)</option><option value="add">زيادة أو نقصان ($)</option><option value="pct">نسبة مئوية (%)</option></select></label>
        <label className="label">القيمة<input type="number" step="0.01" required className="field" value={value} onChange={(e) => setValue(e.target.value)} /></label>
        <button className="btn btn-brown">تطبيق</button>
      </form>
    </Sheet>
  );
}
