"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BODY_FONTS, HEADING_FONTS, imgSrc, type Site } from "@/lib/content";
import { fmtDate, fmtDateTime } from "@/lib/util";
import { api, Drop, Head, Loading, Sheet, Switch, uploadImage, useAction, useAdmin, useData, type Notif } from "./ui";

const KINDS: Record<string, string> = { order: "طلبات", reservation: "حجوزات", stock: "مخزون", contest: "مسابقة", delivered: "تسليم", login: "دخول فاشل", rate: "سعر الدولار" };
export function Notifications() {
  const [kind, setKind] = useState("");
  const { data, error, reload } = useData<{ notifications: Notif[] }>(`notifications?kind=${kind}`);
  const act = useAction();
  const router = useRouter();
  const read = async (id?: number) => { await act(() => api("notifications/read", "POST", { id })); reload(); };
  return (
    <>
      <Head title="كل الإشعارات"><button className="btn btn-line" onClick={() => read()}>قراءة الكل</button></Head>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">{[["", "الكل"], ...Object.entries(KINDS)].map(([v, l]) => <button key={v} className="tab" aria-pressed={kind === v} onClick={() => setKind(v)}>{l}</button>)}</div>
      {!data ? <Loading error={error} /> : (
        <ul className="card divide-y divide-line px-3">
          {data.notifications.map((n) => (
            <li key={n.id}><button className={`block min-h-11 w-full py-2 text-start ${n.read ? "" : "font-bold"}`} onClick={async () => { await read(n.id); router.push(n.link); }}>{n.text}<span className="block text-xs font-normal">{KINDS[n.kind]} · {fmtDateTime(n.created_at)}</span></button></li>
          ))}
          {!data.notifications.length && <li className="py-4 text-center">ما فيش إشعارات.</li>}
        </ul>
      )}
    </>
  );
}

