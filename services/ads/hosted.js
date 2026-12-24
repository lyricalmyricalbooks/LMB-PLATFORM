// The ads service as the hosted server runs it (server/world.js, at /api/ads), with its records in the platform's
// database (never a shop's folder: a shop reads its ads only through the door).
//
//   shopAds/<shop id>~<ad id>   one ad: what the owner asked for, the company's ids for it, and its figures by day
//
//   hostedAds({ env, platform, registry, auditLog, googleLink, social, fetch, now, log })
//     -> { service, handle(request), closingHooks, forget(shopId) }, or null when ADS_PLACES is wrong
import { createAdsService } from "./ads.js";
import { readAdsConfig } from "./config.js";
import { createGoogleAds } from "./google.js";
import { handleAds } from "./http.js";
import { createMetaAds } from "./meta.js";
import { createPinterestAds } from "./pinterest.js";
import { createRedditAds } from "./reddit.js";
import { createSnapchatAds } from "./snapchat.js";
import { createTikTokAds } from "./tiktok.js";

const SHOP_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
const AD_ID = /^[a-z0-9]{8,32}$/;
const adPath = (shopId, adId) => {
  if (!SHOP_ID.test(String(shopId ?? "")) || !AD_ID.test(String(adId ?? ""))) throw new Error("not an ad");
  return `shopAds/${shopId}~${adId}`;
};

export function adsStore(platform) {
  const list = async (where, limit) => (await platform.query("shopAds", { where, limit })).map((row) => row.data);
  return {
    get: (shopId, adId) => platform.get(adPath(shopId, adId)),
    list: (shopId) => {
      if (!SHOP_ID.test(String(shopId ?? ""))) throw new Error("not a shop id");
      return list([["shopId", "==", shopId]], 250);
    },
    listOpen: (limit) => list([["open", "==", true]], limit),
    /** Takes an ad for making, once: not while another try is fresh, never after it was made. */
    async claim(shopId, adId, record, { staleBefore, most }) {
      if ((await list([["shopId", "==", shopId]], most + 1)).length >= most && !(await platform.get(adPath(shopId, adId)))) return { claimed: false, full: true };
      return platform.transaction(async (tx) => {
        const existing = (await tx.get(adPath(shopId, adId))) ?? null;
        if (existing && existing.status !== "failed" && !(existing.status === "starting" && existing.startingAt < staleBefore)) return { claimed: false, existing };
        tx.set(adPath(shopId, adId), record);
        return { claimed: true, existing };
      });
    },
    /** Changes the newest copy of an ad: `make(latest)` answers the fields to change. */
    patch: (shopId, adId, make) => platform.transaction(async (tx) => {
      const latest = await tx.get(adPath(shopId, adId));
      if (!latest) throw new Error("that ad is gone");
      const next = { ...latest, ...make(latest) };
      tx.set(adPath(shopId, adId), next);
      return next;
    }),
    remove: (shopId, adId) => platform.remove(adPath(shopId, adId)),
  };
}

export function hostedAds({ env = {}, platform, registry, auditLog, googleLink = null, social = null, fetch, now = () => Date.now(), log = console.error }) {
  let config;
  try { config = readAdsConfig(env); } catch (error) {
    log(`Ads are off: ${error.message}`);
    return null;
  }
  const drivers = {
    ...(googleLink?.config?.app && googleLink.config.adsAccess !== "off" ? { google: createGoogleAds({ google: googleLink.google, tokens: googleLink.link.tokens, now }) } : {}),
    ...(social?.offered("meta") ? { meta: createMetaAds({ social, now }) } : {}),
    ...(social?.offered("pinterest") ? { pinterest: createPinterestAds({ social, now }) } : {}),
    ...(social?.offered("tiktokads") ? { tiktok: createTikTokAds({ social, now }) } : {}),
    ...(social?.offered("snapchat") ? { snapchat: createSnapchatAds({ social, now }) } : {}),
    ...(social?.offered("reddit") ? { reddit: createRedditAds({ social, now }) } : {}),
  };
  const store = adsStore(platform);
  const service = createAdsService({ drivers, store, registry, auditLog, config, fetch, now });
  const off = (by) => async (shop) => {
    const { stillRunning } = await service.pauseAll(shop.shopId, { by });
    // The sweep runs a failed hook again, so an ad that wouldn't stop is tried until it does.
    if (stillRunning) throw new Error(`${stillRunning} of ${shop.shopId}'s ads couldn't be paused`);
  };
  return {
    config, service, handle: (request) => handleAds(request, { service }),
    /** A paused shop can't sell and a closed one is gone: neither keeps paying for ads (services/billing/closing.js). */
    closingHooks: { onPause: [off("closed")], onClose: [off("closed")] },
    /** A deleted shop's records go too (services/billing/eraser.js). */
    async forget(shopId) { for (const ad of await store.list(shopId)) await store.remove(shopId, ad.adId); },
  };
}
