// Asks the shop's own server (functions/oldShopRead.js) to read an old shop's public pages. Admin only; nothing is saved.
//   Books › Import › "From your old shop's address" (plan 23.11): its product list, as a product file.
//   Settings › General › URL redirects › Check your old links (plan 23.8): its page addresses, from its site map,
//   and Bring pages over (plan 23.6): its own pages, rebuilt safely, to save as drafts.
//   Orders › Bring past orders over (plan 23.7): saves past orders as history only; takes a run back (23.15); suggests
//   a rate for other currencies (23.14).
import { auth } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import type { OldShopFile } from "./OldShopAddressForm";
import type { OldPage } from "./oldLinks";

async function ask(action: string, body: Record<string, unknown>): Promise<any> {
  // Development only: the admin fixture's pretend owner (scripts/move-check.mjs). Production builds drop this line.
  const fixtureToken = import.meta.env.DEV ? (globalThis as any).__fixtureIdToken : undefined;
  const idToken = fixtureToken || await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop administrator.");
  let res: Response;
  try {
    res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action, ...body }),
    });
  } catch {
    throw new Error("Couldn't reach the shop's server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `The shop's server answered ${res.status}. Try again in a moment.`);
  return data;
}

const notesOf = (data: any): string[] => (Array.isArray(data?.notes) ? data.notes.map(String) : []);

export async function readOldShopAddress(address: string): Promise<OldShopFile> {
  const data = await ask("readOldShop", { address });
  if (typeof data?.csv !== "string") throw new Error("The shop's server answered without a product list. Try again in a moment.");
  return {
    host: String(data.host || "old shop"), csv: data.csv, notes: notesOf(data),
    ...(typeof data.forSale === "number" ? { forSale: data.forSale } : {}), ...(typeof data.stockShown === "boolean" ? { stockShown: data.stockShown } : {}),
  };
}

export interface OldLinksAnswer { host: string; paths: string[]; notes: string[] }

export async function readOldLinks(address: string): Promise<OldLinksAnswer> {
  const data = await ask("readOldLinks", { address });
  if (!Array.isArray(data?.paths)) throw new Error("The shop's server answered without a list of pages. Try again in a moment.");
  return { host: String(data.host || "old shop"), paths: data.paths.map(String), notes: notesOf(data) };
}

export interface OldPagesAnswer { host: string; pages: OldPage[]; skipped: { path: string; reason: string }[] }

/** Settings › General › URL redirects › Bring pages over (plan 23.6): the old shop's own pages at `paths`, rebuilt safely. */
export async function readOldPages(address: string, paths: string[]): Promise<OldPagesAnswer> {
  const data = await ask("readOldPages", { address, paths });
  if (!Array.isArray(data?.pages)) throw new Error("The shop's server answered without any pages. Try again in a moment.");
  return { host: String(data.host || "old shop"), pages: data.pages, skipped: Array.isArray(data.skipped) ? data.skipped : [] };
}

/**
 * Orders › Bring past orders over (plan 23.7): one batch of past orders, saved by the server as history only. `batch`
 * names the whole run, so it can be taken back at once (plan 23.15).
 */
export async function importPastOrders(orders: unknown[], batch?: string, { rerate = false }: { rerate?: boolean } = {}): Promise<{ added: number; rerated: number; skipped: { oldRef: string; reason: string }[] }> {
  // `rerate` (plan 23.23): orders sold in another currency that are already here take the new rate instead.
  const data = await ask("importPastOrders", { orders, ...(batch ? { batch } : {}), ...(rerate ? { rerate: true } : {}) });
  return { added: Number(data?.added) || 0, rerated: Number(data?.rerated) || 0, skipped: Array.isArray(data?.skipped) ? data.skipped : [] };
}

/** A new rate for one past order sold in another currency (plan 23.34). Answers its new Canadian-dollar total. */
export async function ratePastOrder(orderId: string, rate: number): Promise<{ changed: boolean; total: number }> {
  const data = await ask("ratePastOrder", { orderId, rate });
  return { changed: data?.changed === true, total: Number(data?.total) || 0 };
}

/** Takes one run of Bring past orders over back (plan 23.15): asks until every order it added is gone. */
export async function removePastOrders(batch: string): Promise<number> {
  let removed = 0;
  for (let round = 0; round < 50; round += 1) {
    const data = await ask("removePastOrders", { batch });
    removed += Number(data?.removed) || 0;
    if (!data?.more) break;
  }
  return removed;
}

/** The Bank of Canada's average rate for each currency over these dates (plan 23.14), as a suggestion. */
export async function suggestedRates(currencies: string[], from: string, to: string): Promise<Record<string, number>> {
  const data = await ask("exchangeRates", { currencies, from, to });
  const rates: Record<string, number> = {};
  for (const [c, r] of Object.entries(data?.rates || {})) if (typeof r === "number" && r > 0) rates[c] = r;
  return rates;
}

export type SocialCheck = "ok" | "missing" | "unknown";

/** Settings › Social media › Check my links (functions/socialCheck.js): whether each account still has a page. */
export async function checkSocialLinks(links: Record<string, string>): Promise<Record<string, SocialCheck>> {
  const data = await ask("checkSocialLinks", { links });
  return data?.results && typeof data.results === "object" ? data.results : {};
}

// ── The bring-over page (move/): everything an address can tell us, a big catalog in parts ──

/** A category as the old shop groups its products; `products` are the products' old addresses. */
export interface OldGroup { name: string; products: string[] }
export interface OldShopPart {
  host: string; csv: string; notes: string[]; groups: OldGroup[]; stockShown: boolean; next: string;
  /** How many are in this part, and in the whole shop (0 when it doesn't say). */
  products: number; of: number;
  /** The currency its prices are in, or "" when it doesn't say. */
  currency: string;
}

/** One part of the old shop's products, about 1,000; ask again with `next` until it is "". */
export async function readOldShopPart(address: string, cursor = ""): Promise<OldShopPart> {
  const data = await ask("readOldShop", { address, parts: true, ...(cursor ? { cursor } : {}) });
  if (typeof data?.csv !== "string") throw new Error("The shop's server answered without a product list. Try again in a moment.");
  return {
    host: String(data.host || "old shop"), csv: data.csv, notes: notesOf(data), stockShown: data.stockShown === true, next: typeof data.next === "string" ? data.next : "",
    products: Number(data.products) || 0, of: Number(data.of) || 0, currency: /^[A-Z]{3}$/.test(String(data.currency ?? "")) ? data.currency : "",
    groups: (Array.isArray(data.groups) ? data.groups : []).filter((g: any) => g?.name && Array.isArray(g.products)).map((g: any) => ({ name: String(g.name), products: g.products.map(String) })),
  };
}

/** A page of the old shop that is really a shelf of products ("Kitchen"), with the page as it would be if none of them came. */
export interface OldShelf extends OldPage { name: string; products: string[] }

/** Up to twenty of the old shop's pages, the ones that are shelves of products apart. */
export async function readOldPagesAndShelves(address: string, paths: string[]): Promise<{ pages: OldPage[]; shelves: OldShelf[] }> {
  const data = await ask("readOldPages", { address, paths, shelves: true });
  return {
    pages: Array.isArray(data?.pages) ? data.pages : [],
    shelves: (Array.isArray(data?.shelves) ? data.shelves : []).filter((s: any) => s?.path && s.name && Array.isArray(s.products)),
  };
}

export interface OldService { name: string; minutes: number; price: string; description: string; group: string }
export interface OldDetails { host: string; name: string; about: string; logo: string; email: string; phone: string; social: Record<string, string>; feeds: string[]; services: OldService[] }

export async function readOldDetails(address: string): Promise<OldDetails> {
  const d = await ask("readOldDetails", { address });
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    host: text(d?.host), name: text(d?.name), about: text(d?.about), logo: text(d?.logo), email: text(d?.email), phone: text(d?.phone),
    social: d?.social && typeof d.social === "object" ? d.social : {}, feeds: Array.isArray(d?.feeds) ? d.feeds.map(String) : [], services: Array.isArray(d?.services) ? d.services : [],
  };
}

export interface OldCollection { name: string; slug: string; description: string; photo: string; oldPath: string; products: string[] }

export async function readOldCollections(address: string): Promise<OldCollection[]> {
  const data = await ask("readOldCollections", { address });
  return Array.isArray(data?.collections) ? data.collections : [];
}

export interface OldPost { title: string; slug: string; html: string; excerpt: string; cover: string; tags: string[]; date: string; oldPath: string }

export async function readOldPosts(address: string, blogs: string[], feeds: string[]): Promise<OldPost[]> {
  const data = await ask("readOldPosts", { address, blogs, feeds });
  return Array.isArray(data?.posts) ? data.posts : [];
}

/** The old shop's logo and collection photos copied into this shop's own files: old address → new; one that couldn't be read is missing. */
export async function copyOldPictures(urls: string[]): Promise<Record<string, string>> {
  const data = await ask("copyOldPictures", { urls });
  return data?.copies && typeof data.copies === "object" ? data.copies : {};
}