interface Contest { id: number; title: string; description: string; prize: string; starts_at: string; ends_at: string; countries: string; active: number; entries: number }
export function Contests() {
  const { data, error, reload } = useData<{ contests: Contest[] }>("contests");
  const [edit, setEdit] = useState<Contest | "new" | null>(null);
  const [open, setOpen] = useState<Contest | null>(null);
  const act = useAction();
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const id = edit !== "new" ? edit?.id : null;
    if (await act(() => api(id ? `contests/${id}` : "contests", id ? "PUT" : "POST", { ...f, active: f.active ? 1 : 0 }), "تم الحفظ")) { setEdit(null); reload(); }
  }
  const c = edit === "new" ? null : edit;
  return (
    <>
      <Head title="المسابقات"><button className="btn btn-brown w-full" onClick={() => setEdit("new")}>مسابقة جديدة</button></Head>
      {!data ? <Loading error={error} /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          {data.contests.map((x) => (
            <article key={x.id} className="card p-4">
              <h2 className="text-xl font-bold">{x.title}</h2>
              <p className="text-sm">{x.active ? <span className="badge badge-new">جارية</span> : <span className="badge badge-preparing">متوقفة</span>} {x.entries} مشارك · تنتهي {fmtDate(x.ends_at)}</p>
              <div className="mt-3 flex gap-2"><button className="btn btn-brown flex-1" onClick={() => setOpen(x)}>المشاركين والسحب</button><button className="btn btn-line" onClick={() => setEdit(x)}>تعديل</button></div>
            </article>
          ))}
        </div>
      )}
      {edit && (
        <Sheet title={c ? "تعديل المسابقة" : "مسابقة جديدة"} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <label className="label sm:col-span-2">العنوان<input name="title" required className="field" defaultValue={c?.title} /></label>
            <label className="label sm:col-span-2">الوصف<textarea name="description" rows={4} className="field" defaultValue={c?.description} /></label>
            <label className="label">الجائزة<input name="prize" className="field" defaultValue={c?.prize} /></label>
            <label className="label">الدول<input name="countries" className="field" defaultValue={c?.countries ?? "ليبيا، تونس"} /></label>
            <label className="label">البداية<input type="date" name="starts_at" className="field" defaultValue={c?.starts_at} /></label>
            <label className="label">النهاية<input type="date" name="ends_at" className="field" defaultValue={c?.ends_at} /></label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" className="h-5 w-5" defaultChecked={c ? !!c.active : true} />جارية وظاهرة في الموقع</label>
            <button className="btn btn-brown">حفظ</button>
          </form>
        </Sheet>
      )}
      {open && <Entries contest={open} onClose={() => { setOpen(null); reload(); }} />}
    </>
  );
}
function Entries({ contest, onClose }: { contest: Contest; onClose: () => void }) {
  const { data, error, reload } = useData<{ entries: { id: number; handle: string; country: string }[]; winners: { handle: string; country: string; drawn_at: string }[] }>(`contests/${contest.id}`);
  const act = useAction();
  const { toast } = useAdmin();
  const [text, setText] = useState("");
  const add = async (value: string) => {
    const r = await act(() => api<{ added: number }>(`contests/${contest.id}/entries`, "POST", { text: value }));
    if (r) { toast(`انضاف ${r.added} مشارك`); setText(""); reload(); }
  };
  const by = (c: string) => data?.entries.filter((e) => e.country === c).length ?? 0;
  return (
    <Sheet title={contest.title} side onClose={onClose}>
      {!data ? <Loading error={error} /> : (
        <div className="flex flex-col gap-3">
          <p className="card p-3 font-semibold">المجموع {data.entries.length} · ليبيا {by("ليبيا")} · تونس {by("تونس")}</p>
          <button className="btn btn-gold" disabled={!data.entries.length} onClick={async () => { const r = await act(() => api<{ winner: { handle: string } }>(`contests/${contest.id}/draw`, "POST")); if (r) { toast(`الفائز: ${r.winner.handle}`); reload(); } }}>اسحب فائزًا عشوائيًا</button>
          {data.winners.length > 0 && <div className="card p-3"><h3 className="font-bold">سجل الفائزين</h3>{data.winners.map((w) => <p key={w.drawn_at}><bdi>@{w.handle}</bdi> — {w.country} · {fmtDateTime(w.drawn_at)}</p>)}</div>}
          <label className="label">إضافة مشاركين (سطر لكل واحد: الحساب,الدولة)<textarea rows={4} className="field" dir="auto" value={text} onChange={(e) => setText(e.target.value)} placeholder="reader_1,ليبيا" /></label>
          <div className="flex gap-2">
            <button className="btn btn-brown flex-1" disabled={!text.trim()} onClick={() => add(text)}>إضافة</button>
            <label className="btn btn-line cursor-pointer">استيراد CSV<input type="file" accept=".csv,text/csv" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) add(await f.text()); e.target.value = ""; }} /></label>
          </div>
          <ul className="max-h-72 overflow-y-auto">{data.entries.map((e) => <li key={e.id} className="flex items-center justify-between border-b border-line"><span><bdi>@{e.handle}</bdi> — {e.country}</span><button className="min-h-11 px-3 text-stamp underline" onClick={async () => { await act(() => api(`entries/${e.id}`, "DELETE")); reload(); }}>حذف</button></li>)}</ul>
        </div>
      )}
    </Sheet>
  );
}

