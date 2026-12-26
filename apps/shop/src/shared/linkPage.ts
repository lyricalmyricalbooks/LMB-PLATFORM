// The link page (/links): one page for the shop's Instagram or TikTok bio (plan of 25 December 2026). The owner builds it at
// Marketing › Links; it is kept in settings/website `linkPage`, written only by adminApi.saveLinkPage. A card holds the
// owner's words and picks, never a price, a time or a stock count: the page reads those from the shop each time it opens.
// Shops that used the older bookings-only page keep it until they save here (`linkPageFrom`, from bookingSettings `links`).
import { campaignPath } from "./campaignLinks";

export const LINK_CARD_KINDS = ["top", "products", "services", "events", "classes", "signup", "link", "gifts", "social", "hours", "text"] as const;
export type LinkCardKind = (typeof LINK_CARD_KINDS)[number];
export const LINK_LAYOUTS = ["list", "tiles", "photo"] as const;
export type LinkLayout = (typeof LINK_LAYOUTS)[number];

export type LinkCard = {
  id: string; kind: LinkCardKind;
  /** The owner's own words; blank uses the website's words for that kind, which follow the shopper's language. */
  title: string; note: string;
  photo: string;
  /** Where it leads: a page of the shop ("/products/mug") or another website (https). */
  to: string;
  /** The words on the big card's button. */
  button: string;
  /** "Hours and place": the address people can get directions to. */
  address: string;
  /** Products, services, events or classes picked by hand, in order; none picked = the newest products, the first services, what is on next. */
  items: string[];
  /** The first and last day it shows, on the shop's calendar ("2026-12-27"); "" = no start, no end. */
  from: string; until: string;
  off: boolean;
};
export type LinkPage = { on: boolean; intro: string; photo: string; layout: LinkLayout; cards: LinkCard[] };

export const MAX_LINK_CARDS = 24;
/** Taps thin out after this many, so the editor says so once. */
export const EASY_LINK_CARDS = 7;
export const MAX_CARD_ITEMS = 12;
export const LINK_WORDS = { intro: 200, title: 60, note: 200, button: 24, address: 200 } as const;
/** How many show when the owner picked none. */
export const NEWEST_PRODUCTS = 4;
export const FIRST_SERVICES = 6;
export const NEXT_DATES = 4;

const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const lines = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "");

