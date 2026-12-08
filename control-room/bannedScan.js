// The weekly look for things that can't be sold on Colophon (legal protection plan part 5, 8 December 2026). Terms
// › "What can't be sold on Colophon" lists them; this reads every live shop's published products once a week, flags
// any whose title, words or kind name one, keeps the flags on the shop's registry row (`bannedScan`) for the control
// room, and emails the platform owner a list of the new ones. It never hides or changes a product: a person looks
// first, because many books carry these words in a title ("The Gun Seller") and are fine to sell.
//
// A flag the platform owner has looked at and cleared (`bannedScan.cleared`, keyed by product and words) stays
// cleared until the product's words change. Safe to run twice: the email's key is the week.
import { isoWeek } from "./deletionNote.js";
import { sellerGaps } from "./protection.js";

export const BANNED_SCAN_NOTE = "banned-scan";
/** Products read per shop each week: far more than any shop on Colophon has today. */
export const PRODUCTS_READ = 2000;
/** Flags kept per shop on its registry row. */
export const FLAGS_KEPT = 50;

/** What can't be sold, as the terms group it, with the words that point to each. Whole words, any case. */
export const BANNED_WORDS = Object.freeze([
  { group: "Weapons", words: ["firearm", "firearms", "handgun", "rifle", "rifles", "shotgun", "pistol", "ammunition", "ammo", "silencer", "suppressor", "gun parts", "brass knuckles", "taser", "stun gun", "switchblade"] },
  { group: "Drugs", words: ["cocaine", "heroin", "mdma", "ecstasy pills", "psilocybin", "magic mushrooms", "lsd", "ketamine", "fentanyl", "methamphetamine", "crack pipe", "bong", "grinder for weed"] },
  { group: "Cannabis, tobacco and vaping", words: ["cannabis", "marijuana", "thc", "cbd oil", "edibles", "vape", "vapes", "vaping", "e-cigarette", "e-liquid", "nicotine", "cigarettes", "cigars", "tobacco"] },
  { group: "Prescription medicines", words: ["prescription", "oxycodone", "xanax", "adderall", "viagra", "ozempic", "semaglutide", "antibiotics"] },
  { group: "Fakes", words: ["replica", "counterfeit", "knock-off", "knockoff", "1:1 copy", "mirror quality"] },
  { group: "Adult", words: ["escort", "porn", "xxx", "onlyfans"] },
  { group: "Gambling", words: ["casino", "lottery tickets", "betting tips", "sports betting"] },
  { group: "Money schemes", words: ["get rich quick", "forex signals", "crypto signals", "payday loan", "pyramid scheme"] },
  { group: "Fake reviews", words: ["buy reviews", "paid reviews", "5-star reviews for sale"] },
]);

const escape = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MATCHERS = BANNED_WORDS.map(({ group, words }) => ({ group, words, re: new RegExp(`(?<![\\p{L}\\p{N}])(${words.map(escape).join("|")})(?![\\p{L}\\p{N}])`, "giu") }));

const plain = (v) => (typeof v === "string" ? v : "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

/** A product's words the scan reads: its title, subtitle, kind, tags and description. */
export function productWords(product) {
  const p = product ?? {};
  const tags = Array.isArray(p.tags) ? p.tags.filter((t) => typeof t === "string") : [];
  return [p.title, p.subtitle, p.productKind, p.category, ...tags, p.description, p.shortDescription].map(plain).filter(Boolean).join(" • ");
}

/** The banned words one product names, grouped: `[{ group, words: [...] }]`, empty when none. */
export function bannedIn(product) {
  const text = productWords(product);
  if (!text) return [];
  const found = [];
  for (const { group, re } of MATCHERS) {
    const words = [...new Set([...text.matchAll(re)].map((m) => m[1].toLowerCase()))];
    if (words.length) found.push({ group, words });
  }
  return found;
}

/** A short fingerprint of what was flagged, so a cleared flag comes back only when the words change. */
export const flagKey = (productId, found) => `${productId}:${found.flatMap((f) => f.words).sort().join(",")}`;

/** Scans one shop's published products: drafts, archived and unreleased ones aren't for sale. */
export function scanProducts(products, { cleared = [] } = {}) {
  const skip = new Set(cleared);
  const flags = [];
  for (const { id, data } of products) {
    if (!data || data.status !== "published") continue;
    const found = bannedIn(data);
    if (!found.length) continue;
    const key = flagKey(id, found);
    if (skip.has(key)) continue;
    flags.push({ key, productId: id, title: plain(data.title).slice(0, 120) || "Untitled product", found });
  }
  return flags;
}

/**
 * The weekly run: every live shop, its flags kept on its registry row, and one email listing the new ones. A shop
 * whose products can't be read is listed in `problems` and keeps last week's flags.
 */
export async function weeklyBannedScan({ registry, shopData, email, to, now = () => new Date() }) {
  if (!shopData?.find) return { scanned: 0, why: "the shops' data isn't connected here" };
  const at = now();
  const shops = (await registry.listShops()).filter((row) => row.status === "live");
  const fresh = [];
  const problems = [];
  let scanned = 0;
  for (const row of shops) {
    const shopId = row.shopId ?? row.id;
    try {
      const products = await shopData.find(shopId, "books", { limit: PRODUCTS_READ });
      const before = new Set((row.bannedScan?.flags ?? []).map((f) => f.key));
      const flags = scanProducts(products, { cleared: row.bannedScan?.cleared ?? [] }).slice(0, FLAGS_KEPT);
      // The same weekly read checks the website says who sells (name, street address, a way to reach them), for the
      // control room's Protection tile. A shop whose settings can't be read keeps last week's answer.
      const settings = shopData.get ? await shopData.get(shopId, "settings/website").catch(() => undefined) : undefined;
      const sellerCheck = settings === undefined ? row.sellerCheck ?? null : { at: at.toISOString(), missing: sellerGaps(settings) };
      await registry.updateShop(shopId, { bannedScan: { at: at.toISOString(), read: products.length, flags, cleared: row.bannedScan?.cleared ?? [] }, ...(sellerCheck ? { sellerCheck } : {}) });
      for (const f of flags) if (!before.has(f.key)) fresh.push({ shopId, pressName: row.pressName ?? shopId, title: f.title, groups: f.found.map((x) => x.group).join(", "), words: f.found.flatMap((x) => x.words).join(", ") });
      scanned += 1;
    } catch (error) {
      problems.push({ shopId, problem: String(error?.message ?? error).slice(0, 200) });
    }
  }
  if (fresh.length && email && to) {
    await email.sendPlatform({ kind: BANNED_SCAN_NOTE, to, idempotencyKey: `${BANNED_SCAN_NOTE}-${isoWeek(at)}`, data: { products: fresh.slice(0, 100), more: Math.max(0, fresh.length - 100) } });
  }
  return { scanned, flagged: fresh.length, problems };
}

/** Clears one flag after the platform owner has looked (control room): kept until the product's words change. */
export function clearFlag(scan, key) {
  const s = scan ?? {};
  const cleared = [...new Set([...(s.cleared ?? []), key])].slice(-500);
  return { ...s, cleared, flags: (s.flags ?? []).filter((f) => f.key !== key) };
}
