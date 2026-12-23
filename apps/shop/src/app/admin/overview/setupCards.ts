// Home while a shop is being set up (new path to creating a shop, 23 December 2026, Julian's approved design): a few cards
// in any order, each done when the shop really has the thing, and one bar to open it. Pure: what every card says, which is
// next, what still stops the shop opening. SetupHome.tsx draws it; SetupStart.tsx opens each card's page.
import { firstWeekSteps, openBlockers, shopIsOpen, type FirstWeekDoc, type FirstWeekFacts } from "../firstWeek";
import { HOME_SIGN } from "../moneySign";
import { bookable, hasHours, leadSideOf, shopKindOf } from "../servicesSetup";
import { currentSells } from "../sells";
import { wordsFor } from "../../../shared/shopSells";
import { isFirstOrderCandidate } from "./firstOrder";
import { ownDomain } from "./publicAddress";

export type SetupTileId = "website" | "product" | "service" | "pay" | "delivery" | "hours" | "address";

export type SetupTile = {
  id: SetupTileId;
  done: boolean;
  title: string;
  /** What it takes, or the fact once done ("Speckled mug, $32"). */
  note: string;
  /** The owner's own photo, once there is one. */
  photo?: string;
  /** The shop can't open without it. */
  needed: boolean;
};

export type SetupFacts = FirstWeekFacts & { shippingProfiles?: any[] | null };

const money = (n: number) => `${HOME_SIGN}${Number.isInteger(n) ? n : n.toFixed(2)}`;
const at = (doc: FirstWeekDoc, key: string) => !!doc.done?.[key];
const isLive = (b: any) => (b.status || "published") === "published";

/** The owner's own products, never the examples. */
export const ownProducts = (books: any[] | null | undefined) => (books || []).filter((b) => !b.isExample);

/** "From $6.50, free over $75": the cheapest price at home and where delivery becomes free (pure). */
export function deliveryFact(profiles: any[] | null | undefined): string {
  const profile = (profiles || []).find((p) => p?.zones?.length);
  const rates = (profile?.zones?.[0]?.rates || []).filter((r: any) => r.enabled !== false && r.type !== "pickup" && Number(r.base) >= 0);
  if (!rates.length) return "Your prices are set";
  const least = Math.min(...rates.map((r: any) => Number(r.base)));
  const free = Math.min(...rates.map((r: any) => Number(r.freeOver)).filter((n: number) => n > 0), Number(profile.freeShippingOver) > 0 ? Number(profile.freeShippingOver) : Infinity);
  if (least === 0) return "Free delivery";
  return `From ${money(least)}${Number.isFinite(free) ? `, free over ${money(free)}` : ""}`;
}

/** Whether the board is this shop's Home: a private shop with setup answers, not put away, with no real order of its own yet.
 * Past orders brought over from an old shop and sandbox payments are not a first sale, so they never take the cards away. */
export function setupBoardShows(doc: FirstWeekDoc | null, settings: any, orders: any[] | null | undefined): boolean {
  return !!doc && doc.plan !== "stockroom" && !doc.hiddenAt && !!settings && !shopIsOpen(settings) && !(orders || []).some(isFirstOrderCandidate);
}

