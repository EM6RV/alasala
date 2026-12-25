import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/PrintButton";
import { requireAdmin } from "@/lib/auth";
import { all, one } from "@/lib/db";
import { lyd } from "@/lib/money";
import { readSite } from "@/lib/settings";
import { fmtDate } from "@/lib/util";

export default async function Print({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const o = await one("SELECT * FROM asala_orders WHERE id=?", [id || 0]);
  if (!o) notFound();
  const items = await all("SELECT title,qty,price_lyd FROM asala_order_items WHERE order_id=?", [id]);
  const site = await readSite();
  return (
    <div className="mx-auto max-w-xl bg-white p-5 text-black">
      <PrintButton />
      <h1 className="text-2xl font-bold">{site.siteName} — فاتورة #{o.code}</h1>
      <p>{fmtDate(o.created_at)} · <bdi dir="ltr">{site.phoneDisplay}</bdi></p>
      <table className="mt-4 w-full text-start">
        <tbody>{items.map((i, n) => <tr key={n} className="border-b border-black/30"><td className="py-1">{i.title}</td><td>× {i.qty}</td><td><bdi>{lyd(i.price_lyd * i.qty)}</bdi></td></tr>)}</tbody>
      </table>
      {o.discount > 0 && <p>خصم {o.discount_code}: <bdi>{lyd(o.discount)}</bdi></p>}
      <p>التوصيل: <bdi>{lyd(o.shipping)}</bdi></p>
      <p className="text-xl font-bold">المبلغ عند الاستلام: <bdi>{lyd(o.total)}</bdi></p>
      <div className="mt-6 rounded-lg border-2 border-dashed border-black p-4">
        <p className="text-sm">ملصق الشحن</p>
        <p className="text-2xl font-bold">{o.customer_name}</p>
        <p className="text-xl"><bdi dir="ltr">{o.phone}</bdi></p>
        <p className="text-xl">{o.city} — {o.area}</p>
        {o.notes && <p>{o.notes}</p>}
        <p className="mt-2 font-bold">طلب #{o.code} · <bdi>{lyd(o.total)}</bdi></p>
      </div>
    </div>
  );
}
