// Marketing › Ads: what the page works out from the shop's ads (platform services/ads) and its paid orders. An ad's
// orders are the ones whose saved visit carries `ad-<adId>`, the address each company is given (shoppers who allow visit
// cookies only). Pure and tested.
import { cleanAcquisition } from "../../lib/visitSource";
import { placeById } from "../channels/places";
import { MONEY_SIGN, SHOP_CURRENCY } from "../moneySign";
import { addDays, isRealPaidOrder, orderDay, refundedAmount, shopDayKey, type Order } from "../overview/overviewInsights";
import type { Bar } from "../riso/board";

export type AdsStep = "status" | "ready" | "start" | "pause" | "resume" | "end" | "change";
export type AdPlaceId = "google" | "meta" | "tiktok" | "pinterest" | "snapchat" | "reddit";
export type Audience = "new" | "back" | "looking";
export type AdPlace = { place: AdPlaceId; name: string; audiences: Audience[]; takesWords: boolean; wordsMax?: number; minDays?: number; maxProducts: number };
export type ShopAd = {
  adId: string; place: AdPlaceId; name: string; products: Array<{ id: string; title: string }>; words: string; audience: Audience; country: string;
  daily: number; total: number; currency: string; start: string; end: string;
  status: "starting" | "on" | "paused" | "ended"; pausedBy: "owner" | "soldout" | "closed" | "disconnect" | "there" | "problem" | null; daysLeft: number;
  /** "lost", "still_running", "refused", "review", or the words to show. */
  problem: string | null; stillRunning: boolean;
  days: Record<string, { spent?: number; clicks?: number; shown?: number }>; spent: number; clicks: number; shown: number;
  figuresAt: string | null; atHome: string; createdAt: string;
};
export type AdsStatus = { enabled: boolean; places: AdPlace[]; ads: ShopAd[] };
/** Whether a place can take an ad now. `words` says what is missing, `link` where to do it. */
export type AdReady = { state: "ready" | "off" | "connect" | "account" | "page" | "card" | "products" | "code"; words?: string; link?: string; currency?: string; minDaily?: number; today?: string; accountName?: string };

/** The logo an ad wears: Instagram for the Facebook and Instagram one, as on Channels. */
export const adLogo = (place: AdPlaceId) => placeById(place)!.logos[place === "meta" ? 1 : 0];

export const ADS_WEEKS = 4;
export const WORDS_MAX = 125;
export const MAX_DAYS = 90;
/** How long an ad can run, in one tap; "Something else" asks for its last day. */
export const RUNS = [{ days: 7, label: "1 week" }, { days: 14, label: "2 weeks" }, { days: 30, label: "1 month" }] as const;
export const AUDIENCE_WORDS: Record<Audience, string> = {
  new: "People new to your shop", back: "People who looked but didn't buy", looking: "People searching for things like yours",
};

/** Ready-made words to start from, with the shop's own product and name in them. Only the ones that fit. */
export function wordIdeas({ title, shop, count, max = WORDS_MAX }: { title?: string; shop: string; count: number; max?: number }): string[] {
  return [
    ...(title && count === 1 ? [`Meet ${title}, from ${shop}.`, `${title}. Have a closer look.`] : []),
    ...(title && count > 1 ? [`${title}, and more to find at ${shop}.`, `A few favourites from ${shop}.`] : []),
    `Come and have a look at ${shop}.`,
    `Looking for a present? Start at ${shop}.`,
  ].filter((line) => line.length <= max);
}

/** An amount in an ad account's own currency; the shop's own sign when they are the same. */
export function adMoney(n: number, currency: string = SHOP_CURRENCY): string {
  const text = n.toLocaleString("en-CA", n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : undefined);
  return currency === SHOP_CURRENCY ? `${MONEY_SIGN}${text}` : `${currency} ${text}`;
}
const cents = (n: number) => Math.round(n * 100) / 100;
export const dayName = (key: string, year = false) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).replace(".", "");
/** Days from `today` to `end`, both counted. */
export const daysTo = (today: string, end: string) => Math.round((Date.parse(end) - Date.parse(today)) / 86_400_000) + 1;
/** The most an ad may cost: what it has spent and a full day's amount for every day left. */
export const mostOf = (daily: number, days: number, spent = 0) => cents(spent + daily * Math.max(0, days));

/** The ad an order came from, or "". */
export function adOf(order: Order): string {
  const campaign = cleanAcquisition((order as Record<string, unknown>).acquisition)?.campaign || "";
  return /^ad-[a-z0-9]{8,32}$/.test(campaign) ? campaign.slice(3) : "";
}

export type AdRow = { ad: ShopAd; orders: number; sold: number };
export type AdsBoard = {
  rows: AdRow[]; bars: Bar[]; spent: number; sold: number; orders: number;
  /** The currency every ad spent in; null when the shop's ad accounts use more than one. */
  currency: string | null;
};

