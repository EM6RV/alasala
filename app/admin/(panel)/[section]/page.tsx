import { notFound } from "next/navigation";
import { Books } from "@/components/admin/Books";
import { Orders } from "@/components/admin/Orders";
import { Analytics, Customers, Discounts, Reservations } from "@/components/admin/Sales";
import { Categories, Content, Contests, Notifications, Settings, Shipping } from "@/components/admin/Site";

const PAGES: Record<string, React.ComponentType> = {
  orders: Orders, books: Books, reservations: Reservations, discounts: Discounts, analytics: Analytics, notifications: Notifications,
  customers: Customers, contests: Contests, content: Content, categories: Categories, shipping: Shipping, settings: Settings,
};
export default async function Section({ params }: { params: Promise<{ section: string }> }) {
  const Page = PAGES[(await params).section];
  if (!Page) notFound();
  return <Page />;
}
