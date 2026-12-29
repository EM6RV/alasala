import { z } from "zod";
import { quoteCart, zItems } from "@/lib/orders";
import { clientIp, fail, handleError, rateLimit } from "@/lib/security";

const schema = z.object({ items: zItems, city: z.string().max(60).default(""), code: z.string().max(30).default("") });

export async function POST(req: Request) {
  try {
    const { items, city, code } = schema.parse(await req.json());
    if (code && !rateLimit(`code:${clientIp(req)}`, 40)) return fail("محاولات كثيرة، استنى شوية", 429);
    const q = await quoteCart(items, city, code);
    return Response.json({
      rate: q.rate, subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, shippingKnown: q.shippingKnown, total: q.total,
      code: q.code?.code ?? null,
      lines: q.lines.map((l) => ({ id: l.id, slug: l.slug, title: l.title, qty: l.qty, max: Math.max(0, Math.min(9, l.stock)), short: l.stock < l.qty, price_usd: l.price_usd, price_lyd: l.price_lyd, line: l.line, cover: l.cover_image_id })),
    });
  } catch (e) {
    return handleError(e);
  }
}
