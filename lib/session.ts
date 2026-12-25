import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "asala_session";
export const MAX_AGE = 60 * 60 * 24 * 7;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET لازم يكون 32 حرف على الأقل");
  return s;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");

export function makeToken(version: number) {
  const body = `${Date.now() + MAX_AGE * 1000}.${version}`;
  return `${body}.${sign(body)}`;
}
/** يرجّع رقم نسخة الجلسة إذا التوقيع سليم وما انتهت */
export function readToken(token: string | undefined): number | null {
  if (!token) return null;
  const [exp, ver, mac] = token.split(".");
  if (!mac) return null;
  const a = Buffer.from(mac), b = Buffer.from(sign(`${exp}.${ver}`));
  if (a.length !== b.length || !timingSafeEqual(a, b) || Number(exp) < Date.now()) return null;
  return Number(ver);
}
