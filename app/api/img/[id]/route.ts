import { one } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const img = Number.isInteger(id) ? await one<{ mime: string; data: ArrayBuffer }>("SELECT mime,data FROM asala_images WHERE id=?", [id]) : undefined;
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.data), { headers: { "Content-Type": img.mime, "Cache-Control": "public, max-age=31536000, immutable" } });
}
