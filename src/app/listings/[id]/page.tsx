import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PropertyDetailView } from "@/components/site/property-detail-view";
import { formatPriceFull, listingHref, type PropertyListing } from "@/lib/data";
import { getSiteData } from "@/lib/server/site-data";
import { SITE_NAME, siteUrl } from "@/lib/site-url";

type Params = { params: Promise<{ id: string }> };

async function findListing(id: string): Promise<PropertyListing | undefined> {
  const { properties } = await getSiteData();
  return properties.find((p) => p.id === decodeURIComponent(id));
}

function summary(p: PropertyListing): string {
  const facts = [
    p.beds > 0 && `${p.beds} bed`,
    p.baths > 0 && `${p.baths} bath`,
    p.sqft > 0 && `${p.sqft.toLocaleString("en-US")} sqft`,
  ].filter(Boolean);
  const lead = `${formatPriceFull(p.price, p.status)} · ${
    p.status === "for-sale" ? "For sale" : "For rent"
  } in ${p.city}, ${p.state}${facts.length ? ` · ${facts.join(", ")}` : ""}.`;
  return `${lead} ${p.description}`.slice(0, 300);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const listing = await findListing(id);
  if (!listing) return { title: "Listing not found", robots: { index: false } };

  const title = `${listing.title} — ${listing.city}, ${listing.state} | ${SITE_NAME}`;
  const description = summary(listing);
  return {
    title,
    description,
    alternates: { canonical: listingHref(listing) },
    // Placeholder listings must never be indexed as real inventory.
    robots: listing.sample ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      type: "website",
      url: listingHref(listing),
      images: listing.image ? [{ url: listing.image }] : undefined,
    },
  };
}

export default async function ListingPage({ params }: Params) {
  const { id } = await params;
  const listing = await findListing(id);
  if (!listing) notFound();

  const url = `${siteUrl()}${listingHref(listing)}`;
  const jsonLd = listing.sample
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "RealEstateListing",
        name: listing.title,
        description: listing.description,
        url,
        image: [listing.image, ...listing.gallery].filter(Boolean),
        offers: {
          "@type": "Offer",
          price: listing.price,
          priceCurrency: "USD",
          businessFunction:
            listing.status === "for-sale"
              ? "http://purl.org/goodrelations/v1#Sell"
              : "http://purl.org/goodrelations/v1#LeaseOut",
          seller: { "@type": "RealEstateAgent", name: SITE_NAME },
        },
        contentLocation: {
          "@type": "Place",
          address: {
            "@type": "PostalAddress",
            streetAddress: listing.address,
            addressLocality: listing.city,
            addressRegion: listing.state,
            postalCode: listing.zip,
            addressCountry: "US",
          },
        },
      };

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          // "<" is escaped so listing text can never close the script tag.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <PropertyDetailView propertyId={listing.id} />
    </>
  );
}