/** Every card, in the order they are suggested. */
export function setupTiles(doc: FirstWeekDoc, facts: SetupFacts, lookName = ""): SetupTile[] {
  const kind = shopKindOf(doc), productsFirst = kind !== "services" && (kind === "products" || leadSideOf(doc) === "products");
  const w = wordsFor(currentSells(doc));
  const step = (id: string) => firstWeekSteps(doc, facts).find((s) => s.id === id)?.done === true;
  const check = (id: string) => facts.readiness?.find((r) => r.id === id);
  const { settings, bookings } = facts;

  const website = (): SetupTile => {
    const chosen = (!!doc.welcome && !doc.welcome.skipped) || !!settings?.design?.themeBase?.id;
    return { id: "website", done: chosen, needed: true, title: chosen ? "Your website" : "Choose your website", note: chosen ? lookName || "Chosen" : "You can change it any time." };
  };
  const product = (): SetupTile => {
    const own = ownProducts(facts.books), live = own.filter(isLive), first = live[0];
    const base = { id: "product" as const, needed: true };
    if (!own.length) return { ...base, done: false, title: w("Add your first book"), note: "A photo, a name and a price." };
    if (!first) return { ...base, done: false, title: w(own.length === 1 ? "Publish your book" : "Publish your books"), note: `${own.length} waiting as ${own.length === 1 ? "a draft" : "drafts"}.` };
    const photo = first.photoUrl || first.photos?.[0]?.url || first.coverImage || "";
    const price = Number(first.retailPrice) > 0 ? `, ${money(Number(first.retailPrice))}` : "";
    return { ...base, done: true, title: w(live.length === 1 ? "First book" : "Books"), note: live.length === 1 ? `${first.title || "Untitled"}${price}` : `${live.length} in your shop`, ...(photo ? { photo } : {}) };
  };
  const service = (): SetupTile => {
    const list = bookable(bookings), first: any = list[0];
    const base = { id: "service" as const, needed: kind === "services" };
    if (!first) return { ...base, done: false, title: "Add your first service", note: "A photo, a name and a price." };
    const price = first.payment === "free" ? ", free" : first.priceMinor > 0 ? `, ${money(first.priceMinor / 100)}` : "";
    return { ...base, done: true, title: list.length === 1 ? "First service" : "Services", note: list.length === 1 ? `${first.name}${price}` : `${list.length} to book`, ...(first.photo ? { photo: first.photo } : {}) };
  };
  const pay = (): SetupTile => {
    const base = { id: "pay" as const, needed: true };
    if (step("payments")) return { ...base, done: true, title: "Payments", note: facts.platform ? `${facts.platform === "square" ? "Square" : "Stripe"}, to your own bank` : "Ready to take cards" };
    // Taking cards but not paying out yet: the shop may open, and the card says there is a little left.
    const card = check("card-account");
    if (card?.status === "warn" && !/checked/.test(card.label)) return { ...base, done: false, title: "Finish getting paid", note: "Cards work. A few details left for your payouts." };
    return { ...base, done: false, title: "Get paid", note: "About 5 minutes, with your bank details." };
  };
  const delivery = (): SetupTile => {
    const set = !!facts.shippingProfiles?.length || check("shipping")?.status === "ok";
    return { id: "delivery", needed: false, done: set, title: set ? "Delivery" : "Check your delivery prices", note: set ? deliveryFact(facts.shippingProfiles) : "Filled in with usual prices." };
  };
  const hours = (): SetupTile => {
    const set = hasHours(bookings) && bookings?.settings?.live === true, days = (bookings?.settings?.hours || []).filter((d: any) => d?.length).length;
    return { id: "hours", needed: kind === "services", done: set, title: set ? "Bookings" : "Set when people can book", note: set ? (days === 7 ? "Every day" : `${days} ${days === 1 ? "day" : "days"} a week`) : "Your days, hours and place." };
  };
  const address = (): SetupTile => {
    const own = ownDomain(settings), set = !!own || at(doc, "address");
    return { id: "address", needed: false, done: set, title: set ? "Web address" : "Get your web address", note: set ? own || "The free one" : "Your own, or a new one." };
  };

  if (kind === "products") return [website(), product(), pay(), delivery(), address()];
  if (kind === "services") return [website(), service(), pay(), hours(), address()];
  return productsFirst ? [website(), product(), service(), pay(), delivery(), hours(), address()] : [website(), service(), product(), pay(), hours(), delivery(), address()];
}

/** The checks that belong to each card: only a check that would stop a sale keeps a card in the way of opening. */
const CHECKS: Partial<Record<SetupTileId, string[]>> = { product: ["books"], service: ["services"], pay: ["payments", "card-account", "stripe-secret"], hours: ["booking-hours", "booking-page"] };

/** The cards the shop still can't open without. */
export function setupNeeds(tiles: SetupTile[], readiness: FirstWeekFacts["readiness"]): SetupTile[] {
  return tiles.filter((t) => {
    if (!t.needed || t.done) return false;
    const ids = CHECKS[t.id];
    return !ids || !readiness || readiness.some((r) => ids.includes(r.id) && r.status === "block");
  });
}

/** The card shown as next: the first not done, once the shop still needs something. */
export const nextTile = (tiles: SetupTile[], needs: SetupTile[]): SetupTileId | null => (needs.length ? needs[0].id : null);

/** Everything else that stops a sale (policies, the address on emails, a delivery price…), handled when they press Open. */
export function otherBlockers(readiness: FirstWeekFacts["readiness"]) {
  const covered = new Set(Object.values(CHECKS).flat());
  return openBlockers(readiness).filter((b) => !covered.has(b.id));
}

const JUST: Record<SetupTileId, string> = {
  website: "Your website is chosen", product: "Your first product is in", service: "Your first service is in", pay: "You can take payments",
  delivery: "Delivery is set", hours: "People can book you", address: "Your address is ready",
};
const COUNT = ["", "One more thing", "Two more things", "Three things", "Four things"];

/** The page's heading and the line under it. */
export function setupHead({ tiles, needs, name, just }: { tiles: SetupTile[]; needs: SetupTile[]; name: string; just?: SetupTileId | null }): { title: string; sub: string } {
  const done = tiles.filter((t) => t.done).length, all = done === tiles.length;
  const ready = !needs.length;
  const sub = ready ? (all ? "Open it whenever you like." : "Open now, or finish the rest first.") : done ? `${COUNT[needs.length] || `${needs.length} things`} before you can open.` : "Start anywhere. Everything saves as you go.";
  if (ready) return { title: `${name || "Your shop"} is ready to open`, sub };
  if (just && tiles.some((t) => t.id === just && t.done)) return { title: `${JUST[just]}. What's next?`, sub };
  if (done > 0) return { title: name ? `Welcome back to ${name}` : "Welcome back", sub };
  return { title: name ? `Let's get ${name} open` : "Let's get your shop open", sub };
}
