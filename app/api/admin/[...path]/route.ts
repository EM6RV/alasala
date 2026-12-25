import { isAdmin } from "@/lib/auth";
import { catalogRoutes } from "@/lib/admin/catalog";
import { miscRoutes } from "@/lib/admin/misc";
import { orderRoutes } from "@/lib/admin/orders";
import type { Routes } from "@/lib/admin/router";
import { fail, handleError, sameOrigin } from "@/lib/security";

const routes: Routes = { ...orderRoutes, ...catalogRoutes, ...miscRoutes };

async function handle(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    if (!(await isAdmin())) return fail("انتهت الجلسة، سجّل الدخول من جديد", 401);
    if (req.method !== "GET" && !sameOrigin(req)) return fail("طلب مرفوض", 403);
    let id = 0;
    const path = (await params).path.map((p) => (/^\d+$/.test(p) ? ((id = Number(p)), ":id") : p)).join("/");
    const h = routes[`${req.method} ${path}`];
    if (!h) return fail("غير موجود", 404);
    const out = await h({ req, id, url: new URL(req.url), body: async (s) => s.parse(await req.json().catch(() => ({}))) });
    return out instanceof Response ? out : Response.json(out);
  } catch (e) {
    return handleError(e);
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
