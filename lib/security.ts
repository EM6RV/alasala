const g = globalThis as unknown as { asalaHits?: Map<string, number[]> };
const hits = (g.asalaHits ??= new Map());

function recent(key: string, windowMs: number) {
  const t = Date.now();
  const list = (hits.get(key) ?? []).filter((x: number) => t - x < windowMs);
  // تنظيف المفاتيح القديمة فقط، بدون تصفير حدود الباقيين
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || t - v[v.length - 1] > 3600_000) hits.delete(k);
  hits.set(key, list);
  return list;
}
/** true إذا مسموح، ويحسب المحاولة */
export function rateLimit(key: string, max: number, windowMs = 10 * 60_000) {
  const list = recent(key, windowMs);
  if (list.length >= max) return false;
  list.push(Date.now());
  return true;
}
export const blocked = (key: string, max: number, windowMs: number) => recent(key, windowMs).length >= max;
export const hit = (key: string, windowMs: number) => recent(key, windowMs).push(Date.now());
export const clearHits = (key: string) => hits.delete(key);

export const clientIp = (req: Request) =>
  req.headers.get("true-client-ip") ?? req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return new URL(origin).host === host; } catch { return false; }
}

export class HttpError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export const fail = (message: string, status = 400) => Response.json({ error: message }, { status });
export function handleError(e: unknown) {
  if (e instanceof HttpError) return fail(e.message, e.status);
  if (e && typeof e === "object" && "issues" in e) return fail((e as { issues: { message: string }[] }).issues[0]?.message ?? "بيانات غير صحيحة");
  console.error(e);
  return fail("صار خطأ، حاول مرة ثانية", 500);
}
