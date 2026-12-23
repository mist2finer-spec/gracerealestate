import type { Metadata } from "next";
import { Inter, Playfair_Display, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { SiteProviders } from "@/components/site/site-providers";
import { getSiteData, renderWithCurrentData } from "@/lib/server/site-data";
import { SITE_NAME, siteUrl } from "@/lib/site-url";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const DESCRIPTION =
  "Homes, condos, and townhouses for sale and rent across Bergen County and the New York / New Jersey area — with buyer and seller guides, closing-cost calculators, and a 70-town school directory. English · 한국어.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Grace Choi Real Estate — Homes in Bergen County & NY/NJ",
  description: DESCRIPTION,
  keywords: [
    "Bergen County real estate",
    "NJ homes for sale",
    "NY real estate",
    "Fort Lee real estate",
    "Korean real estate agent NJ",
    "뉴저지 부동산",
    "버겐카운티 부동산",
    "Grace Choi",
  ],
  authors: [{ name: "Grace Choi" }],
  alternates: { canonical: "/" },
  openGraph: {
    title: "Grace Choi Real Estate — Homes in Bergen County & NY/NJ",
    description: DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Grace Choi Real Estate",
    description: DESCRIPTION,
  },
};

// Prerendered pages are refreshed when the admin saves; this is the safety net.
export const revalidate = 300;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await renderWithCurrentData();
  const data = await getSiteData();
  const { footer } = data.siteContent;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    name: SITE_NAME,
    url: siteUrl(),
    telephone: footer.phone || undefined,
    email: footer.email || undefined,
    areaServed: [
      { "@type": "AdministrativeArea", name: "Bergen County, New Jersey" },
      { "@type": "State", name: "New Jersey" },
      { "@type": "State", name: "New York" },
    ],
    knowsLanguage: ["en", "ko"],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${playfair.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <SiteProviders initial={data}>{children}</SiteProviders>
        <SonnerToaster richColors position="top-right" />
      </body>
    </html>
  );
}
