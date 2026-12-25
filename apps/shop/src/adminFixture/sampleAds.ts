// Made-up ads for the admin preview: Marketing › Ads, the form and the "Make an ad" buttons on Channels. `?ads=none`: no ads
// yet, `?ads=off`: the platform has no place that takes them, `?ads=error`: they can't be read, `?ads=connect|account|page|card|products`:
// what every place answers when asked if it is ready. Changes stay in memory.
import type { AdPlace, AdPlaceId, AdsStep, ShopAd } from "../app/admin/ads/adsView";

const DAY = 86_400_000;
const key = (n: number) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const PLACES: AdPlace[] = [
  { place: "google", name: "Google", audiences: ["looking"], takesWords: false, maxProducts: 50 },
  { place: "meta", name: "Facebook & Instagram", audiences: ["new", "back"], minDays: 2, takesWords: true, maxProducts: 20 },
  { place: "pinterest", name: "Pinterest", audiences: ["new"], takesWords: false, maxProducts: 50 },
  { place: "tiktok", name: "TikTok", audiences: ["new", "back"], takesWords: true, wordsMax: 100, maxProducts: 20 },
  { place: "snapchat", name: "Snapchat", audiences: ["new", "back"], takesWords: false, maxProducts: 50 },
  { place: "reddit", name: "Reddit", audiences: ["new", "back"], takesWords: true, maxProducts: 50 },
];
const WORDS: Record<string, string> = {
  connect: "Connect it first, then come back here.", account: "Your ad account there isn't set up yet.",
  page: "Your shop needs a Facebook Page first. Making one is free.",
  card: "Add a card to your ad account there. It charges you directly.", products: "It hasn't got your products yet. Sending them takes one tap.",
};
type Seed = [id: string, place: AdPlaceId, products: Array<[string, string]>, daily: number, from: number, to: number, more: Partial<ShopAd>];
const SEEDS: Seed[] = [
  ["mugs00001", "google", [["mug", "Stoneware mug"], ["plates", "Dinner plates"], ["bowls", "Serving bowls"]], 10, -12, 8, {}],
  ["gifts0002", "meta", [["notebook", "Lined notebook"], ["print", "Botanical print"], ["pouch", "Pink pouch"]], 12, -9, 4, { words: "Small gifts, made by hand." }],
  ["kombu0003", "pinterest", [["kombucha", "Bottled kombucha"]], 6, -6, 12, { status: "paused", pausedBy: "soldout" }],
  ["cardi0004", "meta", [["cardigan", "Crochet cardigan"]], 15, -27, -14, { status: "ended", daysLeft: 0 }],
  ["olive0005", "google", [["oil", "Olive oil"], ["jam", "Strawberry jam"]], 5, -40, -20, { status: "ended", daysLeft: 0 }],
];
const make = ([adId, place, products, daily, from, to, more]: Seed): ShopAd => {
  const days = Object.fromEntries(Array.from({ length: Math.min(0, to) - from }, (_, i) => [key(from + i), { spent: Math.round(daily * (70 + ((i * 7) % 30))) / 100, clicks: 9 + (i % 5), shown: 700 + i * 20 }]));
  const spent = Math.round(Object.values(days).reduce((n, d) => n + d.spent, 0) * 100) / 100;
  const name = products.length === 1 ? products[0][1] : `${products[0][1]} and ${products.length - 1} more`;
  return { adId, place, name, products: products.map(([id, title]) => ({ id, title })), words: "", audience: place === "google" ? "looking" : "new", country: "CA", daily, total: daily * (to - from + 1), currency: "CAD",
    start: key(from), end: key(to), status: "on", pausedBy: null, daysLeft: to + 1, problem: null, stillRunning: false, days, spent, clicks: 120, shown: 9000, figuresAt: new Date().toISOString(), atHome: "https://example.com/", createdAt: new Date(Date.now() + from * DAY).toISOString(), ...more };
};

export function sampleAds(asked: string) {
  let ads = asked === "none" ? [] : SEEDS.map(make);
  const change = (adId: string, patch: Partial<ShopAd>) => { ads = ads.map((a) => (a.adId === adId ? { ...a, ...patch } : a)); return { ad: ads.find((a) => a.adId === adId) }; };
  return async (step: AdsStep, args: any = {}): Promise<any> => {
    if (asked === "error") throw new Error("offline");
    if (step === "status") return asked === "off" ? { enabled: false, places: [], ads: [] } : { enabled: true, places: PLACES, ads };
    if (step === "ready") return WORDS[asked] ? { state: asked, words: WORDS[asked], ...(["account", "page", "card"].includes(asked) ? { link: "https://example.com/" } : {}) } : { state: "ready", currency: "CAD", minDaily: args.place === "tiktok" ? 20 : args.place === "meta" ? 5 : 1, today: key(0), accountName: "Example" };
    if (step === "pause") return change(args.adId, { status: "paused", pausedBy: "owner" });
    if (step === "resume") return change(args.adId, { status: "on", pausedBy: null });
    if (step === "end") return change(args.adId, { status: "ended", daysLeft: 0 });
    if (step === "change") return change(args.adId, { daily: args.daily, end: args.end, total: args.total });
    const ad = { ...make([args.adId, args.place, args.productIds.map((id: string) => [id, args.name]), args.daily, 0, 13, { name: args.name, words: args.words, end: args.end, total: args.total }]) };
    ads = [ad, ...ads];
    return { ad };
  };
}
/** The orders the sample ads brought, by ad. */
export const SAMPLE_AD_ORDERS: Record<string, number> = { mugs00001: 9, gifts0002: 6, kombu0003: 1, olive0005: 7 };