/** `orders` null: they couldn't be read, so only what was spent is known. Running ads first, then the newest. */
export function adsBoard(ads: ShopAd[], orders: Order[] | null, now = Date.now()): AdsBoard {
  const today = shopDayKey(now);
  const start = addDays(today, -(ADS_WEEKS * 7 - 1));
  const rows = ads.map((ad): AdRow => ({ ad, orders: 0, sold: 0 }));
  const byId = new Map(rows.map((r) => [r.ad.adId, r]));
  let sold = 0, count = 0;
  for (const order of orders || []) {
    if (!isRealPaidOrder(order)) continue;
    const row = byId.get(adOf(order));
    if (!row) continue;
    const kept = Math.max(0, (Number(order.total) || 0) - refundedAmount(order));
    row.orders += 1;
    row.sold += kept;
    const day = orderDay(order.createdAt);
    if (day && day >= start && day <= today) { count += 1; sold += kept; }
  }
  const spentIn = (list: ShopAd[], from: string, to: string) => cents(list.reduce((sum, ad) => sum + Object.entries(ad.days).reduce((n, [day, d]) => (day >= from && day <= to ? n + (Number(d.spent) || 0) : n), 0), 0));
  const spenders = ads.filter((ad) => spentIn([ad], start, addDays(today, 1)) > 0);
  const used = new Set(spenders.map((ad) => ad.currency));
  const currency = used.size > 1 ? null : [...used][0] ?? SHOP_CURRENCY;
  const bars = Array.from({ length: ADS_WEEKS }, (_, i): Bar => {
    const from = addDays(start, i * 7);
    const last = i === ADS_WEEKS - 1;
    // An ad account's own day can be a day ahead of the shop's.
    const value = spentIn(spenders, from, addDays(from, last ? 7 : 6));
    return { key: from, value, strong: last, axis: last ? "Last 7 days" : dayName(from), tip: `${dayName(from)} to ${dayName(addDays(from, 6))}: ${adMoney(value, currency ?? SHOP_CURRENCY)}` };
  });
  const at = (r: AdRow) => (r.ad.status === "ended" ? 1 : 0);
  rows.sort((a, b) => at(a) - at(b) || b.ad.createdAt.localeCompare(a.ad.createdAt));
  return { rows, bars, currency, spent: cents(bars.reduce((n, b) => n + b.value, 0)), sold: cents(sold), orders: count };
}

/** What came back for the money, plainly, a loss included. Null when the two amounts can't be compared. */
export function backWords({ spent, sold, currency }: Pick<AdsBoard, "spent" | "sold" | "currency">): string | null {
  if (!spent || currency !== SHOP_CURRENCY) return null;
  if (!sold) return `Nothing sold from them yet, for ${adMoney(spent)} spent.`;
  const each = adMoney(cents(sold / spent));
  return sold < spent ? `They cost more than they sold: ${each} in sales for every ${adMoney(1)} spent.` : `${each} in sales for every ${adMoney(1)} spent.`;
}

/** Where an ad stands, in a few words, and whether the owner should look at it. */
export function adState(ad: ShopAd, name: string): { text: string; warn?: boolean } {
  if (ad.stillRunning) return { text: ad.problem === "lost" ? `Still running. ${name} stopped letting us in, so pause it there` : `Still running. ${name} didn't answer, so we keep trying`, warn: true };
  if (ad.status === "ended") return { text: `Ended ${dayName(ad.end)}` };
  if (ad.status === "starting") return { text: "Starting" };
  if (ad.problem === "lost") return { text: `Connect ${name} again to see how it is doing`, warn: true };
  if (ad.problem === "refused") return { text: `${name} turned it down. Open ${name} to see why`, warn: true };
  if (ad.status === "paused") {
    if (ad.pausedBy === "soldout") return { text: "Sold out. Starts again when something is back" };
    if (ad.pausedBy === "there") return { text: `Paused at ${name}` };
    if (ad.pausedBy === "disconnect") return { text: `Paused when you disconnected ${name}` };
    if (ad.pausedBy === "problem") return { text: ad.problem || "It didn't start. Try again", warn: true };
    return { text: "Paused" };
  }
  if (ad.problem === "review") return { text: `${name} is checking it` };
  return { text: ad.daysLeft <= 1 ? "Last day" : `${ad.daysLeft} days left` };
}

/** A new ad's name, from what it shows. */
export function adName(titles: string[]): string {
  const first = (titles[0] || "").trim();
  return (titles.length > 1 ? `${first.slice(0, 60)} and ${titles.length - 1} more` : first).slice(0, 80);
}
/** One press makes one ad: the same id goes with every try of the same form. */
export const newAdId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 20);

/** What the next new ad starts with: a place's page or "Make another like it" leaves it here. */
export type AdSeed = { place?: AdPlaceId; productIds?: string[]; words?: string; audience?: Audience; daily?: number };
let seed: AdSeed | null = null;
export const leaveSeed = (next: AdSeed | null) => { seed = next; };
export const takeSeed = (): AdSeed | null => { const s = seed; seed = null; return s; };

/** How an ended ad did: a loss is said plainly. "" while it runs, or when the amounts can't be compared. */
export function endWords({ ad, sold }: AdRow): string {
  if (ad.status !== "ended" || ad.currency !== SHOP_CURRENCY || !ad.spent) return "";
  const gap = cents(sold - ad.spent);
  return gap < 0 ? `Cost ${adMoney(-gap)} more than it brought in` : "";
}
