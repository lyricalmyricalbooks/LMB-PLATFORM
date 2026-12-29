// What the top search box knows besides products, orders and people: every page this shop has, the parts of pages owners
// ask for by name, and what is switched off, each found by everyday words ("coupon" finds Discounts). The names come from
// the Helper's way around (helper/goTo.ts), so a word taught to one is known to both. Pure.
import { CALLED, SPOTS, SWITCHED_ON_NAMES, WAYS, type Page } from "./helper/goTo";
import { looseFit, wordsThatMatter } from "./looseSearch";
import { SETTINGS_KEYWORDS } from "./settingsSearch";

export type Place = { /** What Dashboard's `openFromHelper` opens. */ place: string; label: string; /** Where it is: "Marketing". */ where: string; keywords: readonly string[] };

/** Words only the search box takes. They are too loose for the Helper, which opens a page only when it is sure. */
const MORE_WORDS: Record<string, string[]> = {
  orders: ["refund", "returns", "pack", "cancel order", "ship", "packing slip", "print label"], catalog: ["preorder", "barcode", "isbn", "sku", "price", "change price", "photos", "upload pictures"], inventory: ["low stock", "stocktake", "sold out"], reorder: ["low stock", "running out", "restock"],
  collections: ["tags", "featured", "group"], filters: ["facets", "size", "colour groups"], countries: ["currency", "currencies", "international", "abroad", "exchange rate", "euro", "usd"], languages: ["translate", "translation", "spanish", "french", "german"],
  launches: ["coming soon", "early access", "release"], discounts: ["coupon", "promo code", "sale", "voucher code", "offer", "put on sale", "black friday"], giftCards: ["gift voucher", "store credit"], newsletter: ["email customers", "campaign"], points: ["birthday"],
  tellFriend: ["refer a friend"], linkPage: ["link in bio", "bio link", "instagram link", "linktree"], campaignLinks: ["qr code", "utm"], socialPosts: ["instagram", "facebook", "tiktok"], channels: ["google shopping", "instagram shop", "facebook shop", "pinterest"], ads: ["promote", "google ads", "facebook ads"],
  searchCheck: ["seo title", "search title", "page title", "meta description", "google listing"], analytics: ["visitors", "conversion", "notes", "custom report", "sales report", "average order", "returning customers", "busiest time"], customers: ["best customers", "email list", "write to a customer"], trade: ["b2b", "resellers"], messages: ["contact form"], reviews: ["stars", "testimonials"],
  bookings: ["schedule", "services", "hours"], giving: ["donate", "tip", "tip jar"], memberships: ["subscription", "monthly"], repeats: ["subscribe"], rentals: ["hire"], events: ["workshop"], help: ["how to", "guide", "faq", "contact"],
  sales: ["in person", "best seller"], "stockroom/dashboard": ["best seller", "stock value"], "stockroom/pos": ["fair", "market", "in person", "cash", "craft fair", "pop up shop"], "stockroom/shipping": ["labels", "post"], "stockroom/consignment": ["bookshops", "shelf"],
  "stockroom/invoices": ["bill a customer", "who owes me", "unpaid", "late payments"], "stockroom/reconcile": ["bank", "ledger"], "stockroom/expenses": ["mileage", "bills to pay", "pay a bill", "suppliers", "log a cost", "add a cost"], "stockroom/books": ["how much did i make", "how much have i made", "earnings"], "stockroom/taxcenter": ["income tax", "gst return", "hst return"],
  "stockroom/bkreports": ["balance sheet", "cash flow", "accountant"], "stockroom/backups": ["restore", "download"], "stockroom/payouts": ["payouts", "bank", "stripe", "pay link"], "stockroom/intel": ["best seller", "ideas"], "stockroom/todo": ["tasks", "what needs me"], "stockroom/history": ["void a sale", "change a sale"],
  "spot/status": ["vacation", "holiday", "closed", "close for a while", "away"], "spot/policies": ["terms", "refunds"], "spot/currency": ["dollar sign", "currency symbol", "euros"],
  "settings/general": ["opening hours", "shop hours"], "settings/payments": ["get paid", "bank account"], "settings/security": ["change password", "forgot password"],
  "settings/move": ["csv", "other shop", "old shop", "bring products", "switch"], "settings/close": ["delete account", "close account"], "settings/team": ["accountant", "roles"], "settings/data": ["errors", "download everything"],
};
/** Pages that open only from another page. The search box is the one place that names them. */
const LINKED_ONLY: { id: string; label: string; where: string; services?: boolean }[] = [
  { id: "stockroom/payouts", label: "Payouts", where: "Tax & Bookkeeping", services: true }, { id: "stockroom/intel", label: "Insights", where: "Sales" },
  { id: "stockroom/todo", label: "Stockroom to-do", where: "Home" }, { id: "stockroom/history", label: "Sales history", where: "Sales" },
];

