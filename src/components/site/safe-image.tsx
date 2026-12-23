"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * <img> that degrades to a neutral placeholder when the URL is empty or the
 * image fails to load, instead of showing a broken-image icon.
 */
export function SafeImage({
  src,
  alt,
  className,
  loading = "lazy",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "grid place-items-center bg-secondary text-muted-foreground/50",
          className
        )}
      >
        <ImageOff className="h-1/4 max-h-10 w-1/4 max-w-10" aria-hidden />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      onError={() => setFailedSrc(src)}
    />
  );
}

/**
 * Decorative background photo. If it can't load, nothing is rendered and the
 * section's own background colour shows through.
 */
export function BackdropImage({
  src,
  className,
  loading = "lazy",
}: {
  src?: string | null;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) return null;
  return (
    <img
      src={src}
      alt=""
      className={className}
      loading={loading}
      onError={() => setFailedSrc(src)}
    />
  );
}

/** Round agent photo, falling back to initials. */
export function AgentAvatar({
  name,
  image,
  className,
}: {
  name: string;
  image?: string | null;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  if (!image || failedSrc === image) {
    return (
      <div
        aria-hidden
        className={cn(
          "grid shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary",
          className
        )}
      >
        {initials || "?"}
      </div>
    );
  }
  return (
    <img
      src={image}
      alt={name}
      className={cn("shrink-0 rounded-full object-cover", className)}
      onError={() => setFailedSrc(image)}
    />
  );
}
