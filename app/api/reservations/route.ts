import { createReservation, zReservation } from "@/lib/orders";
import { clientIp, fail, handleError, rateLimit, sameOrigin } from "@/lib/security";

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return fail("طلب مرفوض", 403);
    const body = await req.json();
    if (body.website) return fail("طلب مرفوض");
    const input = zReservation.parse(body);
    if (!rateLimit(`res:${clientIp(req)}`, 30)) return fail("محاولات كثيرة، حاول بعد شوية", 429);
    return Response.json({ code: await createReservation(input) });
  } catch (e) {
    return handleError(e);
  }
}