/** Every page, part and switched-off feature the search can open in this shop. */
export function searchPlaces(pages: readonly Page[], opts: { combined: boolean; services: boolean; /** Switched off, and this shop may switch it on. */ off: readonly string[]; hidden: ReadonlySet<string>; w: (words: string) => string }): Place[] {
  const { w } = opts;
  const words = (id: string) => [...(CALLED[id] || []), ...(MORE_WORDS[id] || []), ...(SETTINGS_KEYWORDS[id] || [])];
  const has = new Map(pages.map((p) => [p.id, p]));
  const linked = opts.combined ? LINKED_ONLY.filter((p) => !has.has(p.id) && !opts.hidden.has(p.id) && (p.services || !opts.services)) : [];
  // A services shop has no till: its sales are bookings and invoices.
  const shown = pages.filter((p) => !(opts.services && (p.id === "stockroom/pos" || p.id === "stockroom/qrcodes")));
  return [
    ...shown.map((p) => ({ place: p.id, label: p.label, where: p.path === p.label ? "" : p.path.split(" › ")[0], keywords: words(p.id) })),
    ...linked.map((p) => ({ place: p.id, label: w(p.label), where: w(p.where), keywords: words(p.id) })),
    ...Object.entries(SPOTS).flatMap(([id, s]) => {
      const page = has.get(s.page.startsWith("studio/") || s.page === "settings/designer" ? "design" : s.page);
      return page ? [{ place: `spot/${id}`, label: w(s.name), where: page.path.split(" › ").at(-1)!, keywords: [...s.words, ...(MORE_WORDS[`spot/${id}`] || [])] }] : [];
    }),
    // Switched off: found all the same, and it opens the switch.
    ...opts.off.map((id) => ({
      place: WAYS.includes(id) ? "spot/ways" : "spot/extras", label: w(SWITCHED_ON_NAMES[id]), where: "Switched off", keywords: words(id),
    })),
  ];
}

/** The parts of pages that are the designer's own: Find in the designer has them already. */
const inDesigner = (place: string) => place === "design" || /^(studio\/|settings\/designer)/.test(place.startsWith("spot/") ? SPOTS[place.slice(5)]?.page || "" : place);
const tidy = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/\bcolor/g, "colour").replace(/\s+/g, " ").trim();
/** How well a place fits what was typed (smaller is better), or -1. */
function fit(label: string, keywords: readonly string[], term: string): number {
  const name = tidy(label), starts = (s: string) => s === term || s.startsWith(term) || s.includes(` ${term}`);
  if (name === term) return 0;
  if (name.startsWith(term)) return 1;
  const said = keywords.map(tidy);
  // Its own everyday word, the ones it is best known by first ("logo" is the designer's before the shop's details).
  const at = said.indexOf(term);
  if (at >= 0) return 2 + Math.min(at, 99) / 100;
  if (starts(name)) return 3;
  if (said.some((k) => k.startsWith(term))) return 4;
  if (said.some(starts)) return 5;
  return name.includes(term) ? 6 : -1;
}
/** The places that fit, best first. "coupons" finds what "coupon" does. */
export function findPlaces<T extends { label: string; keywords?: readonly string[] }>(places: readonly T[], typed: string, most = 8): T[] {
  const term = tidy(typed);
  if (!term) return [];
  const one = term.length > 3 && term.endsWith("s") ? term.slice(0, -1) : term;
  return places.map((p, i) => ({ p, i, score: [term, one].map((t) => fit(p.label, p.keywords || [], t)).filter((n) => n >= 0).sort((a, b) => a - b)[0] ?? -1 }))
    .filter((x) => x.score >= 0).sort((a, b) => a.score - b.score || a.i - b.i).slice(0, most).map((x) => x.p);
}
/** For whole phrases ("change password", "write to a customer"), once the words as typed found nothing at all. */
export function findPlacesLoosely<T extends { label: string; keywords?: readonly string[] }>(places: readonly T[], typed: string, most = 5): T[] {
  if (typed.trim().length < 3) return [];
  const wanted = wordsThatMatter(typed);
  return places.map((p, i) => ({ p, i, score: wanted.length ? looseFit(p.label, p.keywords || [], wanted) : 0 }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, most).map((x) => x.p);
}
/** Whether what was typed is this place's own name or one of its everyday words, not only part of one. */
function isNamed(place: { label: string; keywords?: readonly string[] }, typed: string): boolean {
  const term = tidy(typed), names = [place.label, ...(place.keywords || [])].map(tidy);
  return term.length > 1 && (names.includes(term) || (term.length > 3 && term.endsWith("s") && names.includes(term.slice(0, -1))));
}
/** For Find in the designer: what this shop keeps outside it. A switched-off feature has its own row there already. */
export const outsideDesigner = (places: readonly Place[], typed: string) => findPlaces(places.filter((p) => p.where !== "Switched off" && !inDesigner(p.place)), typed, 3)
  .map((p) => ({ place: p.place, label: p.label, named: isNamed(p, typed), where: p.place.startsWith("spot/") && SPOTS[p.place.slice(5)].page.startsWith("settings/") ? `Settings › ${p.where}` : p.where }));
