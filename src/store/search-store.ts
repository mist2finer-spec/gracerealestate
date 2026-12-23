"use client";

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createStore, useStore, type StoreApi } from "zustand";
import { persist } from "zustand/middleware";
import {
  SEED_PROPERTIES,
  SEED_SITE_CONTENT,
  PropertyListing,
  SupportedState,
  SiteContent,
  SiteData,
  Agent,
  GuidePageContent,
  GuideSectionContent,
  isValidState,
  cloneContent,
} from "@/lib/data";

export type SearchTab = "for-sale" | "for-rent";
export type ListingFilter = "all" | "for-sale" | "for-rent" | "new";
export type AdminTab = "listings" | "agents" | "content" | "inquiries";
/** Where the admin's latest edits stand relative to the server. */
export type SaveStatus = "idle" | "saving" | "saved" | "error";

interface SearchState {
  // ============ Public site state ============
  searchTab: SearchTab;
  location: string;
  propertyType: string;
  priceRange: string;
  listingFilter: ListingFilter;

  // Property catalog — starts with SEED, can be edited by admin
  properties: PropertyListing[];

  // Site content — all editable text + images on the public site
  siteContent: SiteContent;

  // Guide tab enable/disable state (admin toggle)
  guideTabEnabled: Record<string, boolean>;
  toggleGuideTab: (slug: string) => void;
  setGuideTabEnabled: (slug: string, enabled: boolean) => void;

  // ============ Inquiry form state ============
  inquiryOpen: boolean;
  inquiryPropertyId: string | null;
  setInquiryOpen: (open: boolean) => void;
  openInquiry: (propertyId?: string | null) => void;

  // Favorites
  favorites: string[];
  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;

  // Selected property for modal
  selectedPropertyId: string | null;
  setSelectedProperty: (id: string | null) => void;

  // Mobile nav
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;

  // Admin view state
  adminOpen: boolean;
  setAdminOpen: (open: boolean) => void;
  // Which admin panel tab is active
  adminTab: AdminTab;
  setAdminTab: (t: AdminTab) => void;

