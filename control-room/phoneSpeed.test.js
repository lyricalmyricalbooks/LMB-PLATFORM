// Websites › Speed on phones: what Google's answer becomes, which shops are timed each night, which product a heavy photo
// is on, and that a test Google couldn't do keeps the last good figure.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SPEED_RECORD, createPhoneSpeed, isSlow, photoKey, readSpeed } from "./phoneSpeed.js";
import { fakePlatformState } from "./fakes.js";
import { fakeShopData } from "../accounts/fakes.js";
import { slowNote } from "./ui/morningUi.js";

const NOW = Date.parse("2026-12-23T10:15:00Z");
const ago = (days) => new Date(NOW - days * 86_400_000).toISOString();
const ADMIN = { uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const PHOTO = "https://firebasestorage.googleapis.com/v0/b/x/o/shops%2Fkestrel%2Fproducts%2F1791667400437-01-1600w.webp?alt=media&token=t";
const google = (ms, images = []) => ({ lighthouseResult: { audits: { "largest-contentful-paint": { numericValue: ms }, "network-requests": { details: { items: [{ url: "https://a.example/app.js", resourceType: "Script", transferSize: 900_000 }, ...images.map(([url, transferSize]) => ({ url, transferSize, resourceType: "Image" }))] } } } } });
const live = (shopId, more = {}) => ({ shopId, pressName: shopId, status: "live", plan: "both", billing: { access: "open" }, ...more });

function world(rows, answers) {
  const data = fakeShopData();
  const state = fakePlatformState();
  const asked = [];
  const fetch = async (url) => { const site = new URL(url).searchParams.get("url"); asked.push(site); const answer = answers(site); return new Response(JSON.stringify(answer)); };
  return { data, state, asked, desk: createPhoneSpeed({ admins: ["admin@example.com"], registry: { listShops: async () => rows, getProfile: async (id) => ({ siteUrl: `https://${id}.example/` }) }, shopData: data, state, fetch, now: () => new Date(NOW) }) };
}

test("Google's answer becomes seconds, a weight and the heavy photos, biggest first", () => {
  assert.deepEqual(readSpeed(google(5_812, [["https://a.example/small.webp", 40_000], ["https://a.example/b.jpg", 700_000], ["https://a.example/c.jpg", 8_200_000]])),
    { seconds: 5.8, weight: 9_840_000, photos: [{ url: "https://a.example/c.jpg", bytes: 8_200_000 }, { url: "https://a.example/b.jpg", bytes: 700_000 }] });
  assert.deepEqual(readSpeed({ error: { message: "Quota exceeded" } }), { error: "Quota exceeded" });
  assert.equal(readSpeed(null).error, "Google couldn’t open the page.");
  assert.equal(photoKey(PHOTO), "1791667400437-01");
  assert.deepEqual([4, 4.1].map((seconds) => isSlow({ seconds })), [false, true]);
});

test("a night times new shops, week-old ones and slow ones, names the product, and drops closed shops", async () => {
  const { data, state, asked, desk } = world(
    [live("kestrel"), live("fresh"), live("week"), live("resting", { billing: { access: "paused" } }), live("shut", { billing: { access: "closed" } }), live("new")],
    (site) => google(site.includes("kestrel") ? 5_800 : 2_000, site.includes("kestrel") ? [[PHOTO, 8_200_000]] : []));
  await data.set("kestrel", "books/q", { title: "The Quiet Field", photos: [{ url: PHOTO.replace("-1600w.webp", ".png") }] });
  await state.set(SPEED_RECORD, { at: ago(1), shops: { kestrel: { at: ago(1), seconds: 6 }, fresh: { at: ago(2), seconds: 2 }, week: { at: ago(7), seconds: 2 }, shut: { at: ago(1), seconds: 9 } } });
  assert.deepEqual(await desk.run(), { tested: 3, failed: 0, slow: 1 });
  assert.deepEqual(asked.sort(), ["https://kestrel.example/", "https://new.example/", "https://week.example/"]);
  const view = await desk.view(ADMIN);
  assert.deepEqual(view.shops.map((s) => s.shopId), ["kestrel", "fresh", "new", "week"]);
  assert.equal(view.shops[0].photos[0].title, "The Quiet Field");
  assert.deepEqual(view.paused, ["resting"]);
  const note = slowNote(view.shops[0])("Kit", "Pat");
  assert.match(note.body, /^Hi Kit,\n\nYour home page takes about 6 seconds.*one big photo:\n\n• The Quiet Field, 8\.2 MB\n\nTo fix it, open it/s);
});

test("a failed test keeps the last good figure, and by hand it says to try again", async () => {
  const { state, desk } = world([live("kestrel")], () => ({ error: { message: "Quota exceeded" } }));
  await state.set(SPEED_RECORD, { at: ago(8), shops: { kestrel: { at: ago(8), seconds: 2.2, photos: [] } } });
  assert.equal((await desk.run()).failed, 1);
  const kept = (await state.get(SPEED_RECORD)).shops.kestrel;
  assert.deepEqual([kept.seconds, kept.at, kept.error, kept.triedAt], [2.2, ago(8), "Quota exceeded", new Date(NOW).toISOString()]);
  assert.equal((await desk.run()).tested, 0, "not again the same night");
  await assert.rejects(desk.check(ADMIN, { shopId: "kestrel" }), /try again in a few minutes/i);
  await assert.rejects(desk.check(ADMIN, { shopId: "nobody" }), /no open website/);
});
