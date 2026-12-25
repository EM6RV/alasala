import { bust } from "@/lib/settings";
import { createOrder, zOrder } from "@/lib/orders";
import { clientIp, fail, handleError, rateLimit, sameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return fail("طلب مرفوض", 403);
    const body = await req.json();
    if (body.website) return fail("طلب مرفوض"); // honeypot
    const input = zOrder.parse(body);
    if (!rateLimit(`order:${clientIp(req)}`, 30) || !rateLimit(`order:${input.phone}`, 5)) return fail("طلبات كثيرة، حاول بعد شوية", 429);
    const order = await createOrder(input);
    bust("catalog");
    return Response.json(order);
  } catch (e) {
    return handleError(e);
  }
}
