import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { fontClasses } from "@/lib/fonts";
import { getSite } from "@/lib/settings";
import { imgSrc } from "@/lib/content";
import "./globals.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    title: { default: site.seoTitle, template: `%s — ${site.siteName}` },
    description: site.seoDescription,
    icons: { icon: imgSrc(site.logoImage, "/assets/logo.jpg") },
    openGraph: { title: site.seoTitle, description: site.seoDescription, locale: "ar_LY", type: "website", images: [imgSrc(site.logoImage, "/assets/logo.jpg")] },
  };
}
export const viewport: Viewport = { themeColor: "#3A1807" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSite();
  const style = {
    "--brown": s.brown, "--brown-dark": s.brownDark, "--cream": s.cream, "--gold": s.gold,
    "--font-heading": `var(--f-${s.headingFont})`, "--font-text": `var(--f-${s.bodyFont})`,
  } as CSSProperties;
  return (
    <html lang="ar" dir="rtl" className={fontClasses} style={style}>
      <body>{children}</body>
    </html>
  );
}
