"use client";

import Link from "next/link";
import { Building2, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSearchStore } from "@/store/search-store";

const GUIDE_LINKS: { label: string; href: string; guide: string }[] = [
  { label: "Buyer Guide", href: "/buy", guide: "buy" },
  { label: "Seller Guide", href: "/sell", guide: "sell" },
  { label: "Rent Guide", href: "/rent", guide: "rent" },
  { label: "Mortgage", href: "/mortgage", guide: "mortgage" },
  { label: "Townhouse / Condo", href: "/townhouse-condo", guide: "townhouse-condo" },
  { label: "Real Estate Info", href: "/real-estate-info", guide: "real-estate-info" },
  { label: "Towns & Schools", href: "/towns-and-schools", guide: "town-school-info" },
];

const EXPLORE_LINKS = [
  { label: "Current listings", href: "/#listings" },
  { label: "Browse by type", href: "/#categories" },
  { label: "Guides & resources", href: "/#guides" },
];

export function Footer() {
  const footer = useSearchStore((s) => s.siteContent.footer);
  const guideTabEnabled = useSearchStore((s) => s.guideTabEnabled);
  const openInquiry = useSearchStore((s) => s.openInquiry);
  const isAdmin = useSearchStore((s) => s.isAdmin);

  const guides = GUIDE_LINKS.filter((l) => guideTabEnabled[l.guide] !== false);
  const linkClass =
    "text-sm text-background/70 transition-colors hover:text-background";

  return (
    <footer id="footer" className="mt-auto bg-foreground text-background">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          {/* Brand */}
          <div>
            <Link href="/" className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground">
                <Building2 className="h-5 w-5" />
              </div>
              <span className="font-display text-2xl font-bold tracking-tight">
                Grace Choi
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm text-background/70">
              {footer.brandDescription}
            </p>
          </div>

          {/* Explore */}
          <nav aria-label="Explore">
            <h2 className="text-sm font-semibold text-background">Explore</h2>
            <ul className="mt-3 space-y-2">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Guides */}
          <nav aria-label="Guides">
            <h2 className="text-sm font-semibold text-background">Guides</h2>
            <ul className="mt-3 space-y-2">
              {guides.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div>
            <h2 className="text-sm font-semibold text-background">Contact</h2>
            <ul className="mt-3 space-y-2">
              {footer.phone && (
                <li>
                  <a
                    href={`tel:${footer.phone.replace(/[^0-9+]/g, "")}`}
                    className={`inline-flex items-center gap-2 ${linkClass}`}
                  >
                    <Phone className="h-4 w-4" />
                    {footer.phone}
                  </a>
                </li>
              )}
              {footer.email && (
                <li>
                  <a
                    href={`mailto:${footer.email}`}
                    className={`inline-flex items-center gap-2 break-all ${linkClass}`}
                  >
                    <Mail className="h-4 w-4 shrink-0" />
                    {footer.email}
                  </a>
                </li>
              )}
            </ul>
            <Button className="mt-4 gap-1.5" onClick={() => openInquiry(null)}>
              <Mail className="h-4 w-4" />
              Send an inquiry
            </Button>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-background/10 pt-6 text-xs text-background/60 sm:flex-row sm:items-center">
          <span>© {new Date().getFullYear()} Grace Choi Real Estate</span>
          <Link href="/admin" className="hover:text-background" rel="nofollow">
            {isAdmin ? "Admin dashboard" : "Admin"}
          </Link>
        </div>

        {footer.legalText && (
          <div className="mt-4 text-xs text-background/40">{footer.legalText}</div>
        )}
      </div>
    </footer>
  );
}
