// Marketing › Ads: the shop's side of the platform's ads service (LMB-PLATFORM services/ads, PLATFORM_ADS_URL). The
// platform holds the connections and makes, pauses and ends every ad in the owner's own ad account; this passes the
// admin's steps on, as this shop, with its service key. Nothing is kept here. Admin-only.
//
//   body { action: "ads", step, ... }
//     status                     is it on, the places that take ads, and the shop's ads with their figures
//     ready { place }            can this place take an ad now: its currency and least a day, or what is missing
//     start { adId, place, name, productIds, words, audience, daily, end, total }
//                                `total` is the amount the owner saw; the platform never lets an ad pass it
//     pause | resume | end { adId }
//     change { adId, daily, end, total }
//
// A chosen product is sent as its lines in the shop's own product list, which is how every company knows it. Without
// PLATFORM_ADS_URL `status` answers { enabled: false } and the Ads page stays out of the menu.
const { shopCountry } = require("./shopMoney");
const { extraOn } = require("./shared/extraFeatures");
const FEED_FILE = "social-product-feed.csv";
const STEPS = Object.freeze({ status: "ads.status", ready: "ads.ready", start: "ads.start", pause: "ads.pause", resume: "ads.resume", end: "ads.end", change: "ads.change" });
/** Where each company's tracking code is saved, in settings/website.analytics (src/app/lib/adPixels.ts, the same names). */
const PIXEL_FIELDS = Object.freeze({ meta: "metaPixelId", pinterest: "pinterestTagId", tiktok: "tiktokPixelId", snapchat: "snapchatPixelId", reddit: "redditPixelId" });
const DOC_ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_PRODUCTS = 50;

class StepError extends Error {
  constructor(status, code, message, link) { super(message); this.status = status; this.code = code; this.link = link; }
}
const bad = (message) => new StepError(400, "bad_request", message);
const text = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");

/** A product's lines in the product list: one for each choice, or its own (src/app/lib/feedItemId.mjs, the same rule). */
function itemIdsOf(book) {
  const variants = Array.isArray(book.variants) ? book.variants.filter((v) => v && v.id && v.notMade !== true) : [];
  return (variants.length ? variants.map((v) => `${book.id}_${v.id}`) : [String(book.id)]).map((id) => id.slice(0, 50));
}

function adsActions({ url, shopId, serviceKey, requireAdmin, db, siteUrl, fetch = globalThis.fetch, timeoutMs = 60000 }) {
  const site = () => (typeof siteUrl === "function" ? siteUrl() : siteUrl).replace(/\/+$/, "");

  async function platform(op, args) {
    const key = serviceKey();
    if (!url) throw new StepError(409, "not_available", "Ads aren't available for this shop yet.");
    if (!key) throw new StepError(503, "not_connected", "This shop isn't connected to the platform yet.");
    let response;
    try {
      response = await fetch(`${url}/shop`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shop-Id": shopId(), Authorization: `Bearer ${key}` },
        body: JSON.stringify({ op, args }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      console.error("Ads service unreachable:", err?.message || err);
      throw new StepError(502, "unreachable", "The platform didn't answer. Look at your ads again in a minute before you retry.");
    }
    const answer = await response.json().catch(() => null);
    if (!response.ok) {
      const status = response.status >= 400 && response.status < 500 ? response.status : 502;
      throw new StepError(status, answer?.error?.code || "platform_error", answer?.error?.message || "The platform couldn't do that just now.", answer?.error?.link);
    }
    return answer ?? {};
  }

  async function chosen(productIds) {
    const ids = Array.isArray(productIds) ? [...new Set(productIds)] : [];
    if (!ids.length) throw bad("Choose at least one product.");
    if (ids.length > MAX_PRODUCTS || ids.some((id) => typeof id !== "string" || !DOC_ID.test(id))) throw bad(`Choose up to ${MAX_PRODUCTS} products.`);
    const snaps = await Promise.all(ids.map((id) => db.collection("books").doc(id).get()));
    return snaps.map((snap, i) => {
      const book = snap.exists ? { ...snap.data(), id: ids[i] } : null;
      if (!book || !book.slug) throw bad("One of those products isn't on your website any more. Take it out and try again.");
      return { id: ids[i], title: text(book.title, 200), itemIds: itemIdsOf(book).slice(0, 100) };
    });
  }

  /** The shop's own code at that company, which is how it knows who visited. */
  function pixelOf(place, website) {
    if (!Object.hasOwn(PIXEL_FIELDS, place)) return "";
    return text(website.analytics?.[PIXEL_FIELDS[place]], 40).trim();
  }

  async function argsOf(step, body) {
    const money = { daily: Number(body.daily), end: text(body.end, 10), total: Number(body.total) };
    if (step === "status") return {};
    if (step === "ready") return { place: text(body.place, 20) };
    if (step === "change") return { adId: text(body.adId, 40), ...money };
    if (step !== "start") return { adId: text(body.adId, 40) };
    // Off in Extra features: no new ads. Ones already made can still be read, paused, changed and ended.
    const website = (await db.collection("settings").doc("website").get()).data?.() || {};
    if (!extraOn(website, "ads")) throw new StepError(409, "switched_off", "Ads is switched off for your shop. Switch it on in Settings, under Extra features.");
    return {
      adId: text(body.adId, 40), place: text(body.place, 20), name: text(body.name, 200), words: text(body.words, 500), audience: text(body.audience, 20), ...money,
      products: await chosen(body.productIds), pixel: pixelOf(text(body.place, 20), website), country: shopCountry(), feedUrl: `${site()}/${FEED_FILE}`, link: `${site()}/`,
    };
  }

  async function handleAds(req, res) {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const step = body.step;
    if (!Object.hasOwn(STEPS, step)) { res.status(400).json({ error: "Unknown step.", code: "bad_request" }); return; }
    if (step === "status" && !url) { res.json({ enabled: false, places: [], ads: [] }); return; }
    try {
      res.json(await platform(STEPS[step], await argsOf(step, body)));
    } catch (err) {
      if (err instanceof StepError) { res.status(err.status).json({ error: err.message, code: err.code, ...(err.link ? { link: err.link } : {}) }); return; }
      console.error("Ads step failed:", err);
      res.status(500).json({ error: "Something went wrong. Try again in a minute.", code: "failed" });
    }
  }
  return { handleAds };
}

module.exports = { adsActions, itemIdsOf, STEPS, PIXEL_FIELDS };