/** A card's address made safe: a page inside the shop, a secure website, an email or a phone number; "" for anything else. */
export function linkCardTo(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw || raw.length > 400) return "";
  if (raw.startsWith("/")) return campaignPath(raw);
  if (/^mailto:[^\s@?]+@[^\s@?]+\.[^\s@?]+$/i.test(raw) || /^tel:\+?[\d\s().-]{5,24}$/i.test(raw)) return raw;
  try {
    const url = new URL(raw);
    // No user name or password in front of the address: that is how a scam link looks like somebody else's.
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

/** What the owner typed or pasted, as an address `linkCardTo` accepts: "marlowe.com" gets its https, the shop's own address loses its front. */
export function readLinkInput(typed: string, siteUrl: string): string {
  const raw = typed.trim();
  if (!raw) return "";
  const site = siteUrl.replace(/\/+$/, "");
  if (site && (raw === site || raw.startsWith(`${site}/`))) return linkCardTo(raw.slice(site.length) || "/");
  if (/^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/.test(raw)) return linkCardTo(`mailto:${raw}`);
  if (/^\+?[\d\s().-]{7,24}$/.test(raw)) return linkCardTo(`tel:${raw}`);
  if (/^http:\/\//i.test(raw)) return linkCardTo(raw.replace(/^http:/i, "https:"));
  return linkCardTo(/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("/") ? raw : `https://${raw}`);
}

const photo = (v: unknown) => { const url = line(v, 2000); return /^(https:\/\/|\/(?!\/))/.test(url) ? url : ""; };

const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : "");

/** Whether a card's days have come, are now, or are over. `today` is the shop's own day; both days count. */
export const cardDays = (card: Pick<LinkCard, "from" | "until">, today: string): "soon" | "now" | "over" =>
  card.until && today > card.until ? "over" : card.from && today < card.from ? "soon" : "now";

/** The event a card opens ("/events?event=…"), or "". */
export const linkedEventId = (to: string): string => {
  const [path, query = ""] = to.split("#")[0].split("?");
  return path === "/events" ? new URLSearchParams(query).get("event") || "" : "";
};

/** One saved card, cleaned; null when it isn't one. */
export function linkCard(raw: any, index = 0): LinkCard | null {
  if (!raw || typeof raw !== "object" || !LINK_CARD_KINDS.includes(raw.kind)) return null;
  const id = typeof raw.id === "string" && /^[\w-]{1,40}$/.test(raw.id) ? raw.id : `card-${index + 1}`;
  return {
    id, kind: raw.kind, title: line(raw.title, LINK_WORDS.title), note: lines(raw.note, LINK_WORDS.note), photo: photo(raw.photo), to: linkCardTo(raw.to),
    button: line(raw.button, LINK_WORDS.button), address: line(raw.address, LINK_WORDS.address),
    items: [...new Set((Array.isArray(raw.items) ? raw.items : []).filter((i: unknown): i is string => typeof i === "string" && !!i && i.length <= 120))].slice(0, MAX_CARD_ITEMS) as string[],
    from: day(raw.from), until: day(raw.until),
    off: raw.off === true,
  };
}

/** The saved page, cleaned: what the admin saves and the website draws. */
export function cleanLinkPage(raw: any): LinkPage {
  const r = raw && typeof raw === "object" ? raw : {};
  const cards: LinkCard[] = [], seen = new Set<string>();
  for (const [i, one] of (Array.isArray(r.cards) ? r.cards : []).entries()) {
    const card = linkCard(one, i);
    if (!card || cards.length >= MAX_LINK_CARDS) continue;
    while (seen.has(card.id)) card.id = `${card.id.slice(0, 36)}-${cards.length + 1}`;
    seen.add(card.id);
    cards.push(card);
  }
  return { on: r.on === true, intro: line(r.intro, LINK_WORDS.intro), photo: photo(r.photo), layout: LINK_LAYOUTS.includes(r.layout) ? r.layout : "list", cards };
}

/** A new, empty card. */
export const newLinkCard = (kind: LinkCardKind, taken: Iterable<string> = [], more: Partial<LinkCard> = {}): LinkCard => {
  const used = new Set(taken);
  let n = 1;
  while (used.has(`${kind}-${n}`)) n += 1;
  return { id: `${kind}-${n}`, kind, title: "", note: "", photo: "", to: "", button: "", address: "", items: [], from: "", until: "", off: false, ...more };
};

/** The page a shop starts with: its own products and services, ready to turn on. */
export function starterLinkPage({ products, services, events, classes, signup, top = "", intro = "" }: { products?: boolean; services?: boolean; events?: boolean; classes?: boolean; signup?: boolean; /** The newest product with a photo, for the big card. */ top?: string; /** The shop's own line about itself. */ intro?: string }): LinkPage {
  const kinds: LinkCardKind[] = [...(top ? ["top" as const] : []), ...(services ? ["services" as const] : []), ...(classes ? ["classes" as const] : []), ...(events ? ["events" as const] : []), ...(products ? ["products" as const] : []), "gifts", "link", ...(signup ? ["signup" as const] : []), "social", ...(services ? ["hours" as const] : [])];
  return { on: false, intro: line(intro, LINK_WORDS.intro), photo: "", layout: "list", cards: kinds.map((kind) => newLinkCard(kind, [], kind === "link" ? { to: "/" } : kind === "top" ? { to: top } : {})) };
}

type OldLinks = { bio?: string; featuredServiceIds?: string[]; showShop?: boolean; showGiftCards?: boolean; showMemberships?: boolean; showHours?: boolean; customLinks?: { label: string; url: string }[] };

/** The older bookings page, card for card: it was on for every shop that takes bookings, so it stays on. */
export function linkPageFrom(old: OldLinks | null | undefined): LinkPage {
  const o = old || {};
  const gifts = [...(o.showGiftCards === false ? [] : ["gifts"]), ...(o.showMemberships === false ? [] : ["memberships"])];
  return cleanLinkPage({
    on: true, intro: o.bio, layout: "list",
    cards: [
      newLinkCard("services", [], { items: o.featuredServiceIds || [] }),
      ...(o.showShop === false ? [] : [newLinkCard("link", [], { to: "/" })]),
      ...(gifts.length ? [newLinkCard("gifts", [], { items: gifts.length === 2 ? [] : gifts })] : []),
      ...(o.customLinks || []).map((l, i) => newLinkCard("link", [], { id: `own-${i + 1}`, title: l.label, to: l.url })),
      ...(o.showHours === false ? [] : [newLinkCard("hours")]),
    ],
  });
}

/**
 * What /links does: the owner's page once saved; before that the older bookings page for a shop that takes bookings
 * (`old` = its settings, undefined while they load); otherwise null, and the visitor goes to the shop's front page.
 */
export function linkPageShown(settings: any, old: OldLinks | null | undefined): LinkPage | "loading" | null {
  if (settings?.linkPage && typeof settings.linkPage === "object") {
    const page = cleanLinkPage(settings.linkPage);
    return page.on ? page : null;
  }
  if (settings?.bookingsLive !== true) return null;
  return old === undefined ? "loading" : linkPageFrom(old);
}

/** Whether /links shows a page at all, before anything is asked of the server. */
export const linkPageLive = (settings: any): boolean => linkPageShown(settings, undefined) !== null;

/** The last day this page still reads the same, when a card's own days or a dated line end it ("" = nothing ends it). A copy
 *  drawn ahead carries it (`data-links-until`), and the front door stops handing the copy out once that day is over. */
export function linkPageUntil(cards: Pick<LinkCard, "from" | "until" | "off">[], today: string, dated: string[] = []): string {
  const before = (at: string) => new Date(Date.parse(at) - 86400000).toISOString().slice(0, 10);
  const ends = cards.filter((card) => !card.off).flatMap((card) => (cardDays(card, today) === "soon" ? [before(card.from)] : cardDays(card, today) === "now" && card.until ? [card.until] : []));
  return [...ends, ...dated.filter((at) => at >= today)].sort()[0] || "";
}

// ── What it brought in (functions/linkPageStats.js counts, admin/linkPageResults.ts adds the orders) ─────────────────

/** Where somebody opened the page from. Anything else is "other"; no answer is "direct" (many apps don't say). */
export const LINK_PLACES = { instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", youtube: "YouTube", pinterest: "Pinterest", threads: "Threads", x: "X", google: "Google", qr: "QR code", email: "Email", other: "Somewhere else", direct: "Couldn't tell" } as const;
export type LinkPlace = keyof typeof LINK_PLACES;
const PLACE_WORDS: [LinkPlace, RegExp][] = [
  ["threads", /threads/], ["instagram", /instagram|^ig$/], ["tiktok", /tiktok/], ["facebook", /facebook|^fb$|messenger/], ["youtube", /youtube|youtu\.be/], ["pinterest", /pinterest|pin\.it/],
  ["x", /^x$|twitter|^x\.com$|^t\.co$/], ["google", /google/], ["qr", /^qr$/], ["email", /mail|newsletter/],
];
/** A tag, a referring site or a saved source, as one of the places above. */
export function linkPlace(said: unknown): LinkPlace {
  const word = typeof said === "string" ? said.trim().toLowerCase().slice(0, 200) : "";
  if (!word || word === "direct" || word === "link_page") return "direct";
  return PLACE_WORDS.find(([, is]) => is.test(word))?.[0] || "other";
}
/** The page's results cover this many days, today included. */
export const LINK_RESULT_DAYS = 28;
export const isLinkCardId = (id: unknown): id is string => typeof id === "string" && /^[\w-]{1,40}$/.test(id);
/** The older bookings page has no saved cards; these are the names its cards go by. */
export const isOlderCardId = (id: string): boolean => /^(services|link|gifts|hours|own)-\d{1,2}$/.test(id);
/** What a tap leaves on a booking or a ticket order (kept in memory by the page, never on the shopper's device). */
export function linkTap(raw: any): { card: string; place: LinkPlace } | null {
  return raw && typeof raw === "object" && isLinkCardId(raw.card) ? { card: raw.card, place: Object.hasOwn(LINK_PLACES, raw.place) ? raw.place : "direct" } : null;
}
/** The page's address for one place, so a visit from there says so even when the app doesn't. */
export const linkAddressFor = (siteUrl: string, place?: LinkPlace): string => `${siteUrl.replace(/\/+$/, "")}/links${place && place !== "direct" && place !== "other" ? `?from=${place}` : ""}`;

/** A product (or any page of the shop) made the big card at the top. The one that was there stays, as a link just below;
 *  a link that already opened the same thing makes room. Null when the page is full. */
export function putOnTop(page: LinkPage, to: string, now: { photo?: string } = {}): LinkPage | null {
  // A product may have been saved under either of the shop's two product addresses.
  const key = (at: string) => at.replace(/^\/(?:products|books)\//, "/products/").replace(/\/+$/, "");
  const same = (a: string, b: string) => key(a) === key(b);
  const old = page.cards.find((c) => c.kind === "top");
  const rest = page.cards.filter((c) => c !== old && !(c.kind === "link" && same(c.to, to)));
  const top = old && same(old.to, to) ? { ...old, off: false, from: "", until: "" } : newLinkCard("top", page.cards.map((c) => c.id), { to, photo: now.photo || "" });
  const below = old && old.to && !same(old.to, to) && !old.off && !rest.some((c) => c.kind === "link" && same(c.to, old.to)) ? [newLinkCard("link", page.cards.map((c) => c.id), { to: old.to, title: old.title, note: old.note, photo: old.photo, from: old.from, until: old.until })] : [];
  const cards = [top, ...below, ...rest];
  return cards.length > MAX_LINK_CARDS ? null : { ...page, cards };
}
