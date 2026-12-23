"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSearchStore } from "@/store/search-store";

/** /admin — opens the dashboard sheet (which shows the sign-in form first). */
export function AdminEntry() {
  const setAdminOpen = useSearchStore((s) => s.setAdminOpen);
  const isAdmin = useSearchStore((s) => s.isAdmin);

  useEffect(() => {
    setAdminOpen(true);
  }, [setAdminOpen]);

  return (
    <main className="grid min-h-screen place-items-center bg-secondary/30 p-6">
      <div className="w-full max-w-sm rounded-xl border border-border bg-background p-8 text-center shadow-sm">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold">Site admin</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isAdmin
            ? "You're signed in. Open the dashboard to manage listings, content, and inquiries."
            : "Sign in to manage listings, content, and inquiries."}
        </p>
        <Button className="mt-6 w-full" onClick={() => setAdminOpen(true)}>
          {isAdmin ? "Open dashboard" : "Sign in"}
        </Button>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to the site
        </Link>
      </div>
    </main>
  );
}
