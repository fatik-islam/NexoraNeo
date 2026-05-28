import type { Metadata } from "next";
import { CurrentSessionBanner } from "@/components/current-session-banner";
import { FreeSessionBookingWidget } from "@/components/free-session-booking-widget";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getFeaturedCurrentSession } from "@/lib/data";
import { appUrl } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  title: "NexoraNeo — Professional Development Sessions",
  description: "Premium professional development sessions and research guidance in Melbourne, Australia.",
  metadataBase: new URL(appUrl),
  alternates: {
    canonical: "/"
  },
  openGraph: {
    title: "NexoraNeo — Professional Development Sessions",
    description: "Premium professional development sessions and research guidance in Melbourne, Australia.",
    url: appUrl,
    siteName: "NexoraNeo",
    locale: "en_AU",
    type: "website"
  }
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const featuredSession = await getFeaturedCurrentSession();
  return (
    <html lang="en-AU">
      <body>
        <SiteHeader />
        <CurrentSessionBanner session={featuredSession} />
        <main className="pb-24 md:pb-0">{children}</main>
        <FreeSessionBookingWidget />
        <SiteFooter />
      </body>
    </html>
  );
}
