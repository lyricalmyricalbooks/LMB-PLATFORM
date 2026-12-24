// Marketing › Campaign links: a short address of the shop's own (`/go/winter-market`) for a poster, a card in a parcel or
// a post, so the shop can see what each one brought in. The admin saves them in the shop's `campaignLinks/{slug}` (admin
// only: names and notes never reach a shopper); the front door answers the address and counts the visit
// (functions/campaignVisits.js). Orders join through the campaign name the visit carries (lib/visitSource.ts).

export type CampaignPlace = "poster" | "parcel" | "market" | "window" | "instagram" | "email" | "other";
export type CampaignOpens = "home" | "product" | "collection" | "page" | "own";
export type CampaignLink = {
  slug: string; name: string; place: CampaignPlace;
  /** The owner's own word for the place, when it is "other". */
  placeName: string;
  opens: CampaignOpens;
  /** Where it leads inside the shop ("/products/mug") and what to call that in the list ("Stoneware mug"). */
  path: string; opensName: string;
  /** A code that fills itself in at checkout, or "". */
  discount: string;
  createdAt: string;
  /** Every visit counted, and the visits of each day ("2026-12-24": 12). */
  visits: number; days: Record<string, number>;
};

export const CAMPAIGN_PLACES: CampaignPlace[] = ["poster", "parcel", "market", "window", "instagram", "email", "other"];
const OPENS: CampaignOpens[] = ["home", "product", "collection", "page", "own"];
/** How the visit says it came from one of these links, so an order is never matched to another campaign of the same name. */
export const CAMPAIGN_MEDIUM = "link";
export const CAMPAIGN_NAME_MAX = 60;
export const CAMPAIGN_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;
/** Days of visits kept for each link. */
export const CAMPAIGN_DAYS_KEPT = 120;

/** "Winter market poster" → "winter-market-poster"; a name with no letters or digits of the alphabet gives "link". */
export function campaignSlug(name: string, taken: Iterable<string> = []): string {
  const base = String(name || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "") || "link";
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/** An address inside the shop, as path and query; "" for anything that would leave it, or open the admin. */
export function campaignPath(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw || raw.length > 400 || !raw.startsWith("/") || /^\/[/\\]/.test(raw) || /[\u0000-\u001f\\]/.test(raw)) return "";
  try {
    const url = new URL(raw, "https://shop.invalid");
    if (url.origin !== "https://shop.invalid" || /^\/(?:admin|go)(?:\/|$)/i.test(url.pathname)) return "";
    return url.pathname + url.search + url.hash;
  } catch { return ""; }
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const code = (v: unknown) => { const c = text(v, 32).toUpperCase(); return /^[A-Z0-9_-]{3,32}$/.test(c) ? c : ""; };
const count = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };

/** A saved link as the page and the front door read it; null when its address isn't one. */
export function campaignLink(slug: string, data: any): CampaignLink | null {
  if (!CAMPAIGN_SLUG.test(slug) || !data || typeof data !== "object") return null;
  const days: Record<string, number> = {};
  for (const [day, n] of Object.entries(data.days && typeof data.days === "object" ? data.days : {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && count(n)) days[day] = count(n);
  }
  const place = CAMPAIGN_PLACES.includes(data.place) ? data.place as CampaignPlace : "other";
  const path = campaignPath(data.path) || "/";
  return {
    slug, name: text(data.name, CAMPAIGN_NAME_MAX) || slug, place, placeName: place === "other" ? text(data.placeName, 40) : "",
    opens: OPENS.includes(data.opens) && path !== "/" ? data.opens : "home", path, opensName: text(data.opensName, 120),
    discount: code(data.discount), createdAt: text(data.createdAt, 40), visits: count(data.visits), days,
  };
}

/** Where the short address sends a visitor: the page, saying which link it was, with its discount if it has one. */
export function campaignTarget(link: Pick<CampaignLink, "slug" | "place" | "path" | "discount">): string {
  const url = new URL(campaignPath(link.path) || "/", "https://shop.invalid");
  url.searchParams.set("utm_source", link.place === "other" ? "campaign_link" : link.place);
  url.searchParams.set("utm_medium", CAMPAIGN_MEDIUM);
  url.searchParams.set("utm_campaign", link.slug);
  if (link.discount) url.searchParams.set("discount", link.discount);
  return url.pathname + url.search + url.hash;
}
