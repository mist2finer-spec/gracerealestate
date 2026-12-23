import type { MetadataRoute } from "next";
import { listingHref } from "@/lib/data";
import { getSiteData, renderWithCurrentData } from "@/lib/server/site-data";
import { siteUrl } from "@/lib/site-url";
import { towns } from "@/lib/town-data";

const GUIDES: { path: string; toggle: string }[] = [
  { path: "/buy", toggle: "buy" },
  { path: "/sell", toggle: "sell" },
  { path: "/rent", toggle: "rent" },
  { path: "/mortgage", toggle: "mortgage" },
  { path: "/townhouse-condo", toggle: "townhouse-condo" },
  { path: "/real-estate-info", toggle: "real-estate-info" },
  { path: "/towns-and-schools", toggle: "town-school-info" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await renderWithCurrentData();
  const base = siteUrl();
  const { properties, guideTabEnabled } = await getSiteData();
  const townsEnabled = guideTabEnabled["town-school-info"] !== false;

  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    ...GUIDES.filter((g) => guideTabEnabled[g.toggle] !== false).map((g) => ({
      url: `${base}${g.path}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    // Placeholder listings are deliberately left out.
    ...properties
      .filter((p) => !p.sample)
      .map((p) => ({
        url: `${base}${listingHref(p)}`,
        changeFrequency: "weekly" as const,
        priority: 0.9,
      })),
    ...(townsEnabled
      ? towns.map((town) => ({
          url: `${base}/towns-and-schools/${town.slug}`,
          changeFrequency: "yearly" as const,
          priority: 0.5,
        }))
      : []),
  ];
}