  // ============ Admin auth (session lives in an httpOnly cookie) ============
  isAdmin: boolean;
  setIsAdmin: (isAdmin: boolean) => void;
  login: (password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;

  // ============ Server sync ============
  saveStatus: SaveStatus;
  saveError: string | null;
  setSaveStatus: (status: SaveStatus, error?: string | null) => void;
  /** Bumped to ask the sync layer to retry a failed save. */
  saveRequest: number;
  requestSave: () => void;
  /** Replace the editable data with a copy loaded from the server. */
  hydrateSiteData: (data: SiteData) => void;

  // ============ Property CRUD (admin) ============
  addProperty: (p: Omit<PropertyListing, "id">) => string;
  updateProperty: (id: string, patch: Partial<PropertyListing>) => void;
  deleteProperty: (id: string) => void;
  /** Remove every placeholder listing that shipped with the site. */
  removeSampleProperties: () => void;
  resetToSeed: () => void;

  // ============ Site content editing (admin) ============
  updateSiteContent: (patch: Partial<SiteContent>) => void;
  updateHero: (patch: Partial<SiteContent["hero"]>) => void;
  updateStats: (stats: SiteContent["stats"]) => void;
  updateCategories: (categories: SiteContent["categories"]) => void;
  updateWhyUs: (patch: Partial<SiteContent["whyUs"]>) => void;
  updateWhyUsFeature: (
    index: number,
    patch: Partial<SiteContent["whyUs"]["features"][0]>
  ) => void;
  updateAgentSection: (patch: Partial<SiteContent["agentSection"]>) => void;
  updateInsights: (patch: Partial<SiteContent["insights"]>) => void;
  updateInsightArticle: (
    id: string,
    patch: Partial<SiteContent["insights"]["articles"][0]>
  ) => void;
  updateCta: (patch: Partial<SiteContent["cta"]>) => void;
  updateFooter: (patch: Partial<SiteContent["footer"]>) => void;
  // Agent editing (text/image/contact) + CRUD
  updateAgent: (id: string, patch: Partial<Agent>) => void;
  addAgent: (a: Omit<Agent, "id">) => string;
  deleteAgent: (id: string) => void;
  // Guide page editing (all 6 guide pages)
  updateGuide: (slug: string, patch: Partial<GuidePageContent>) => void;
  updateGuideSection: (
    slug: string,
    sectionId: string,
    patch: Partial<GuideSectionContent>
  ) => void;
  addGuideSection: (slug: string, section: Omit<GuideSectionContent, "id">) => void;
  deleteGuideSection: (slug: string, sectionId: string) => void;
  resetContentToSeed: () => void;

  // ============ Search actions ============
  setSearchTab: (t: SearchTab) => void;
  setLocation: (v: string) => void;
  setPropertyType: (v: string) => void;
  setPriceRange: (v: string) => void;
  setListingFilter: (f: ListingFilter) => void;
  applySearch: () => void;
  resetFilters: () => void;
}

function genId() {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export type SearchStore = ReturnType<typeof createSearchStore>;

/**
 * One store per page load, created with the data the server rendered with.
 * (A module-level singleton would render the seed on the server instead of
 * the saved content, and would be shared between requests.)
 */
export function createSearchStore(initial: SiteData) {
  return createStore<SearchState>()(
  persist(
    (set, get) => ({
      // ============ Public state ============
      searchTab: "for-sale",
      location: "",
      propertyType: "any",
      priceRange: "any",
      listingFilter: "all",

      // Editable data — comes from the server
      properties: initial.properties,
      siteContent: initial.siteContent,
      guideTabEnabled: initial.guideTabEnabled,
      toggleGuideTab: (slug) =>
        set((state) => ({
          guideTabEnabled: {
            ...state.guideTabEnabled,
            [slug]: !state.guideTabEnabled[slug],
          },
        })),
      setGuideTabEnabled: (slug, enabled) =>
        set((state) => ({
          guideTabEnabled: {
            ...state.guideTabEnabled,
            [slug]: enabled,
          },
        })),

      // Inquiry form
      inquiryOpen: false,
      inquiryPropertyId: null,
      setInquiryOpen: (open) => set({ inquiryOpen: open }),
      openInquiry: (propertyId = null) =>
        set({ inquiryOpen: true, inquiryPropertyId: propertyId }),

      favorites: [],
      toggleFavorite: (id) =>
        set((state) => ({
          favorites: state.favorites.includes(id)
            ? state.favorites.filter((f) => f !== id)
            : [...state.favorites, id],
        })),
      isFavorite: (id) => get().favorites.includes(id),

      selectedPropertyId: null,
      setSelectedProperty: (id) => set({ selectedPropertyId: id }),

      mobileNavOpen: false,
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),

      adminOpen: false,
      setAdminOpen: (open) => set({ adminOpen: open }),
      adminTab: "listings",
      setAdminTab: (t) => set({ adminTab: t }),

      // ============ Admin auth ============
      isAdmin: false,
      setIsAdmin: (isAdmin) => set({ isAdmin }),

      login: async (password) => {
        try {
          const res = await fetch("/api/admin/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password }),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok || !body.ok) {
            return { ok: false, error: body.error || "Sign in failed." };
          }
          set({ isAdmin: true });
          return { ok: true };
        } catch {
          return { ok: false, error: "Could not reach the server." };
        }
      },

      logout: async () => {
        try {
          await fetch("/api/admin/logout", { method: "POST" });
        } catch {
          // The cookie expires on its own; still leave admin mode locally.
        }
        set({ isAdmin: false, adminOpen: false });
      },

      // ============ Server sync ============
      saveStatus: "idle",
      saveError: null,
      setSaveStatus: (saveStatus, saveError = null) => set({ saveStatus, saveError }),
      saveRequest: 0,
      requestSave: () => set((state) => ({ saveRequest: state.saveRequest + 1 })),
      hydrateSiteData: (data) =>
        set({
          properties: data.properties,
          siteContent: data.siteContent,
          guideTabEnabled: data.guideTabEnabled,
        }),

      // ============ CRUD ============
      addProperty: (p) => {
        if (!isValidState(p.state)) {
          throw new Error(
            `Invalid state "${p.state}". Grace Choi only supports NY and NJ.`
          );
        }
        const id = genId();
        const newProp: PropertyListing = { ...p, id };
        set((state) => ({ properties: [newProp, ...state.properties] }));
        return id;
      },

      updateProperty: (id, patch) => {
        if (patch.state && !isValidState(patch.state)) {
          throw new Error(
            `Invalid state "${patch.state}". Grace Choi only supports NY and NJ.`
          );
        }
        set((state) => ({
          properties: state.properties.map((p) =>
            p.id === id ? { ...p, ...patch } : p
          ),
        }));
      },

      deleteProperty: (id) => {
        set((state) => ({
          properties: state.properties.filter((p) => p.id !== id),
          favorites: state.favorites.filter((f) => f !== id),
          selectedPropertyId:
            state.selectedPropertyId === id ? null : state.selectedPropertyId,
        }));
      },

      removeSampleProperties: () =>
        set((state) => {
          const removed = new Set(
            state.properties.filter((p) => p.sample).map((p) => p.id)
          );
          return {
            properties: state.properties.filter((p) => !p.sample),
            favorites: state.favorites.filter((f) => !removed.has(f)),
          };
        }),

      resetToSeed: () => set({ properties: SEED_PROPERTIES.map((p) => ({ ...p })) }),

      // ============ Site content editing ============
      updateSiteContent: (patch) =>
        set((state) => ({
          siteContent: { ...state.siteContent, ...patch },
        })),

      updateHero: (patch) =>
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            hero: { ...state.siteContent.hero, ...patch },
          },
        })),

      updateStats: (stats) =>
        set((state) => ({
          siteContent: { ...state.siteContent, stats },
        })),

      updateCategories: (categories) =>
        set((state) => ({
          siteContent: { ...state.siteContent, categories },
        })),

      updateWhyUs: (patch) =>
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            whyUs: { ...state.siteContent.whyUs, ...patch },
          },
        })),

      updateWhyUsFeature: (index, patch) =>
        set((state) => {
          const features = [...state.siteContent.whyUs.features];
          if (features[index]) {
            features[index] = { ...features[index], ...patch };
          }
          return {
            siteContent: {
              ...state.siteContent,
              whyUs: { ...state.siteContent.whyUs, features },
            },
          };
        }),

      updateAgentSection: (patch) =>
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            agentSection: { ...state.siteContent.agentSection, ...patch },
          },
        })),

      updateInsights: (patch) =>
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            insights: { ...state.siteContent.insights, ...patch },
          },
        })),

      updateInsightArticle: (id, patch) =>
        set((state) => {
          const articles = state.siteContent.insights.articles.map((a) =>
            a.id === id ? { ...a, ...patch } : a
          );
          return {
            siteContent: {
              ...state.siteContent,
              insights: { ...state.siteContent.insights, articles },
            },
          };
        }),

      updateCta: (patch) =>
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            cta: { ...state.siteContent.cta, ...patch },
          },
        })),

      updateFooter: (patch) =>
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            footer: { ...state.siteContent.footer, ...patch },
          },
        })),

      updateAgent: (id, patch) =>
        set((state) => {
          const agents = state.siteContent.agents.map((a) =>
            a.id === id ? { ...a, ...patch } : a
          );
          return {
            siteContent: { ...state.siteContent, agents },
          };
        }),

      addAgent: (a) => {
        const id = `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const newAgent: Agent = { ...a, id };
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            agents: [...state.siteContent.agents, newAgent],
          },
        }));
        return id;
      },

      deleteAgent: (id) =>
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            agents: state.siteContent.agents.filter((a) => a.id !== id),
          },
          // Reassign properties that referenced this agent to the first remaining agent
          properties: state.properties.map((p) =>
            p.agentId === id
              ? {
                  ...p,
                  agentId: state.siteContent.agents.find((a) => a.id !== id)?.id ?? "",
                }
              : p
          ),
        })),

      // ============ Guide page editing ============
      updateGuide: (slug, patch) =>
        set((state) => ({
          siteContent: {
            ...state.siteContent,
            guides: {
              ...state.siteContent.guides,
              [slug]: { ...state.siteContent.guides[slug], ...patch },
            },
          },
        })),

      updateGuideSection: (slug, sectionId, patch) =>
        set((state) => {
          const guide = state.siteContent.guides[slug];
          if (!guide) return state;
          const sections = guide.sections.map((s) =>
            s.id === sectionId ? { ...s, ...patch } : s
          );
          return {
            siteContent: {
              ...state.siteContent,
              guides: {
                ...state.siteContent.guides,
                [slug]: { ...guide, sections },
              },
            },
          };
        }),

      addGuideSection: (slug, section) =>
        set((state) => {
          const guide = state.siteContent.guides[slug];
          if (!guide) return state;
          const id = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          const newSection: GuideSectionContent = { ...section, id };
          return {
            siteContent: {
              ...state.siteContent,
              guides: {
                ...state.siteContent.guides,
                [slug]: { ...guide, sections: [...guide.sections, newSection] },
              },
            },
          };
        }),

      deleteGuideSection: (slug, sectionId) =>
        set((state) => {
          const guide = state.siteContent.guides[slug];
          if (!guide) return state;
          return {
            siteContent: {
              ...state.siteContent,
              guides: {
                ...state.siteContent.guides,
                [slug]: {
                  ...guide,
                  sections: guide.sections.filter((s) => s.id !== sectionId),
                },
              },
            },
          };
        }),

      resetContentToSeed: () =>
        set({ siteContent: cloneContent(SEED_SITE_CONTENT) }),

      // ============ Search actions ============
      setSearchTab: (t) => set({ searchTab: t }),
      setLocation: (v) => set({ location: v }),
      setPropertyType: (v) => set({ propertyType: v }),
      setPriceRange: (v) => set({ priceRange: v }),
      setListingFilter: (f) => set({ listingFilter: f }),

      applySearch: () => {
        const { searchTab } = get();
        set({ listingFilter: searchTab });
      },

      resetFilters: () =>
        set({
          listingFilter: "all",
          location: "",
          propertyType: "any",
          priceRange: "any",
        }),
    }),
    {
      // Only the visitor's own favorites live in the browser. Listings and
      // site content are stored on the server.
      name: "grace-choi-favorites-v1",
      partialize: (state) => ({ favorites: state.favorites }),
      // Rehydrated after mount (see SiteProviders) so server and client
      // render the same HTML first.
      skipHydration: true,
    }
  )
  );
}

// ------------------------------------------------------------------
// Provider + hook
// ------------------------------------------------------------------
const StoreContext = createContext<SearchStore | null>(null);

// In the browser there is exactly one store; event handlers reach it through
// useSearchStore.getState() without needing a hook.
let clientStore: SearchStore | null = null;

export function SearchStoreProvider({
  initial,
  children,
}: {
  initial: SiteData;
  children: ReactNode;
}) {
  const [store] = useState(() => createSearchStore(initial));
  // Registered before any click can happen; handlers are the only callers.
  useEffect(() => {
    clientStore = store;
    return () => {
      if (clientStore === store) clientStore = null;
    };
  }, [store]);
  return createElement(StoreContext.Provider, { value: store }, children);
}

export function useSearchStoreApi(): SearchStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useSearchStore must be used inside <SearchStoreProvider>");
  return store;
}

const identity = (s: SearchState) => s;

function useBoundStore(): SearchState;
function useBoundStore<T>(selector: (state: SearchState) => T): T;
function useBoundStore<T>(selector?: (state: SearchState) => T) {
  const store = useSearchStoreApi();
  return useStore(store, (selector ?? identity) as (state: SearchState) => T);
}

function requireClientStore(): StoreApi<SearchState> {
  if (!clientStore) {
    throw new Error("useSearchStore.getState() is only available in the browser");
  }
  return clientStore;
}

export const useSearchStore = Object.assign(useBoundStore, {
  getState: () => requireClientStore().getState(),
  setState: (partial: Partial<SearchState>) => requireClientStore().setState(partial),
});

// Re-export for convenience
export type { PropertyListing, SupportedState, SiteContent, Agent, GuidePageContent, GuideSectionContent };
