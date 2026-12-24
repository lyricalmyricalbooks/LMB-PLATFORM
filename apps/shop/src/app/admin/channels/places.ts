// The places a shop can sell besides its own website (ads and channels plan, 24 December 2026): what each one reads,
// what it refuses, and how the owner adds it. Pure and tested. The limits come from each company's own help pages, read
// on 24 December 2026 (docs/agent-notes/admin/2026-12-24-channels-page.md has the addresses).
import { shopCountryOf } from "../../../shared/shopCurrency";
import type { BrandId } from "../../components/brand/BrandLogo";
import { FEED_FILE, PRODUCT_LIST_FILE, SOCIAL_FEED_FILE, merchantFeedItems } from "../../features/site/merchantFeed.mjs";
import { feedItemId } from "../../lib/feedItemId.mjs";
import { publicationState } from "../catalogList";
import { SHOP_CURRENCY } from "../moneySign";
import { isDigitalBook } from "../overview/overviewInsights";
import type { AdAppId } from "../apps/appIds";
import { PLACE_IDS, type PlaceId } from "./placeIds";
import type { BoardTone } from "../riso/board";
import type { SocialNetwork } from "../socialChannels";

export type { PlaceId };
export type Place = {
  id: PlaceId; name: string; logos: BrandId[]; tone: BoardTone;
  /** Under its name in "Add a place". */
  does: string;
  /** The file on the shop's website this place reads. */
  file: string;
  /** Where the owner adds the link, and the button's words. */
  open: { url: string; label: string };
  /** What to do there once the link is copied, one line each. */
  steps: string[];
  adApp: AdAppId;
  /** The connection its products go through, when Colophon can connect it in one tap (services/social). */
  network?: SocialNetwork;
  /** A second connection that only posts, where the place keeps the two apart. */
  postsNetwork?: SocialNetwork;
  /** The names a visit from here carries (lib/visitSource.ts, as analyticsKey stores them). */
  sources: string[];
  /** The smallest photo it takes, on its shorter side; clothes and shoes can need more. */
  minPhoto?: { side: number; worn?: number; from?: string };
  noDownloads?: boolean;
};

const PLACES_BY_ID: Record<PlaceId, Omit<Place, "id">> = {
  google: {
    name: "Google", logos: ["google", "youtube"], tone: "mint", does: "Free listings in Search and Shopping", file: FEED_FILE, adApp: "googleads",
    open: { url: "https://merchants.google.com", label: "Open Google Merchant Center" },
    steps: ["Sign in and add your shop.", "Open Products, then Add products, and choose to add them from a file.", "Paste the link and choose to read it every day."],
    sources: ["google", "google com", "google ca", "youtube", "youtube com", "m youtube com", "adwords"], minPhoto: { side: 500, from: "2027-01-31" },
  },
  meta: {
    name: "Facebook & Instagram", logos: ["facebook", "instagram"], tone: "sky", does: "Tag products in posts and ads", file: SOCIAL_FEED_FILE, adApp: "facebook", network: "meta",
    open: { url: "https://business.facebook.com/commerce", label: "Open Commerce Manager" },
    steps: ["Make a catalog. Facebook and Instagram share it.", "Add items with a data feed, and choose a scheduled feed.", "Paste the link and pick a daily update."],
    sources: ["facebook", "fb", "m facebook com", "l facebook com", "lm facebook com", "facebook com", "messenger", "instagram", "ig", "l instagram com", "instagram com"], minPhoto: { side: 500 }, noDownloads: true,
  },
  pinterest: {
    name: "Pinterest", logos: ["pinterest"], tone: "apricot", does: "Pins people can buy from", file: SOCIAL_FEED_FILE, adApp: "pinterest", network: "pinterest",
    open: { url: "https://business.pinterest.com", label: "Open Pinterest Business" },
    steps: ["Use a free business account and claim your website.", "Open Catalogs and add a data source.", "Paste the link and choose CSV. Tall photos show best there."],
    sources: ["pinterest", "pin it", "pinterest com"],
  },
  tiktok: {
    name: "TikTok", logos: ["tiktok"], tone: "lilac", does: "Product posts and ads", file: SOCIAL_FEED_FILE, adApp: "tiktok", network: "tiktokads", postsNetwork: "tiktok",
    open: { url: "https://ads.tiktok.com", label: "Open TikTok Ads Manager" },
    steps: ["Open Catalogs and make one for your shop.", "Add products with a data feed.", "Paste the link and pick a daily update."],
    sources: ["tiktok", "tiktok com"], minPhoto: { side: 500 },
  },
  snapchat: {
    name: "Snapchat", logos: ["snapchat"], tone: "apricot", does: "Product ads", file: SOCIAL_FEED_FILE, adApp: "snapchat", network: "snapchat",
    open: { url: "https://ads.snapchat.com", label: "Open Snapchat Ads Manager" },
    steps: ["Open Catalogs and make one for your shop.", "Add products with a product feed.", "Paste the link and pick a daily update."],
    sources: ["snapchat", "snapchat com"], minPhoto: { side: 200 },
  },
  reddit: {
    name: "Reddit", logos: ["reddit"], tone: "mint", does: "Product ads", file: PRODUCT_LIST_FILE, adApp: "reddit", network: "reddit",
    open: { url: "https://ads.reddit.com", label: "Open Reddit Ads Manager" },
    steps: ["Set up Reddit's ad tracking here first. It needs it for product ads.", "Open Catalogs and make one for your shop.", "Paste the link as the product feed."],
    sources: ["reddit", "reddit com", "old reddit com", "out reddit com"], minPhoto: { side: 500 },
  },
  microsoft: {
    name: "Microsoft Bing", logos: ["microsoft"], tone: "sky", does: "Free listings and ads on Bing", file: PRODUCT_LIST_FILE, adApp: "microsoftads",
    open: { url: "https://ads.microsoft.com", label: "Open Microsoft Advertising" },
    steps: ["Open Tools, then Merchant Center, and make a store with your web address.", "In the store, open Feeds and create one.", "Choose to download the file from a link every day, then paste it."],
    sources: ["bing", "bing com", "microsoft", "msn com"], minPhoto: { side: 220, worn: 250 },
  },
};
export const PLACES: Place[] = PLACE_IDS.map((id) => ({ id, ...PLACES_BY_ID[id] }));
export const placeById = (id: string | undefined): Place | undefined => PLACES.find((p) => p.id === id);

