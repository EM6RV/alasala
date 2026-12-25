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
export async function checkPassword(password: string) {
  // كلمة المرور المغيّرة من اللوحة لها الأولوية على متغير البيئة
  const hash = (await readSetting<string>("admin_password_hash", "")) || process.env.ADMIN_PASSWORD_HASH || "";
  return hash ? bcrypt.compare(password, hash) : false;
}
