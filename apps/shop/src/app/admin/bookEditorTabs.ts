// Product Editor workspace sub-tabs (Round 3): groups the Details page into calm, scannable views
// without hiding any fields from power users ("All sections") or losing mounted form state.

export type DetailsSubTab = "basics" | "pricing" | "shipping" | "more" | "all";

export const DETAILS_SUBTABS: ReadonlyArray<{ id: DetailsSubTab; label: string }> = [
  { id: "basics", label: "Basics & photos" },
  { id: "pricing", label: "Pricing & stock" },
  { id: "shipping", label: "Shipping & delivery" },
  { id: "more", label: "Search & extras" },
  { id: "all", label: "All sections" },
];

export const FOCUS_PREF_KEY = "colophon.bookEditor.focusEssentials";

export function readFocusPref(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(FOCUS_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeFocusPref(on: boolean): void {
  try {
    if (typeof localStorage !== "undefined") {
      if (on) localStorage.setItem(FOCUS_PREF_KEY, "1");
      else localStorage.removeItem(FOCUS_PREF_KEY);
    }
  } catch {
    // Best effort: storage may be disabled in private windows.
  }
}

const SECTION_TO_SUBTAB: Record<string, DetailsSubTab> = {
  media: "basics",
  details: "basics",
  description: "basics",
  about: "basics",
  wall: "basics",
  price: "pricing",
  pricing: "pricing",
  sale: "pricing",
  editions: "pricing",
  options: "pricing",
  stock: "pricing",
  "stock-level": "pricing",
  boxset: "pricing",
  addons: "pricing",
  publishing: "shipping",
  customs: "shipping",
  coming: "shipping",
  preorder: "shipping",
  shipping: "shipping",
  digital: "shipping",
  rows: "more",
  more: "more",
  seo: "more",
  report: "more",
};

const BOOKTAB_TO_SUBTAB: Record<string, DetailsSubTab> = {
  details: "basics",
  media: "basics",
  pricing: "pricing",
  editions: "pricing",
  inventory: "shipping",
  addons: "pricing",
  boxset: "pricing",
  more: "more",
  seo: "more",
};

const FIELD_TO_SUBTAB: Record<string, DetailsSubTab> = {
  title: "basics",
  author: "basics",
  description: "basics",
  retailPrice: "pricing",
  salePrice: "pricing",
  costPrice: "pricing",
  stockLevel: "pricing",
  sku: "shipping",
  isbn: "shipping",
  weight: "shipping",
  slug: "more",
};

export function subTabForSection(id: string): DetailsSubTab {
  return SECTION_TO_SUBTAB[id] || "basics";
}

export function subTabForBookTab(tab: string, field?: string): DetailsSubTab {
  if (field && FIELD_TO_SUBTAB[field]) return FIELD_TO_SUBTAB[field];
  return BOOKTAB_TO_SUBTAB[tab] || "basics";
}
