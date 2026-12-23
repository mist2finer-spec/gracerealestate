"use client";

import Link from "next/link";
import { Bath, Bed, Heart, MapPin, Maximize, Eye, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { useSearchStore } from "@/store/search-store";
import { formatPrice, listingHref, PropertyListing } from "@/lib/data";
import { toast } from "sonner";
import { SafeImage } from "./safe-image";

interface PropertyCardProps {
  property: PropertyListing;
}

export function PropertyCard({ property }: PropertyCardProps) {
  const toggleFavorite = useSearchStore((s) => s.toggleFavorite);
  const isFavorite = useSearchStore((s) => s.favorites.includes(property.id));
  const openInquiry = useSearchStore((s) => s.openInquiry);
  const href = listingHref(property);

  const handleFav = () => {
    toggleFavorite(property.id);
    toast(isFavorite ? "Removed from favorites" : "Saved to favorites", {
      description: property.title,
    });
  };

  return (
    <Card className="group relative overflow-hidden p-0 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
      {/* Image */}
      <div className="relative aspect-[4/3] overflow-hidden">
        <SafeImage
          src={property.image}
          alt={property.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <div className="flex flex-wrap gap-1.5">
            <Badge
              variant={property.status === "for-sale" ? "default" : "secondary"}
              className={
                property.status === "for-sale"
                  ? "bg-primary text-primary-foreground"
                  : "bg-white text-foreground"
              }
            >
              {property.status === "for-sale" ? "For Sale" : "For Rent"}
            </Badge>
            {property.sample && (
              <Badge className="bg-slate-700 text-white hover:bg-slate-700">Sample</Badge>
            )}
            {property.isNew && (
              <Badge className="bg-amber-500 text-white hover:bg-amber-500">New</Badge>
            )}
            {property.featured && !property.isNew && (
              <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Featured</Badge>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleFav}
            className="relative z-10 h-9 w-9 rounded-full bg-white/90 text-foreground shadow-sm backdrop-blur hover:bg-white"
            aria-label={isFavorite ? "Remove from favorites" : "Save to favorites"}
            aria-pressed={isFavorite}
          >
            <Heart
              className={`h-4 w-4 transition-colors ${
                isFavorite ? "fill-primary text-primary" : "text-foreground/70"
              }`}
            />
          </Button>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10">
          <div className="text-2xl font-bold text-white">
            {formatPrice(property.price, property.status)}
          </div>
        </div>
      </div>

      {/* Content */}
      <CardContent className="p-4">
        <h3 className="line-clamp-1 font-semibold text-foreground">
          {/* Stretched link: the whole card opens the listing page */}
          <Link href={href} className="after:absolute after:inset-0 after:content-['']">
            {property.title}
          </Link>
        </h3>
        <p className="mt-1 flex items-start gap-1 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="line-clamp-1">
            {property.address}, {property.city}, {property.state}
          </span>
        </p>

        {/* Specs */}
        <div className="mt-3 flex items-center gap-3 text-sm text-foreground/80">
          {property.beds > 0 && (
            <span className="inline-flex items-center gap-1">
              <Bed className="h-4 w-4 text-muted-foreground" />
              {property.beds} bd
            </span>
          )}
          {property.baths > 0 && (
            <span className="inline-flex items-center gap-1">
              <Bath className="h-4 w-4 text-muted-foreground" />
              {property.baths} ba
            </span>
          )}
          {property.sqft > 0 && (
            <span className="inline-flex items-center gap-1">
              <Maximize className="h-4 w-4 text-muted-foreground" />
              {property.sqft.toLocaleString("en-US")} sqft
            </span>
          )}
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t border-border bg-secondary/30 p-3">
        <span className="text-xs text-muted-foreground">
          {property.yearBuilt ? `Built ${property.yearBuilt}` : ""}
        </span>
        <div className="relative z-10 flex items-center gap-1">
          <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
            <Link href={href}>
              <Eye className="mr-1 h-3.5 w-3.5" />
              Details
            </Link>
          </Button>
          <Button
            size="sm"
            className="h-8 px-3 text-xs"
            onClick={() => openInquiry(property.id)}
          >
            <Phone className="mr-1 h-3.5 w-3.5" />
            Contact
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
