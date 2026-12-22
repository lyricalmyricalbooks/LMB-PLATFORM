// What the opener's pages know about the shop they are setting up (setup pages redesign, 22 December 2026): its name, its
// address, the website it chose and what it sells. SetupStart fills it once; every page's live preview reads it.
import { createContext, useContext, useSyncExternalStore } from "react";
import type { StarterChoice } from "../lookGallery";
import type { TypeGroupId } from "../../../shared/productTypes";
import type { LeadSide, ShopType } from "../servicesSetup";
import { sellsBooks } from "../sells";

export type OpenerShop = {
  name: string;
  /** The shop's web address, without https://. */
  address: string;
  /** The website chosen in Get started (`firstWeek/start` › `welcome`), or null before it is chosen. */
  look: { theme: string; style?: string | null } | null;
  sells: string | null;
  /** The kinds of things it picked on the first page, for a new product's Kind. */
  groups: TypeGroupId[];
  kind: ShopType;
  lead: LeadSide;
  settings: any;
  books: any[];
  starters?: StarterChoice;
};

export const OpenerShopContext = createContext<OpenerShop | null>(null);
export const useOpenerShop = () => useContext(OpenerShopContext);

// The page's language, shared by every page of the opener that can speak French.
let french: boolean | null = null;
const listeners = new Set<() => void>();
const isFrench = () => (french ??= typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang || navigator.language));
const follow = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useOpenerFrench(): [boolean, () => void, (en: string, fr: string) => string] {
  const fr = useSyncExternalStore(follow, isFrench, isFrench);
  return [fr, () => { french = !fr; listeners.forEach((l) => l()); }, (en, words) => (fr ? words : en)];
}

/** Tests start each case from the browser's own language. */
export function resetOpenerFrench() { french = null; listeners.forEach((l) => l()); }

/** The order a page's receipt, checkout or payout is drawn with: the shop's own first product, or a plain sample. */
export function sampleOrder(shop: OpenerShop | null): { name: string; price: number; own: boolean } {
  const own = shop?.kind === "services" ? null : shop?.books.find((b) => !b.isExample && Number(b.retailPrice) > 0 && String(b.title || "").trim());
  if (own) return { name: String(own.title).trim(), price: Number(own.retailPrice), own: true };
  return { name: shop?.kind === "services" ? "First visit" : sellsBooks(shop?.sells) ? "The Inlet" : "Your first product", price: 24, own: false };
}
