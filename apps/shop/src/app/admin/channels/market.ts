// Marketplaces under Channels (ads and channels plan, stage 4): places where the sale itself happens. The shapes the
// server answers with (functions/marketplaceLink.js) and the small rules of the page. Pure and tested.
import type { BrandId } from "../../components/brand/BrandLogo";
import { preorderActive } from "../../../shared/preorder";
import { isGiftCardProduct } from "../../../shared/promotions";
import { soldAmount } from "../../../shared/soldByAmount";
import { priceInfo, publicationState } from "../catalogList";
import { isDigitalBook } from "../overview/overviewInsights";
import type { BoardTone } from "../riso/board";
import type { SocialNetwork } from "../socialChannels";
import { MARKET_IDS, type MarketId } from "./placeIds";

export type { MarketId };
export type Market = { id: MarketId; name: string; logos: BrandId[]; tone: BoardTone; does: string; network: SocialNetwork; /** Whose orders these are, as `referralSource` stores them. */ sources: string[]; /** One page there for each product, shared by everyone who sells it: the owner picks the page. */ byPage?: boolean; /** What the owner signs in to, when it isn't just an account. */ account?: string };
const MARKETS_BY_ID: Record<MarketId, Omit<Market, "id">> = {
  ebay: { name: "eBay", logos: ["ebay"], tone: "lilac", does: "List products there, pack the orders here", network: "ebay", sources: ["ebay", "ebay com", "ebay ca"] },
  // No logo on purpose: Amazon lets nobody show its mark without asking (shared/brand-logos/README.md). MarketLogo draws a plain tile.
  amazon: { name: "Amazon", logos: [], tone: "apricot", does: "Sell on Amazon's own product pages, pack the orders here", network: "amazon", sources: ["amazon", "amazon com", "amazon ca"], byPage: true, account: "Amazon seller account, on the Professional plan" },
};
export const MARKETS: Market[] = MARKET_IDS.map((id) => ({ id, ...MARKETS_BY_ID[id] }));
export const marketById = (id: string | undefined): Market | undefined => MARKETS.find((m) => m.id === id);

export type Listing = {
  productId: string; place: MarketId; title: string; state: "on" | "listing" | "failed" | "ended"; url: string | null; problem: string | null;
  condition: "new" | "used"; categoryId: string; categoryName: string; details: Record<string, string[]>;
  lines: { variantId: string; price: number; quantity: number; page?: string }[]; listedAt: string | null; changedAt: string | null;
};
export type MarketStatus = { enabled: boolean; places: { place: MarketId; name: string; markup: number; problem: string | null; checkedAt: string | null; untold: number }[]; listings: Listing[] };
export type PolicyKind = "shipping" | "returns" | "payment";
export type MarketReady = { state: string; words?: string; link?: string; addLink?: string; policies?: Record<PolicyKind, { id: string; name: string }[]>; currency?: string };
export type Ask = { name: string; own: boolean; values: string[]; value: string };
export type Prepared = { categories: { id: string; name: string; path: string }[]; categoryId: string; asks: Ask[]; title: string; photos: number; lines: { variantId: string; name: string; price: number; quantity: number }[] };

/** A product page at a marketplace, and what each choice of a product found there (functions/marketplaceLink.js `pagesFor`). */
export type SoldPage = { page: string; title: string; by: string; photo: string; link: string };
export type PageChoice = { variantId: string; name: string; price: number; quantity: number; page: string; /** Its barcode matched, or it is on that page already. */ sure: boolean; pages: SoldPage[] };
export type PreparedPages = { byPage: true; title: string; addLink: string; closed: Record<string, { ask: boolean; said: string; link: string }>; choices: PageChoice[] };
/** Two choices on one page would sell the same thing twice: the later one's name, or "". */
export function samePage(choices: Pick<PageChoice, "variantId" | "name">[], picked: Record<string, string>): string {
  const seen = new Set<string>();
  for (const c of choices) { const p = picked[c.variantId]; if (!p) continue; if (seen.has(p)) return c.name; seen.add(p); }
  return "";
}

/** What the most a marketplace can add to a price is, as the server has it (functions/marketplaceCatalog.js MAX_MARKUP). */
export const MAX_MARKUP = 200;
export const priceThere = (price: number, markup: number) => Math.round(price * (100 + markup)) / 100;

const sold = (book: any) => (Array.isArray(book?.variants) ? book.variants : []).filter((v: any) => v?.id && v.notMade !== true);
/** Why a product can't go there, or "". The server decides (functions/marketplaceCatalog.js `whyNot`); this says it before asking. */
export function notThere(book: any): string {
  if (isGiftCardProduct(book)) return "Gift cards are only sold on your website";
  if (book?.isExample === true) return "It's an example product";
  if (preorderActive(book)) return "It's a pre-order";
  if (publicationState(book) !== "published") return "It isn't for sale on your website";
  if (soldAmount(book)) return "It's sold by length or weight";
  const choices = sold(book);
  if (book.kind === "ebook" || (choices.length ? choices.every((v: any) => v.digital === true || v.isDigital === true) : isDigitalBook(book))) return "It's a download";
  if (!(priceInfo(book).price > 0)) return "It has no price";
  return "";
}

/** The listing's prices and copies in one line each: "$22.40", "from $18.00"; how many are left there. */
export function listingFigures(l: Pick<Listing, "lines">): { price: number; from: boolean; left: number } {
  const prices = l.lines.map((x) => x.price);
  return { price: prices.length ? Math.min(...prices) : 0, from: new Set(prices).size > 1, left: l.lines.reduce((n, x) => n + x.quantity, 0) };
}

/** The details still to fill in, by name. */
export const missingDetails = (asks: Ask[], details: Record<string, string>): string[] => asks.filter((a) => !String(details[a.name] ?? "").trim()).map((a) => a.name);
/** What the form starts with: what was typed or saved before, else what the shop already knows. */
export const startDetails = (asks: Ask[], kept: Record<string, string | string[]> = {}): Record<string, string> => Object.fromEntries(asks.map((a) => {
  const before = [kept[a.name] ?? ""].flat()[0];
  return [a.name, before && (a.own || a.values.includes(before)) ? before : a.value];
}));

/** Orders sold there that still have to be packed. */
export const toPack = (orders: any[], id: MarketId): any[] => orders.filter((o) => o?.marketplace?.place === id && o.paymentStatus === "paid" && o.status === "open" && !["shipped", "out_for_delivery", "delivered"].includes(o.fulfillmentStatus));
