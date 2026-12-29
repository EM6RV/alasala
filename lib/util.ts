export const PHONE_RE = /^09\d{8}$/;
const AR = "٠١٢٣٤٥٦٧٨٩";
export const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));
export const waNumber = (phone: string) => (/^0\d{9}$/.test(phone) ? "218" + phone.slice(1) : phone.replace(/\D/g, ""));
export const waLink = (phone: string, text = "") => `https://wa.me/${waNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
export const safeDecode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
export const slugify = (s: string) =>
  latinDigits(s).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "book";
export const fmtDate = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("ar-LY-u-nu-latn", { dateStyle: "medium", timeZone: "Africa/Tripoli" }).format(new Date(iso)) : "—";
export const fmtDateTime = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat("ar-LY-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Tripoli" }).format(new Date(iso)) : "—";
export const STATUS: Record<string, string> = { new: "جديد", preparing: "قيد التجهيز", shipping: "في الطريق", delivered: "تم التسليم", cancelled: "ملغي" };
export const NEXT_STATUS: Record<string, string | undefined> = { new: "preparing", preparing: "shipping", shipping: "delivered" };
export const RES_STATUS: Record<string, string> = { waiting: "بانتظار التوفر", notified: "تم إبلاغ العميل", converted: "تحوّل لطلب", declined: "اعتذرنا" };
export const SOURCES: Record<string, string> = { tiktok: "تيك توك", instagram: "انستغرام", whatsapp: "واتساب", direct: "مباشر", other: "أخرى" };
