"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { lyd, toLyd, usd, type Currency } from "@/lib/money";
import { Icon } from "./icons";

interface CartItem { id: number; qty: number }
interface Store {
  currency: Currency; setCurrency: (c: Currency) => void; rate: number;
  cart: CartItem[]; add: (id: number, qty?: number) => void; setQty: (id: number, qty: number) => void; clear: () => void; ready: boolean;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

const readCart = (): CartItem[] => {
  try {
    const v = JSON.parse(localStorage.getItem("asala_cart") ?? "[]");
    return Array.isArray(v) ? v.filter((i) => Number.isInteger(i?.id) && i.qty >= 1) : [];
  } catch { return []; }
};

export function StoreProvider({ rate, children }: { rate: number; children: React.ReactNode }) {
  const [currency, setCur] = useState<Currency>("LYD");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => {
      setCart(readCart());
      setCur(localStorage.getItem("asala_currency") === "USD" ? "USD" : "LYD");
      setReady(true);
    };
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, []);

  const save = useCallback((fn: (c: CartItem[]) => CartItem[]) => {
    const next = fn(readCart());
    localStorage.setItem("asala_cart", JSON.stringify(next));
    setCart(next);
  }, []);

  const value: Store = {
    currency, rate, cart, ready,
    setCurrency: (c) => { localStorage.setItem("asala_currency", c); setCur(c); },
    add: (id, qty = 1) => save((c) => c.some((i) => i.id === id) ? c.map((i) => (i.id === id ? { id, qty: Math.min(9, i.qty + qty) } : i)) : [...c, { id, qty }]),
    setQty: (id, qty) => save((c) => (qty < 1 ? c.filter((i) => i.id !== id) : c.map((i) => (i.id === id ? { id, qty: Math.min(9, qty) } : i)))),
    clear: () => save(() => []),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function Price({ value }: { value: number }) {
  const { currency, rate } = useStore();
  return <bdi>{currency === "USD" ? usd(value) : lyd(toLyd(value, rate))}</bdi>;
}
export function PriceNote({ value }: { value: number }) {
  const { currency, rate } = useStore();
  return currency === "USD" ? (
    <p className="text-sm">≈ <bdi>{lyd(toLyd(value, rate))}</bdi> بسعر اليوم (1$ = {rate.toFixed(2)}) — تدفع عند الاستلام <bdi>{lyd(toLyd(value, rate))}</bdi></p>
  ) : (
    <p className="text-sm"><bdi>{usd(value)}</bdi> بسعر اليوم (1$ = {rate.toFixed(2)})</p>
  );
}

export function CurrencyToggle() {
  const { currency, setCurrency } = useStore();
  return (
    <div role="group" aria-label="عملة العرض" className="flex overflow-hidden rounded-lg border border-line">
      {(["LYD", "USD"] as const).map((c) => (
        <button key={c} aria-pressed={currency === c} onClick={() => setCurrency(c)} className={`min-h-11 min-w-11 px-2 text-sm font-bold ${currency === c ? "bg-brown text-card" : "text-brown"}`}>
          {c === "LYD" ? "د.ل" : "$"}
        </button>
      ))}
    </div>
  );
}

export function CartLink() {
  const { cart } = useStore();
  const n = cart.reduce((s, i) => s + i.qty, 0);
  return (
    <Link href="/checkout" aria-label={`السلة، ${n} كتب`} className="btn btn-brown relative !px-3">
      <Icon name="cart" />
      {n > 0 && <span className="absolute -top-2 -left-2 grid h-6 min-w-6 place-items-center rounded-full bg-gold px-1 text-xs font-bold text-ink">{n}</span>}
    </Link>
  );
}

export function AddButton({ id, available, slug }: { id: number; available: boolean; slug: string }) {
  const { add } = useStore();
  const [done, setDone] = useState(false);
  if (!available) return <Link href={`/book/${slug}#reserve`} className="btn btn-stamp">احجز</Link>;
  return (
    <button className="btn btn-brown" onClick={() => { add(id); setDone(true); setTimeout(() => setDone(false), 1500); }}>
      <span aria-live="polite">{done ? "تمت الإضافة" : "أضف للسلة"}</span>
    </button>
  );
}

export function BottomNav() {
  const path = usePathname();
  const { cart } = useStore();
  const items = [["/", "الرئيسية", "home"], ["/books", "الروايات", "book"], ["/contest", "المسابقة", "trophy"], ["/checkout", "السلة", "cart"]];
  return (
    <nav aria-label="تنقل سريع" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] sm:hidden">
      {items.map(([href, label, icon]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center text-xs font-semibold ${path === href ? "text-rust" : "text-ink"}`}>
          <Icon name={icon} />
          {label}{href === "/checkout" && cart.length > 0 ? ` (${cart.reduce((s, i) => s + i.qty, 0)})` : ""}
        </Link>
      ))}
    </nav>
  );
}

export function VisitTracker() {
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const raw = `${q.get("utm_source") || q.get("ref") || document.referrer}`.toLowerCase();
    const source = /tiktok/.test(raw) ? "tiktok" : /instagram|^ig$/.test(raw) ? "instagram" : /whatsapp|wa\.me|^wa$/.test(raw) ? "whatsapp" : !raw || raw.includes(location.host) ? "direct" : "other";
    if (!localStorage.getItem("asala_source") || source !== "direct") localStorage.setItem("asala_source", source);
    const day = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem("asala_visit") === day) return;
    localStorage.setItem("asala_visit", day);
    fetch("/api/visits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source }), keepalive: true }).catch(() => {});
  }, []);
  return null;
}