/** Places the owner says they added by hand (settings/website `channelPlaces`), each with the day. */
export type AddedPlaces = Partial<Record<PlaceId, string>>;
export function addedPlaces(raw: unknown): AddedPlaces {
  const saved = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(PLACE_IDS.filter((id) => typeof saved[id] === "string" && !Number.isNaN(Date.parse(saved[id] as string))).map((id) => [id, saved[id]]));
}

/* ── Which products a place would refuse ─────────────────────────────── */

export type Trouble = "photo" | "small" | "price" | "wearing";
export type ProductRow = { id: string; title: string; photo: string; trouble?: Trouble; why?: string };
export type PlaceCheck = { fix: ProductRow[]; ready: ProductRow[]; left: ProductRow[] };
/** Each photo's shorter side in pixels, by address, for photos saved without their size. */
export type PhotoSides = Record<string, number>;
export const FIX_WORDS: Record<Trouble, string> = { photo: "Add a photo", small: "Change the photo", price: "Add a price", wearing: "Add size and colour" };

type Photo = { url?: string; type?: string; videoUrl?: string; width?: number; height?: number; srcset?: Array<{ w?: number }> };
const stills = (book: any): Photo[] => (Array.isArray(book?.photos) ? book.photos : []).filter((p: Photo) => p?.url && !p.videoUrl && p.type !== "video");
/** The shorter side a photo is known to have, or null when nobody measured it. */
export function photoSide(photo: Photo | undefined, measured: PhotoSides = {}): number | null {
  if (!photo?.url) return null;
  if (Number(photo.width) > 0 && Number(photo.height) > 0) return Math.min(Number(photo.width), Number(photo.height));
  return measured[photo.url] || null;
}
/** The first photo of each product on sale whose size nobody knows yet: the page measures these itself. */
export function unmeasured(books: any[], measured: PhotoSides): string[] {
  return books.filter((b) => publicationState(b) === "published").map((b) => stills(b)[0]).filter((p) => p?.url && photoSide(p, measured) === null).map((p) => p.url!);
}

const worn = (kind: string) => kind === "clothing" || kind === "shoes";
type Listed = ReturnType<typeof merchantFeedItems>;
/** The products on sale as every place would read them, drafts left out. Worked out once, then checked against each place's rules. */
export function listedProducts(siteUrl: string, books: any[], options: Parameters<typeof merchantFeedItems>[2] = {}): Listed & { books: any[] } {
  const onSale = books.filter((b) => publicationState(b) === "published");
  return { ...merchantFeedItems(siteUrl, onSale, options), books: onSale };
}

/** What one place would take, refuse or never be sent: one row per product, its first trouble named. */
export function checkPlace(place: Place, listed: Listed & { books: any[] }, { measured = {}, now = new Date(), country = shopCountryOf(SHOP_CURRENCY) }: { measured?: PhotoSides; now?: Date; country?: string } = {}): PlaceCheck {
  const out: PlaceCheck = { fix: [], ready: [], left: [] };
  const from = place.minPhoto?.from;
  for (const book of listed.books) {
    const own = feedItemId(book.id);
    const items = listed.items.filter((i) => i.id === own || i.groupId === own);
    const skipped = listed.skipped.filter((s) => s.id === book.id);
    if (!items.length && !skipped.length) continue;
    const photo = stills(book)[0];
    const row: ProductRow = { id: book.id, title: String(book.title || "").trim() || "Untitled", photo: photo?.url || book.photoUrl || "" };
    if (book.seoNoindex === true) { out.left.push({ ...row, why: "You hid it from search" }); continue; }
    if (place.noDownloads && (book.kind === "ebook" || isDigitalBook(book))) { out.left.push({ ...row, why: `${place.name} doesn't take downloads` }); continue; }
    if (skipped.some((s) => /price/i.test(s.reason))) { out.fix.push({ ...row, trouble: "price", why: items.length ? "One of its choices has no price" : "No price" }); continue; }
    if (skipped.length) { out.fix.push({ ...row, trouble: "photo", why: "No photo" }); continue; }
    const kind = String(items[0]?.kind || "");
    const least = place.minPhoto ? (worn(kind) && place.minPhoto.worn) || place.minPhoto.side : 0;
    const side = photoSide(photo, measured);
    if (least && side !== null && side < least) {
      const later = from && now.getTime() < Date.parse(from) ? ` from ${new Date(`${from}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" })}` : "";
      out.fix.push({ ...row, trouble: "small", why: `The photo is too small for ${place.name}${later}` });
      continue;
    }
    // Google asks for a size and a colour on clothes and shoes shown in the United States.
    if (place.id === "google" && country === "US" && worn(kind) && items.some((i) => !i.size || !i.color)) {
      out.fix.push({ ...row, trouble: "wearing", why: "No size or colour, which Google asks for on clothes" });
      continue;
    }
    out.ready.push(row);
  }
  return out;
}
