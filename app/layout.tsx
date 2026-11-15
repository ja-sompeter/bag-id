import type { Metadata, Viewport } from "next";
import "./globals.css";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: {
    default: "BAG ID — Your luggage. Always identifiable.",
    template: "%s · BAG ID",
  },
  description:
    "BAG ID is an NFC luggage identification tag. Tap the tag to open the owner's luggage profile and contact them without exposing private contact details.",
  applicationName: "BAG ID",
  keywords: ["NFC luggage tag", "luggage identification", "lost luggage", "BAG ID", "travel"],
  openGraph: {
    type: "website",
    siteName: "BAG ID",
    title: "BAG ID — Your luggage. Always identifiable.",
    description:
      "A smarter way to identify your luggage. Tap your BAG ID tag and let your luggage speak for itself.",
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: "BAG ID — Your luggage. Always identifiable.",
    description: "NFC luggage identification with a private profile behind every tag.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAFAF9",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        {env.isStaging && (
          <div className="bg-amber-400 px-4 py-1 text-center text-sm font-medium text-stone-900">
            Staging environment — not production data
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
