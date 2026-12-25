import { z } from "zod";
import { run } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/security";

const schema = z.object({ source: z.enum(["tiktok", "instagram", "whatsapp", "direct", "other"]) });

export async function POST(req: Request) {
  const p = schema.safeParse(await req.json().catch(() => null));
  if (p.success && rateLimit(`visit:${clientIp(req)}`, 200, 3600_000))
    await run("INSERT INTO asala_visits(day,source,count) VALUES(?,?,1) ON CONFLICT(day,source) DO UPDATE SET count=count+1",
      [new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10), p.data.source]);
  return new Response(null, { status: 204 });
}
