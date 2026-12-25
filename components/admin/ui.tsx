"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Icon } from "../icons";

export async function api<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const r = await fetch(`/api/admin/${url}`, {
    method, cache: "no-store",
    headers: body && !form ? { "Content-Type": "application/json" } : undefined,
    body: body ? (form ? body : JSON.stringify(body)) : undefined,
  }).catch(() => null);
  if (r?.status === 401) location.href = "/admin/login";
  const data = await r?.json().catch(() => null);
  if (!r?.ok) throw new Error(data?.error ?? "تعذر الاتصال");
  return data as T;
}

export interface Badges {
  rate: number; rateAt: string | null; history: { rate: number; created_at: string }[];
  newOrders: number; reservations: number; unread: number; latest: Notif[];
}
export interface Notif { id: number; kind: string; text: string; link: string; read: number; created_at: string }

export const AdminCtx = createContext<{ toast: (t: string, bad?: boolean) => void; badges: Badges | null; refresh: () => void; openRate: () => void } | null>(null);
export const useAdmin = () => useContext(AdminCtx)!;

/** ينفذ إجراء ويعرض النتيجة كإشعار صغير */
export function useAction() {
  const { toast, refresh } = useAdmin();
  return useCallback(async <T,>(fn: () => Promise<T>, ok?: string) => {
    try {
      const out = await fn();
      if (ok) toast(ok);
      refresh();
      return out;
    } catch (e) { toast((e as Error).message, true); }
  }, [toast, refresh]);
}

export function useData<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const n = ++latest.current;
    try { const d = await api<T>(url); if (n === latest.current) { setData(d); setError(""); } } catch (e) { if (n === latest.current) setError((e as Error).message); }
  }, [url]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}
export const Loading = ({ error }: { error?: string }) => <p role="status" className="py-10 text-center">{error || "لحظة..."}</p>;

export function Sheet({ title, onClose, children, side }: { title: string; onClose: () => void; children: React.ReactNode; side?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className={`sheet-back no-print ${side ? "side" : ""}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{title}</h2>
          <button className="btn !px-2" aria-label="إغلاق" onClick={onClose}><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Head = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-3xl font-bold">{title}</h1>
    <div className="flex w-full flex-wrap gap-2 sm:w-auto">{children}</div>
  </div>
);
export const Kpi = ({ label, value, sub, children }: { label: string; value: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) => (
  <div className="card min-w-0 p-3 sm:p-4">
    <p className="text-sm font-semibold">{label}</p>
    <p className="kpi"><bdi>{value}</bdi></p>
    {sub && <p className="text-sm">{sub}</p>}
    {children}
  </div>
);
export const Switch = ({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)}><span /></button>
);
export const PeriodTabs = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <div className="flex gap-1" role="group" aria-label="الفترة">
    {[["7", "7 أيام"], ["30", "30 يوم"], ["year", "سنة"]].map(([v, l]) => <button key={v} className="tab" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
  </div>
);

export async function uploadImage(file: File) {
  if (file.size > 3 * 1024 * 1024) throw new Error("الصورة أكبر من 3MB");
  const f = new FormData();
  f.set("file", file);
  return (await api<{ id: number }>("images", "POST", f)).id;
}
export function Drop({ label, src, onFile }: { label: string; src?: string; onFile: (f: File) => void }) {
  const [over, setOver] = useState(false);
  return (
    <label className={`flex min-h-24 cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed p-3 ${over ? "border-brown bg-paper" : "border-line"}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}>
      {src && <img src={src} alt="" className="h-20 w-16 flex-none rounded object-contain" />}
      <span className="text-sm font-semibold">{label} — اسحب الصورة هنا أو اضغط (حتى 3MB)</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    </label>
  );
}
