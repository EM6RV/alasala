"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { num, round2 } from "@/lib/money";
import { fmtDateTime } from "@/lib/util";
import { Icon } from "../icons";
import { AdminCtx, api, Sheet, useAdmin, type Badges } from "./ui";

const NAV = [
  ["", "نظرة عامة", "grid"], ["orders", "الطلبات", "cart"], ["books", "الكتب والمخزون", "book"], ["reservations", "الحجوزات", "clock"],
  ["discounts", "أكواد الخصم", "tag"], ["analytics", "الأرباح والتحليلات", "chart"], ["notifications", "الإشعارات", "bell"], ["customers", "العملاء", "users"],
  ["contests", "المسابقات", "trophy"], ["content", "محتوى الموقع", "edit"], ["categories", "الأقسام", "box"], ["shipping", "التوصيل", "truck"], ["settings", "الإعدادات", "gear"],
];

function beep() {
  try {
    const a = new AudioContext(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.18);
    setTimeout(() => a.close(), 400);
  } catch {}
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [badges, setBadges] = useState<Badges | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string; bad?: boolean }[]>([]);
  const [panel, setPanel] = useState<"rate" | "bell" | "more" | null>(null);
  const [sound, setSound] = useState(false);
  const lastId = useRef<number | null>(null);

  const toast = useCallback((text: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, bad }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  const refresh = useCallback(async () => {
    try {
      const b = await api<Badges>("badges");
      const top = b.latest[0]?.id ?? 0;
      if (lastId.current !== null && top > lastId.current && localStorage.getItem("asala_sound") === "1") beep();
      lastId.current = top;
      setBadges(b);
    } catch {}
  }, []);
  useEffect(() => {
    setSound(localStorage.getItem("asala_sound") === "1");
    refresh();
    const t = setInterval(refresh, 30_000);
    return () => clearInterval(t);
  }, [refresh]);
  useEffect(() => setPanel(null), [path]);
  const openRate = useCallback(() => setPanel("rate"), []);

  const active = (s: string) => (s ? path.startsWith(`/admin/${s}`) : path === "/admin");
  const count = (s: string) => (s === "orders" ? badges?.newOrders : s === "reservations" ? badges?.reservations : s === "notifications" ? badges?.unread : 0);
  const logout = async () => { await fetch("/api/auth/logout", { method: "POST" }); location.href = "/admin/login"; };
  const links = (rail: boolean) => NAV.map(([s, label, icon]) => (
    <Link key={s} href={`/admin/${s}`} aria-current={active(s) ? "page" : undefined} title={label}
      className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 ${active(s) ? "bg-brown font-bold" : "hover:bg-brown"}`}>
      <span className="flex-none text-gold"><Icon name={icon} /></span>
      <span className={rail ? "hidden whitespace-nowrap group-focus-within:inline group-hover:inline lg:inline" : ""}>{label}</span>
      {!!count(s) && <span className={`mr-auto grid h-6 min-w-6 place-items-center rounded-full bg-gold px-1 text-xs font-bold text-ink ${rail ? "max-lg:absolute max-lg:top-0 max-lg:left-1" : ""}`}>{count(s)}</span>}
    </Link>
  ));

  return (
    <AdminCtx.Provider value={{ toast, badges, refresh, openRate }}>
      <div className="admin sm:pr-[84px] lg:pr-64">
        <aside className="no-print group fixed inset-y-0 right-0 z-40 hidden w-[84px] flex-col overflow-y-auto overflow-x-hidden bg-brown-dark p-3 text-card focus-within:w-64 hover:w-64 sm:flex lg:w-64">
          <p className="mb-3 px-3 font-head text-xl font-bold whitespace-nowrap text-gold"><span className="lg:hidden group-hover:hidden group-focus-within:hidden">أصالة</span><span className="hidden group-focus-within:inline group-hover:inline lg:inline">مكتبة الأصالة</span></p>
          <nav aria-label="لوحة التحكم" className="flex flex-col gap-1">{links(true)}</nav>
        </aside>

        <header className="no-print sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b border-line bg-[#fbf4e4] px-3 py-2">
          <button className="btn btn-gold !px-3" onClick={openRate}>{badges ? <bdi dir="ltr">1$ = {badges.rate.toFixed(2)} د.ل</bdi> : "سعر الدولار"}</button>
          <div className="mr-auto flex items-center gap-1">
            <Link href="/" target="_blank" className="btn btn-line !px-3 text-sm">الموقع</Link>
            <button className="btn relative !px-2" aria-label={`الإشعارات، ${badges?.unread ?? 0} غير مقروء`} onClick={() => setPanel("bell")}>
              <Icon name="bell" />
              {!!badges?.unread && <span className="absolute top-0 left-0 grid h-5 min-w-5 place-items-center rounded-full bg-stamp px-1 text-xs font-bold text-card">{badges.unread}</span>}
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl p-3 pb-24 sm:p-5">{children}</main>

        <nav aria-label="تبويبات" className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 bg-brown-dark pb-[env(safe-area-inset-bottom)] text-card sm:hidden">
          {[["", "نظرة", "grid"], ["orders", "الطلبات", "cart"], ["books", "الكتب", "book"]].map(([s, l, i]) => (
            <Link key={s} href={`/admin/${s}`} aria-current={active(s) ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center text-xs ${active(s) ? "bg-brown font-bold text-gold" : ""}`}><Icon name={i} />{l}</Link>
          ))}
          <button className="flex min-h-14 flex-col items-center justify-center text-xs" onClick={() => setPanel("more")}><Icon name="more" />المزيد</button>
        </nav>
      </div>

      {panel === "more" && (
        <Sheet title="المزيد" onClose={() => setPanel(null)}>
          <nav className="flex flex-col gap-1 rounded-xl bg-brown-dark p-2 text-card">{links(false)}</nav>
          <button className="btn btn-line mt-3 w-full" onClick={logout}>تسجيل الخروج</button>
        </Sheet>
      )}
      {panel === "rate" && badges && <RatePanel badges={badges} onClose={() => setPanel(null)} />}
      {panel === "bell" && (
        <Sheet title="الإشعارات" side onClose={() => setPanel(null)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button className="btn btn-line" onClick={async () => { await api("notifications/read", "POST", {}); refresh(); }}>قراءة الكل</button>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={sound} onChange={(e) => { setSound(e.target.checked); localStorage.setItem("asala_sound", e.target.checked ? "1" : "0"); if (e.target.checked) beep(); }} />صوت تنبيه</label>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {badges?.latest.map((n) => (
              <li key={n.id}>
                <button className={`block min-h-11 w-full py-2 text-start ${n.read ? "" : "font-bold"}`} onClick={async () => { await api("notifications/read", "POST", { id: n.id }); refresh(); setPanel(null); router.push(n.link); }}>
                  {n.text}<span className="block text-xs font-normal">{fmtDateTime(n.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
          <Link href="/admin/notifications" className="btn btn-brown mt-3 w-full">كل الإشعارات</Link>
        </Sheet>
      )}

      <div aria-live="polite" className="no-print fixed inset-x-3 bottom-20 z-[60] flex flex-col items-center gap-2 sm:bottom-4">
        {toasts.map((t) => <p key={t.id} className={`rounded-lg px-4 py-2 font-semibold shadow-lg ${t.bad ? "bg-stamp text-card" : "bg-brown-dark text-card"}`}>{t.text}</p>)}
      </div>
    </AdminCtx.Provider>
  );
}

export function RatePanel({ badges, onClose }: { badges: Badges; onClose: () => void }) {
  const { toast, refresh } = useAdmin();
  const [v, setV] = useState(String(badges.rate));
  const rate = Number(v);
  return (
    <Sheet title="سعر الدولار" onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        try { await api("rate", "PUT", { rate }); toast("تم حفظ السعر، كل أسعار الموقع تحدّثت"); refresh(); onClose(); }
        catch (err) { toast((err as Error).message, true); }
      }} className="flex flex-col gap-3">
        <label className="label">كم دينار مقابل 1 دولار؟<input type="number" step="0.01" min="0.01" required inputMode="decimal" className="field" value={v} onChange={(e) => setV(e.target.value)} /></label>
        <p className="rounded bg-paper p-2">الكتاب بـ <bdi>$5</bdi> يصير <strong>{rate > 0 ? num(round2(5 * rate)) : "—"} د.ل</strong></p>
        <button className="btn btn-brown">حفظ</button>
      </form>
      {badges.history.length > 0 && (
        <ul className="mt-3 text-sm">{badges.history.map((h) => <li key={h.created_at} className="flex justify-between border-b border-line py-1"><bdi dir="ltr">1$ = {Number(h.rate).toFixed(2)}</bdi><span>{fmtDateTime(h.created_at)}</span></li>)}</ul>
      )}
    </Sheet>
  );
}
