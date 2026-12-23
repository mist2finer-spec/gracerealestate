"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bath,
  Bed,
  Calendar,
  CheckCircle2,
  Heart,
  Mail,
  MapPin,
  Maximize,
  Phone,
  Ruler,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatPriceFull } from "@/lib/data";
import { useSearchStore } from "@/store/search-store";
import { Footer } from "./footer";
import { Header } from "./header";
import { AgentAvatar, SafeImage } from "./safe-image";

const TYPE_LABELS: Record<string, string> = {
  house: "House",
  condo: "Condo / Apartment",
  land: "Land",
  commercial: "Commercial",
};

export function PropertyDetailView({ propertyId }: { propertyId: string }) {
  const property = useSearchStore((s) => s.properties.find((p) => p.id === propertyId));
  const agent = useSearchStore((s) =>
    property ? s.siteContent.agents.find((a) => a.id === property.agentId) : undefined
  );
  const isFav = useSearchStore((s) => s.favorites.includes(propertyId));
  const toggleFavorite = useSearchStore((s) => s.toggleFavorite);
  const openInquiry = useSearchStore((s) => s.openInquiry);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  if (!property) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
          <h1 className="font-display text-3xl font-bold">This listing is no longer available</h1>
          <p className="mt-3 text-muted-foreground">
            It may have been sold, rented, or taken off the market.
          </p>
          <Button asChild className="mt-6">
            <Link href="/#listings">See current listings</Link>
          </Button>
        </main>
        <Footer />
      </div>
    );
  }

  const images = Array.from(
    new Set([property.image, ...property.gallery].filter(Boolean))
  );
  const mainImage = activeImage && images.includes(activeImage) ? activeImage : images[0];

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: property.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied", { description: "Paste it anywhere to share this listing." });
    } catch (err) {
      // The visitor closing the share sheet is not an error.
      if ((err as DOMException)?.name !== "AbortError") {
        toast.error("Couldn't copy the link", { description: url });
      }
    }
  };

  const specs = [
    property.beds > 0 && { icon: Bed, value: String(property.beds), label: "Bedrooms" },
    property.baths > 0 && { icon: Bath, value: String(property.baths), label: "Bathrooms" },
    property.sqft > 0 && {
      icon: Maximize,
      value: property.sqft.toLocaleString("en-US"),
      label: "Sq Ft",
    },
    property.lotSize && { icon: Ruler, value: property.lotSize, label: "Lot size" },
    property.yearBuilt > 0 && {
      icon: Calendar,
      value: String(property.yearBuilt),
      label: "Year Built",
    },
  ].filter(Boolean) as { icon: typeof Bed; value: string; label: string }[];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            href="/#listings"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            All listings
          </Link>

          {property.sample && (
            <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <strong>Sample listing.</strong> This is placeholder content that
              shows how listings appear on the site — it is not a property
              currently offered for sale or rent.
            </div>
          )}

          {/* Gallery */}
          <div className="mt-4 overflow-hidden rounded-xl border border-border">
            <div className="relative aspect-[16/9] w-full bg-secondary">
              <SafeImage
                src={mainImage}
                alt={property.title}
                className="h-full w-full object-cover"
                loading="eager"
              />
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                <Badge
                  className={
                    property.status === "for-sale"
                      ? "bg-primary text-primary-foreground"
                      : "bg-white text-foreground"
                  }
                >
                  {property.status === "for-sale" ? "For Sale" : "For Rent"}
                </Badge>
                {property.isNew && (
                  <Badge className="bg-amber-500 text-white hover:bg-amber-500">New</Badge>
                )}
                {property.featured && (
                  <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                    Featured
                  </Badge>
                )}
              </div>
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto border-t border-border bg-secondary/30 p-2">
                {images.map((src, idx) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setActiveImage(src)}
                    aria-label={`Show photo ${idx + 1}`}
                    aria-current={src === mainImage}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-md border-2 transition-colors ${
                      src === mainImage ? "border-primary" : "border-transparent"
                    }`}
                  >
                    <SafeImage src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px]">
            {/* Main column */}
            <div className="space-y-8">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                  {TYPE_LABELS[property.type] ?? property.type}
                </p>
                <h1 className="mt-1 font-display text-3xl font-bold leading-tight sm:text-4xl">
                  {property.title}
                </h1>
                <p className="mt-2 flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0" />
                  {property.address}, {property.city}, {property.state} {property.zip}
                </p>
                <p className="mt-4 font-display text-3xl font-bold text-foreground">
                  {formatPriceFull(property.price, property.status)}
                </p>
              </div>

              {specs.length > 0 && (
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {specs.map((spec) => (
                    <div
                      key={spec.label}
                      className="rounded-lg border border-border bg-secondary/30 p-3 text-center"
                    >
                      <spec.icon className="mx-auto h-5 w-5 text-primary" aria-hidden />
                      <dd className="mt-1 text-lg font-bold">{spec.value}</dd>
                      <dt className="text-xs text-muted-foreground">{spec.label}</dt>
                    </div>
                  ))}
                </dl>
              )}

              {property.description && (
                <section>
                  <h2 className="font-display text-xl font-semibold">About this property</h2>
                  <p className="mt-2 whitespace-pre-line leading-relaxed text-foreground/80">
                    {property.description}
                  </p>
                </section>
              )}

              {property.amenities.length > 0 && (
                <section>
                  <h2 className="font-display text-xl font-semibold">Amenities &amp; features</h2>
                  <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {property.amenities.map((a) => (
                      <li key={a} className="flex items-center gap-2 text-sm text-foreground/80">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        {a}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {/* Contact column */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="space-y-4 rounded-xl border border-border bg-secondary/30 p-5">
                {agent && (
                  <>
                    <div className="flex items-center gap-3">
                      <AgentAvatar
                        name={agent.name}
                        image={agent.image}
                        className="h-14 w-14 text-lg"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold">{agent.name}</div>
                        <div className="text-sm text-muted-foreground">{agent.title}</div>
                        {agent.office && (
                          <div className="text-xs text-muted-foreground">{agent.office}</div>
                        )}
                      </div>
                    </div>
                    <Separator />
                  </>
                )}
                <Button className="w-full gap-1.5" onClick={() => openInquiry(property.id)}>
                  <Mail className="h-4 w-4" />
                  Ask about this property
                </Button>
                {agent?.phone && (
                  <Button asChild variant="outline" className="w-full gap-1.5">
                    <a href={`tel:${agent.phone.replace(/[^0-9+]/g, "")}`}>
                      <Phone className="h-4 w-4" />
                      {agent.phone}
                    </a>
                  </Button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    className="gap-1.5"
                    aria-pressed={isFav}
                    onClick={() => {
                      toggleFavorite(property.id);
                      toast(isFav ? "Removed from favorites" : "Saved to favorites", {
                        description: property.title,
                      });
                    }}
                  >
                    <Heart className={`h-4 w-4 ${isFav ? "fill-primary text-primary" : ""}`} />
                    {isFav ? "Saved" : "Save"}
                  </Button>
                  <Button variant="outline" className="gap-1.5" onClick={handleShare}>
                    <Share2 className="h-4 w-4" />
                    Share
                  </Button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
