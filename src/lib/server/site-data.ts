import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { connection } from "next/server";
import {
  normalizeSiteContent,
  normalizeSiteData,
  seedSiteData,
  type PropertyListing,
  type SiteData,
} from "@/lib/data";
import { getStore } from "./store";

const SITE_TAG = "site-data";
const KEYS = {
  properties: "properties",
  siteContent: "site-content",
  guideTabEnabled: "guide-tabs",
} as const;

/** Read straight from the store (no cache). Used by the admin. */
export async function readSiteData(): Promise<SiteData> {
  const store = getStore();
  const [properties, siteContent, guideTabEnabled] = await Promise.all([
    store.get<unknown>(KEYS.properties),
    store.get<unknown>(KEYS.siteContent),
    store.get<unknown>(KEYS.guideTabEnabled),
  ]);
  return normalizeSiteData({
    properties: properties ?? undefined,
    siteContent: siteContent ?? undefined,
    guideTabEnabled: guideTabEnabled ?? undefined,
  });
}

const readCached = unstable_cache(readSiteData, [SITE_TAG], {
  tags: [SITE_TAG],
  revalidate: 300,
});

/**
 * Call at the top of anything that renders site data (the root layout, the
 * sitemap).
 *
 * With Postgres the data is reachable while building, so pages are
 * prerendered and refreshed when the admin saves. With the file store the
 * data lives on the server's own disk — not available inside a Docker build —
 * so pages are rendered per request instead; otherwise a fresh deploy would
 * briefly serve the built-in defaults.
 */
export async function renderWithCurrentData(): Promise<void> {
  if (getStore().driver === "file") await connection();
}

/**
 * Site data for rendering public pages. Cached and re-validated when the
 * admin saves. If the store is unreachable the site stays up on the seed
 * defaults instead of erroring.
 */
export async function getSiteData(): Promise<SiteData> {
  try {
    return await readCached();
  } catch (err) {
    console.error("[site-data] Falling back to seed data — store read failed:", err);
    return seedSiteData();
  }
}

export interface SiteDataPatch {
  properties?: PropertyListing[];
  siteContent?: Record<string, unknown>;
  guideTabEnabled?: Record<string, boolean>;
}

export async function saveSiteData(patch: SiteDataPatch): Promise<void> {
  const store = getStore();
  const writes: Promise<void>[] = [];
  if (patch.properties) writes.push(store.set(KEYS.properties, patch.properties));
  if (patch.siteContent)
    writes.push(store.set(KEYS.siteContent, normalizeSiteContent(patch.siteContent)));
  if (patch.guideTabEnabled)
    writes.push(store.set(KEYS.guideTabEnabled, patch.guideTabEnabled));
  await Promise.all(writes);

  // Expire the cached copy and every statically rendered page right away.
  revalidateTag(SITE_TAG, { expire: 0 });
  revalidatePath("/", "layout");
}