const TEXTS: [keyof Site, string, boolean?][] = [
  ["announcement", "شريط الإعلان"], ["siteName", "اسم المكتبة"], ["heroTitle", "عنوان الصفحة الرئيسية"], ["heroText", "الجملة التعريفية", true], ["heroCta", "الزر الأول"], ["heroCta2", "الزر الثاني"],
  ["shelfTitle", "عنوان رف الأقسام"], ["booksTitle", "عنوان الروايات"], ["contestKicker", "عنوان قسم المسابقة"], ["aboutTitle", "عنوان من نحن"], ["aboutText", "نص من نحن", true], ["slogan", "الشعار"], ["footerText", "نص الفوتر", true],
  ["whatsapp", "رقم الواتساب (دولي)"], ["phoneDisplay", "الرقم المعروض"], ["tiktok", "حساب تيك توك"], ["instagram", "حساب انستغرام"], ["facebook", "صفحة فيسبوك"], ["seoTitle", "عنوان الموقع في البحث"], ["seoDescription", "وصف الموقع في البحث", true],
];
const IMAGES: [keyof Site, string, string][] = [
  ["logoImage", "اللوقو", "/assets/logo.jpg"], ["booksImage", "كومة الكتب", "/assets/books.png"], ["cornerTl", "الزاوية العليا", "/assets/corner-tl.png"], ["cornerBr", "الزاوية السفلى", "/assets/corner-br.png"],
  ["hero1", "غلاف الوسط (فارغ = أحدث كتاب)", ""], ["hero2", "غلاف اليمين", ""], ["hero3", "غلاف اليسار", ""],
];
function contrast(a: string, b: string) {
  const l = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [l(a), l(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

export function Content() {
  const { data, error } = useData<{ site: Site }>("content");
  const [s, setS] = useState<Site | null>(null);
  const act = useAction();
  useEffect(() => { if (data) setS(data.site); }, [data]);
  if (!s) return <><Head title="محتوى الموقع" /><Loading error={error} /></>;
  const set = (k: keyof Site, v: string) => setS((x) => ({ ...x!, [k]: v }));
  const weak = [[s.brown, s.cream, "الأساسي على الخلفية"], [s.brownDark, s.cream, "الداكن"], ["#2b140a", s.gold, "نص الأزرار الذهبية"], ["#2b140a", s.cream, "النص على الخلفية"]].filter(([a, b]) => contrast(a, b) < 4.5);
  return (
    <>
      <Head title="محتوى الموقع"><button className="btn btn-brown w-full" onClick={() => act(() => api("content", "PUT", s), "تم الحفظ، الموقع تحدّث")}>حفظ التغييرات</button></Head>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <div className="card flex flex-col gap-3 p-4">
          {TEXTS.map(([k, label, area]) => (
            <label key={k} className="label">{label}{area ? <textarea rows={3} className="field" value={s[k]} onChange={(e) => set(k, e.target.value)} /> : <input className="field" value={s[k]} onChange={(e) => set(k, e.target.value)} />}</label>
          ))}
          <h2 className="text-xl font-bold">الألوان والخطوط</h2>
          <div className="grid grid-cols-2 gap-3">
            {([["brown", "اللون الأساسي"], ["brownDark", "الداكن"], ["cream", "الخلفية"], ["gold", "الأزرار"]] as const).map(([k, l]) => <label key={k} className="label">{l}<input type="color" className="field !p-1" value={s[k]} onChange={(e) => set(k, e.target.value)} /></label>)}
            <label className="label">خط العناوين<select className="field" value={s.headingFont} onChange={(e) => set("headingFont", e.target.value)}>{Object.entries(HEADING_FONTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="label">خط النص<select className="field" value={s.bodyFont} onChange={(e) => set("bodyFont", e.target.value)}>{Object.entries(BODY_FONTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>
          {weak.length > 0 && <p role="alert" className="font-semibold text-stamp">تنبيه: التباين ضعيف (أقل من 4.5) في: {weak.map((w) => w[2]).join("، ")}</p>}
          <h2 className="text-xl font-bold">الصور</h2>
          {IMAGES.map(([k, label, fallback]) => (
            <div key={k}>
              <Drop label={label} src={imgSrc(s[k], fallback) || undefined} onFile={async (f) => { const id = await act(() => uploadImage(f), "تم الرفع، اضغط حفظ"); if (id) set(k, String(id)); }} />
              {s[k] && <button className="min-h-11 text-sm text-stamp underline" onClick={() => set(k, "")}>رجّع الأصلية</button>}
            </div>
          ))}
          <p className="text-sm">ترتيب الأقسام وإظهارها من صفحة «الأقسام».</p>
        </div>
        <aside aria-label="معاينة مباشرة" className="overflow-hidden rounded-xl border border-line sm:sticky sm:top-20" style={{ background: s.cream, fontFamily: `var(--f-${s.bodyFont})` }}>
          <p className="p-2 text-center text-xs text-card" style={{ background: s.brownDark }}>{s.announcement}</p>
          <p className="flex items-center gap-2 p-2 font-bold" style={{ color: s.brown, fontFamily: `var(--f-${s.headingFont})` }}><img src={imgSrc(s.logoImage, "/assets/logo.jpg")} alt="" className="h-9 w-9 rounded-full object-cover" />{s.siteName}</p>
          <div className="relative p-5 text-center text-card" style={{ background: s.brown }}>
            <img src={imgSrc(s.cornerTl, "/assets/corner-tl.png")} alt="" className="absolute top-0 left-0 w-16" />
            <p className="text-4xl font-bold" style={{ fontFamily: `var(--f-${s.headingFont})` }}>{s.heroTitle}</p>
            <p className="mt-2">{s.heroText}</p>
            <p className="mt-3 flex justify-center gap-2 text-sm font-semibold"><span className="rounded px-3 py-1 text-ink" style={{ background: s.gold }}>{s.heroCta}</span><span className="rounded border border-card px-3 py-1">{s.heroCta2}</span></p>
          </div>
          <div className="p-4">
            <p className="text-xl font-bold" style={{ color: s.brown, fontFamily: `var(--f-${s.headingFont})` }}>{s.aboutTitle}</p>
            <p className="text-sm">{s.aboutText}</p>
          </div>
          <p className="p-3 text-center text-xs text-card" style={{ background: s.brownDark }}>{s.footerText}</p>
        </aside>
      </div>
    </>
  );
}

interface Cat { id: number; name: string; color: string; fg: string; height: number; width: number; visible: number }
export function Categories() {
  const { data, error, reload } = useData<{ categories: Cat[] }>("categories");
  const [list, setList] = useState<Cat[]>([]);
  const [drag, setDrag] = useState<number | null>(null);
  const [edit, setEdit] = useState<Cat | "new" | null>(null);
  const act = useAction();
  useEffect(() => { if (data) setList(data.categories); }, [data]);
  const move = async (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    setList(next);
    await act(() => api("categories/order", "POST", { ids: next.map((c) => c.id) }), "تم الترتيب");
  };
  const body = (c: Cat) => ({ name: c.name, color: c.color, fg: c.fg, height: c.height, width: c.width, visible: c.visible });
  const c = edit === "new" ? null : edit;
  return (
    <>
      <Head title="الأقسام"><button className="btn btn-brown w-full" onClick={() => setEdit("new")}>قسم جديد</button></Head>
      {!data ? <Loading error={error} /> : (
        <ul className="flex flex-col gap-2">
          {list.map((x, i) => (
            <li key={x.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }} className="card flex cursor-move flex-wrap items-center gap-2 p-2">
              <span className="rounded px-3 py-2 font-head font-bold" style={{ background: x.color, color: x.fg }}>{x.name}</span>
              <span className="mr-auto flex items-center">
                <button className="btn !px-2" aria-label={`ارفع ${x.name}`} disabled={!i} onClick={() => move(i, i - 1)}>↑</button>
                <button className="btn !px-2" aria-label={`نزّل ${x.name}`} disabled={i === list.length - 1} onClick={() => move(i, i + 1)}>↓</button>
                <Switch on={!!x.visible} label={`إظهار ${x.name}`} onChange={async (v) => { await act(() => api(`categories/${x.id}`, "PUT", body({ ...x, visible: v ? 1 : 0 }))); reload(); }} />
                <button className="btn btn-line !px-3" onClick={() => setEdit(x)}>تعديل</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {edit && (
        <Sheet title={c ? "تعديل القسم" : "قسم جديد"} onClose={() => setEdit(null)}>
          <form className="grid grid-cols-2 gap-3" onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            const v = { name: f.name, color: f.color, fg: f.fg, height: Number(f.height), width: Number(f.width), visible: c?.visible ?? 1 };
            if (await act(() => api(c ? `categories/${c.id}` : "categories", c ? "PUT" : "POST", v), "تم الحفظ")) { setEdit(null); reload(); }
          }}>
            <label className="label col-span-2">الاسم<input name="name" required className="field" defaultValue={c?.name} /></label>
            <label className="label">لون الكعب<input type="color" name="color" className="field !p-1" defaultValue={c?.color ?? "#5E2B0C"} /></label>
            <label className="label">لون الخط<input type="color" name="fg" className="field !p-1" defaultValue={c?.fg ?? "#F9F0DE"} /></label>
            <label className="label">الارتفاع<input type="number" name="height" min={140} max={320} required className="field" defaultValue={c?.height ?? 220} /></label>
            <label className="label">العرض<input type="number" name="width" min={44} max={120} required className="field" defaultValue={c?.width ?? 60} /></label>
            <button className="btn btn-brown col-span-2">حفظ</button>
          </form>
        </Sheet>
      )}
    </>
  );
}

interface Zone { id: number; city: string; price: number | null; active: number }
export function Shipping() {
  const { data, error, reload } = useData<{ zones: Zone[] }>("shipping");
  const act = useAction();
  async function save(e: React.FormEvent<HTMLFormElement>, z?: Zone) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const body = { city: f.city, price: f.price === "" ? null : Number(f.price), active: z ? z.active : 1 };
    if (await act(() => api(z ? `shipping/${z.id}` : "shipping", z ? "PUT" : "POST", body), "تم الحفظ")) { if (!z) form.reset(); reload(); }
  }
  const row = (z?: Zone) => (
    <form key={z?.id ?? "new"} onSubmit={(e) => save(e, z)} className="card flex flex-wrap items-end gap-2 p-3">
      <label className="label min-w-32 flex-1">المدينة<input name="city" required className="field" defaultValue={z?.city} /></label>
      <label className="label w-32">السعر (د.ل)<input name="price" type="number" step="0.01" min="0" className="field" defaultValue={z?.price ?? ""} placeholder="يُحدَّد" /></label>
      <button className="btn btn-brown">{z ? "حفظ" : "إضافة مدينة"}</button>
      {z && <Switch on={!!z.active} label={`تفعيل ${z.city}`} onChange={async (v) => { await act(() => api(`shipping/${z.id}`, "PUT", { city: z.city, price: z.price, active: v ? 1 : 0 })); reload(); }} />}
    </form>
  );
  return (
    <>
      <Head title="التوصيل" />
      {!data ? <Loading error={error} /> : <div className="flex flex-col gap-2">{data.zones.map(row)}{row()}</div>}
    </>
  );
}

export function Settings() {
  const act = useAction();
  return (
    <>
      <Head title="الإعدادات" />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <form className="card flex flex-col gap-3 p-4" onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (await act(() => api("password", "POST", Object.fromEntries(new FormData(form))), "تم تغيير كلمة المرور")) form.reset();
        }}>
          <h2 className="text-xl font-bold">تغيير كلمة المرور</h2>
          <label className="label">الحالية<input type="password" name="current" required autoComplete="current-password" className="field" /></label>
          <label className="label">الجديدة<input type="password" name="next" required minLength={8} autoComplete="new-password" className="field" /></label>
          <button className="btn btn-brown">تغيير</button>
        </form>
        <div className="card flex flex-col gap-3 p-4">
          <h2 className="text-xl font-bold">معلومات المتجر والنسخ الاحتياطي</h2>
          <a className="btn btn-line" href="/admin/content">معلومات المتجر (الاسم، الأرقام، الروابط)</a>
          <a className="btn btn-brown" href="/api/admin/backup">تصدير كل البيانات (JSON)</a>
          <p className="text-sm">الملف فيه بيانات العملاء، احفظه في مكان آمن.</p>
          <button className="btn btn-stamp" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); location.href = "/admin/login"; }}>تسجيل الخروج</button>
        </div>
      </div>
    </>
  );
}
