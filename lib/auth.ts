import { createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, readToken } from "./session";
import { readSetting } from "./settings";

export const sessionVersion = () => readSetting<number>("session_version", 1);

export async function isAdmin() {
  const v = readToken((await cookies()).get(COOKIE)?.value);
  return v !== null && v === (await sessionVersion());
}
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}
// القيم المنسوخة في لوحة الاستضافة تجي أحيانًا بمسافات أو علامات تنصيص
const clean = (v: string | undefined) => (v ?? "").trim().replace(/^(["'])(.*)\1$/, "$2");
const sha = (v: string) => createHash("sha256").update(v).digest();

export const adminUsername = () => clean(process.env.ADMIN_USERNAME) || "admin";

export async function checkPassword(password: string) {
  // كلمة المرور المغيّرة من اللوحة لها الأولوية على متغير البيئة
  const saved = await readSetting<string>("admin_password_hash", "");
  if (saved) return bcrypt.compare(password, saved);
  // المتغير يقبل الهاش، أو كلمة المرور نفسها لو انكتبت مباشرة
  const env = clean(process.env.ADMIN_PASSWORD_HASH);
  if (!env) return false;
  const hash = env.replace(/\\\$/g, "$");
  if (/^\$2[aby]\$\d{2}\$.{53}$/.test(hash)) return bcrypt.compare(password, hash);
  return timingSafeEqual(sha(password), sha(env));
}
