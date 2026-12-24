// The marketplaces service as the hosted server runs it (server/world.js, at /api/marketplaces), with its records in the
// platform's database (never a shop's folder: a shop reads its listings only through the door).
//
//   shopListings/<shop id>~<place>~<product id>   one product listed in one place: its choices, their prices and copies
//   shopMarkets/<shop id>~<place>                 when the place was last read, what went wrong, whose details to remove
//   marketplaceBuyers/<place>~<fingerprint>       which shops sold to a member there (a fingerprint, never the name)
//
//   hostedMarketplaces({ env, platform, registry, auditLog, social, now, log })
//     -> { service, handle(request), closingHooks, forget(shopId) }, or null when MARKETPLACE_PLACES is wrong
import { createMarketplacesService } from "./marketplaces.js";
import { readMarketplacesConfig } from "./config.js";
import { placeCalls } from "./connection.js";
import { createAmazon } from "./amazon.js";
import { createEbay } from "./ebay.js";
import { handleMarketplaces } from "./http.js";
import { createNotices } from "./notices.js";

const SHOP_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
const PLACE = /^[a-z]{2,20}$/;
const PRODUCT_ID = /^[A-Za-z0-9_-]{1,64}$/;
const BUYER = /^[0-9a-f]{64}$/;
const shop = (shopId) => { if (!SHOP_ID.test(String(shopId ?? ""))) throw new Error("not a shop id"); return shopId; };
const at = (place) => { if (!PLACE.test(String(place ?? ""))) throw new Error("not a place"); return place; };
const listingPath = (shopId, place, productId) => {
  if (!PRODUCT_ID.test(String(productId ?? ""))) throw new Error("not a product");
  return `shopListings/${shop(shopId)}~${at(place)}~${productId}`;
};
const marketPath = (shopId, place) => `shopMarkets/${shop(shopId)}~${at(place)}`;
const buyerPath = (place, buyer) => { if (!BUYER.test(String(buyer))) throw new Error("not a buyer"); return `marketplaceBuyers/${at(place)}~${buyer}`; };

export function marketplacesStore(platform) {
  const rows = async (collection, where, limit) => (await platform.query(collection, { where, limit })).map((r) => r.data);
  const list = async (shopId, place = null) => (await rows("shopListings", [["shopId", "==", shop(shopId)]], 2500)).filter((l) => !place || l.place === place);
  return {
    list,
    get: (shopId, place, productId) => platform.get(listingPath(shopId, place, productId)),
    /** Takes a product for listing: not while another try is fresh. What was known of it stays. */
    async claim(shopId, place, productId, record, { staleBefore, most }) {
      const path = listingPath(shopId, place, productId);
      if (!(await platform.get(path)) && (await list(shopId)).length >= most) return { claimed: false, full: true };
      return platform.transaction(async (tx) => {
        const existing = (await tx.get(path)) ?? null;
        if (existing?.state === "listing" && existing.listingAt > staleBefore) return { claimed: false, existing };
        // A try that died half-way says "listing": what it was before that is what a failure goes back to.
        const was = existing?.state === "listing" ? existing.was ?? null : existing?.state ?? null;
        tx.set(path, { ...(existing ?? {}), ...record, was });
        return { claimed: true, existing: existing ? { ...existing, state: was } : null };
      });
    },
    patch: (shopId, place, productId, make) => platform.transaction(async (tx) => {
      const path = listingPath(shopId, place, productId);
      const latest = await tx.get(path);
      if (!latest) throw new Error("that listing is gone");
      const next = { ...latest, ...make(latest) };
      tx.set(path, next);
      return next;
    }),
    /** Changes a place's note only when `make` answers something, so a quiet place costs no write. */
    note: (shopId, place, make) => platform.transaction(async (tx) => {
      const path = marketPath(shopId, place);
      const latest = (await tx.get(path)) ?? { shopId, place };
      const change = make(latest);
      if (!change) return latest;
      const next = { ...latest, ...change };
      tx.set(path, next);
      return next;
    }),
    notes: (shopId) => rows("shopMarkets", [["shopId", "==", shop(shopId)]], 20),
    addBuyer: (place, buyer, shopId) => platform.transaction(async (tx) => {
      const path = buyerPath(place, buyer);
      const known = (await tx.get(path)) ?? { place, shops: [] };
      if (!known.shops.includes(shop(shopId))) tx.set(path, { ...known, shops: [...known.shops, shopId] });
    }),
    /** A member closed their account: each shop that sold to them is told, and the fingerprint goes. */
    async eraseBuyer(place, buyer) {
      const path = buyerPath(place, buyer);
      const known = await platform.get(path);
      if (!known) return 0;
      for (const shopId of known.shops) await this.note(shopId, place, (m) => ({ erase: [...new Set([...(m.erase ?? []), buyer])].slice(-500) }));
      await platform.remove(path);
      return known.shops.length;
    },
    async forget(shopId) {
      for (const l of await list(shopId)) await platform.remove(listingPath(shopId, l.place, l.productId));
      for (const m of await this.notes(shopId)) await platform.remove(marketPath(shopId, m.place));
    },
  };
}

export function hostedMarketplaces({ env = {}, platform, registry, auditLog, social = null, now = () => Date.now(), log = console.error }) {
  let config;
  try { config = readMarketplacesConfig(env); } catch (error) {
    log(`Marketplaces are off: ${error.message}`);
    return null;
  }
  const drivers = Object.fromEntries(Object.entries({ ebay: createEbay, amazon: createAmazon }).filter(([place]) => social?.offered(place)).map(([place, create]) => [place, create({ withPlace: placeCalls(social, place), now })]));
  const store = marketplacesStore(platform);
  const service = createMarketplacesService({ drivers, store, registry, auditLog, config, now });
  const publicKey = social?.appCall ? (id) => social.appCall("ebay", `/commerce/notification/v1/public_key/${encodeURIComponent(id)}`) : null;
  const notices = createNotices({ config, store, publicKey, now, log });
  const down = async (row) => {
    const { stillUp, lost } = await service.endAll(row.shopId);
    // The sweep runs a failed hook again, so a listing that wouldn't come down is tried until it does.
    if (stillUp && !lost) throw new Error(`${stillUp} of ${row.shopId}'s marketplace listings are still up`);
  };
  return {
    config, service, handle: (request) => handleMarketplaces(request, { service, notices }),
    /** A paused shop can't send what sells and a closed one is gone: neither keeps selling anywhere (services/billing/closing.js). */
    closingHooks: { onPause: [down], onClose: [down] },
    forget: (shopId) => store.forget(shopId),
  };
}
