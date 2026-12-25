import { cookies } from "next/headers";
import { z } from "zod";
import { checkPassword, sessionVersion } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { blocked, clearHits, clientIp, fail, handleError, hit, sameOrigin } from "@/lib/security";
import { COOKIE, MAX_AGE, makeToken } from "@/lib/session";

const WINDOW = 15 * 60_000;
const schema = z.object({ username: z.string().max(80), password: z.string().max(200) });

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return fail("طلب مرفوض", 403);
    const key = `login:${clientIp(req)}`;
    if (blocked(key, 5, WINDOW) || blocked("login:all", 60, WINDOW)) return fail("محاولات كثيرة، جرّب بعد ربع ساعة", 429);
    const { username, password } = schema.parse(await req.json());
    const ok = (await checkPassword(password)) && username === (process.env.ADMIN_USERNAME || "admin");
    if (!ok) {
      hit(key, WINDOW);
      hit("login:all", WINDOW);
      await notify("login", `محاولة دخول فاشلة للوحة (المستخدم: ${username.slice(0, 30)})`, "/admin/notifications");
      return fail("اسم المستخدم أو كلمة المرور غلط", 401);
    }
    clearHits(key);
    (await cookies()).set(COOKIE, makeToken(await sessionVersion()), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && req.headers.get("x-forwarded-proto") !== "http", path: "/", maxAge: MAX_AGE,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
