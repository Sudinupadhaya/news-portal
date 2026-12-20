import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Mukta } from "next/font/google";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const headline = Anek_Devanagari({
  variable: "--font-headline",
  subsets: ["devanagari", "latin"],
});

const body = Mukta({
  variable: "--font-body",
  subsets: ["devanagari", "latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} | नेपाली समाचार`, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  // Large previews are required for a full-size photo in Google Discover.
  robots: { index: true, follow: true, googleBot: { "max-image-preview": "large", "max-snippet": -1 } },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  openGraph: {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
    locale: "ne_NP",
    images: ["/og-default.png"],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0e2347", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ne" className={`${headline.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
