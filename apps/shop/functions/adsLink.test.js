// Marketing › Ads, the shop's side: only an admin, as this shop with its own key, products as their lines in the shop's
// product list, and the address and country from the shop itself, never from the browser.
import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import { feedItemId } from "../src/app/lib/feedItemId.mjs";
const require = createRequire(import.meta.url);
import { AD_FIELDS } from "../src/app/lib/adPixels.ts";
const { adsActions, itemIdsOf, PIXEL_FIELDS } = require("./adsLink.js");

const SITE = "https://moth-press.web.app";
const BOOKS = {
  mug: { title: "Mug", slug: "mug" },
  shirt: { title: "Shirt", slug: "shirt", variants: [{ id: "s" }, { id: "m" }, { id: "xl", notMade: true }] },
  gone: { title: "No page" },
};
function make({ on = true, url = "https://platform.example/api/ads", answer = () => [200, { ok: true }] } = {}) {
  const calls = [];
  const at = { books: BOOKS, settings: { website: { extras: { ads: on }, analytics: { metaPixelId: "1234567890123" } } } };
  const db = { collection: (name) => ({ doc: (id) => ({ get: async () => ({ exists: !!at[name][id], data: () => at[name][id] }) }) }) };
  const { handleAds } = adsActions({
    url, shopId: () => "moth-press", serviceKey: () => "key-1", db, siteUrl: () => `${SITE}/`,
    requireAdmin: async (req, res) => (req.admin ? { email: "owner@example.com" } : (res.status(403).json({ error: "no" }), null)),
    fetch: async (to, init) => {
      calls.push({ to, headers: init.headers, ...JSON.parse(init.body) });
      const got = answer();
      if (!got) throw new Error("offline");
      return { ok: got[0] < 300, status: got[0], json: async () => got[1] };
    },
  });
  const run = async (body, admin = true) => {
    const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(v) { this.body = v; return this; } };
    await handleAds({ body: { action: "ads", ...body }, admin }, res);
    return res;
  };
  return { run, calls };
}
const AD = { step: "start", adId: "giftsunder40", place: "google", name: "Gifts", productIds: ["mug", "shirt", "mug"], words: "", audience: "looking", daily: 10, end: "2027-01-06", total: 140 };

describe("the Ads page's steps", () => {
  test("a shop that hasn't switched Ads on makes none, but can still see, pause and end the ones it has", async () => {
    const { run, calls } = make({ on: false });
    const refused = await run(AD);
    expect([refused.statusCode, refused.body.code, calls.length]).toEqual([409, "switched_off", 0]);
    for (const step of ["status", "pause", "end"]) expect((await run({ step, adId: "giftsunder40" })).statusCode).toBe(200);
    expect(calls.map((c) => c.op)).toEqual(["ads.status", "ads.pause", "ads.end"]);
  });
  test("a product is sent as its lines in the product list, the same ids the list uses", async () => {
    expect(itemIdsOf({ id: "mug" })).toEqual([feedItemId("mug")]);
    const long = { id: "a".repeat(45), variants: [{ id: "large-blue" }] };
    expect(itemIdsOf(long)).toEqual([feedItemId(long.id, "large-blue")]);
    const { run, calls } = make();
    await run({ ...AD, feedUrl: "https://evil.example/f.csv", link: "https://evil.example", country: "RU" });
    expect(calls[0]).toMatchObject({ to: "https://platform.example/api/ads/shop", op: "ads.start", headers: { "X-Shop-Id": "moth-press", Authorization: "Bearer key-1" } });
    expect(calls[0].args).toMatchObject({
      products: [{ id: "mug", title: "Mug", itemIds: ["mug"] }, { id: "shirt", title: "Shirt", itemIds: ["shirt_s", "shirt_m"] }],
      feedUrl: `${SITE}/social-product-feed.csv`, link: `${SITE}/`, country: "CA", daily: 10, total: 140,
    });
  });

  test("the shop's own tracking code goes with it, by the names the shop saves them under", async () => {
    for (const [place, field] of Object.entries(PIXEL_FIELDS)) expect(field).toBe(AD_FIELDS[place]);
    const { run, calls } = make();
    for (const place of ["meta", "pinterest", "google"]) await run({ ...AD, place, pixel: "from-the-browser" });
    expect(calls.map((c) => c.args.pixel)).toEqual(["1234567890123", "", ""]);
  });

  test("a product with no page, no products, or a made-up id is refused before anything is sent", async () => {
    const { run, calls } = make();
    for (const productIds of [["gone"], ["nobody"], [], ["../x"], "mug"]) expect((await run({ ...AD, productIds })).statusCode).toBe(400);
    expect(calls).toEqual([]);
  });

  test("only an admin, only known steps; off without the service", async () => {
    const { run, calls } = make();
    expect((await run({ step: "status" }, false)).statusCode).toBe(403);
    expect((await run({ step: "toString" })).statusCode).toBe(400);
    expect(calls).toEqual([]);
    const off = make({ url: "" });
    expect((await off.run({ step: "status" })).body).toEqual({ enabled: false, places: [], ads: [] });
    expect((await off.run({ step: "pause", adId: "giftsunder40" })).statusCode).toBe(409);
  });

  test("the platform's own words and link come through; no answer says to look before retrying", async () => {
    const refused = make({ answer: () => [409, { error: { code: "card", message: "Add your card at Google first.", link: "https://ads.google.com" } }] });
    expect(await refused.run({ step: "ready", place: "google" })).toMatchObject({ statusCode: 409, body: { code: "card", error: "Add your card at Google first.", link: "https://ads.google.com" } });
    const down = await make({ answer: () => null }).run({ step: "pause", adId: "giftsunder40" });
    expect(down.statusCode).toBe(502);
    expect(down.body.error).toMatch(/before you retry/);
  });
});
