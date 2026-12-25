import type { Metadata } from "next";
import { Shell } from "@/components/admin/Shell";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "لوحة التحكم", robots: { index: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <Shell>{children}</Shell>;
}
