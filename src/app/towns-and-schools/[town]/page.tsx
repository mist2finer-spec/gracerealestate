import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { towns, townsBySlug } from "@/lib/town-data";
import { TownDetail } from "./town-detail";

type Params = { params: Promise<{ town: string }> };

// All 70 town pages are known up front, so build them as static HTML.
export function generateStaticParams() {
  return towns.map((town) => ({ town: town.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { town: slug } = await params;
  const town = townsBySlug[slug];
  if (!town) return { title: "Town not found" };

  const title = `${town.name}, NJ — Schools, Commute & Town Info | Grace Choi Real Estate`;
  const description = `${town.name} in Bergen County, New Jersey: ${town.schools.length} schools, transportation and commute options, demographics, and town records — from Grace Choi Real Estate.`;
  return {
    title,
    description,
    alternates: { canonical: `/towns-and-schools/${town.slug}` },
    openGraph: { title, description, type: "article" },
  };
}

export default async function TownPage({ params }: Params) {
  const { town: slug } = await params;
  if (!townsBySlug[slug]) notFound();
  return <TownDetail slug={slug} />;
}
