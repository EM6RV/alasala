import { z } from "zod";
import { all, one } from "@/lib/db";
import { zPhone } from "@/lib/orders";
import { clientIp, fail, handleError, rateLimit } from "@/lib/security";

const schema = z.object({ code: z.string().trim().min(1, "اكتب رقم الطلب").max(20), phone: zPhone });

export async function POST(req: Request) {
  try {
    if (!rateLimit(`track:${clientIp(req)}`, 20)) return fail("محاولات كثيرة، استنى شوية", 429);
    const { code, phone } = schema.parse(await req.json());
    const o = await one("SELECT id,code,status,total,city,created_at FROM asala_orders WHERE code=? AND phone=?", [code.replace("#", ""), phone]);
    if (!o) return fail("ما لقيناش طلب بهذا الرقم والهاتف", 404);
    const items = await all("SELECT title,qty FROM asala_order_items WHERE order_id=?", [o.id]);
    const events = await all("SELECT status,created_at FROM asala_order_events WHERE order_id=? ORDER BY id", [o.id]);
    return Response.json({ code: o.code, status: o.status, total: o.total, city: o.city, created_at: o.created_at, items, events });
  } catch (e) {
    return handleError(e);
  }
}
