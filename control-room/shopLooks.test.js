// The look a live website wears: admins only; the published look, a different one waiting in Studio's draft, the welcome's
// pick and whether it was never published; across presses, live websites only (no test shop, no stockroom-only plan),
// counted per look; a shop that can't be read is named, not fatal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEMPLATES, TEMPLATE_DETAIL_NAMES, createShopLooks, lookOf, lookTally, mixTally, sampleSections, shopLooksRoutes } from "./shopLooks.js";
import { MIX_WORDS, websiteChoices } from "./ui/offerUi.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeShopData } from "../accounts/fakes.js";
import { fakeRegistry } from "../setup/fakes.js";
import { createApi } from "../signup/api.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { platformSettings } from "../services/settings.js";

const NOW = Date.parse("2026-11-04T12:00:00Z");
const ADMIN = { uid: "uid-admin", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const PRESS = { uid: "uid-owner", email: "owner@example.com", email_verified: true };
const marquee = { themeStyle: "marquee", themeBase: { id: "marquee", name: "Marquee", look: {}, sig: "x" } };

async function world() {
  const registry = fakeRegistry();
  await registry.createShop("moth", { shopId: "moth", status: "live", plan: "both" });
  await registry.createShop("wasp", { shopId: "wasp", status: "live", plan: "shop" });
  await registry.createShop("newt", { shopId: "newt", status: "live", plan: "shop" });
  await registry.createShop("stock", { shopId: "stock", status: "live", plan: "stockroom" });
  await registry.createShop("lmb-test-shop", { shopId: "lmb-test-shop", status: "live", plan: "both", testShop: true });
  await registry.createShop("new-press", { shopId: "new-press", status: "making", plan: "both" });
  const shopData = fakeShopData();
  await shopData.set("moth", "settings/website", { design: marquee, designPublishedAt: "2026-11-01T10:00:00Z" });
  await shopData.set("moth", "themes/workspace", { draft: { themeBase: { id: "atlas", name: "Atlas" } }, rev: 3 });
  await shopData.set("moth", "firstWeek/start", { welcome: { theme: "marquee", at: "2026-10-30T09:00:00Z", adminLook: "paper" } });
  await shopData.set("wasp", "settings/website", { design: marquee, designPublishedAt: "2026-11-02T10:00:00Z" });
  await shopData.set("newt", "settings/website", { design: {} });
  await shopData.set("newt", "themes/workspace", { draft: { themeBase: { id: "index", name: "Index" } } });
  await shopData.set("newt", "firstWeek/start", { welcome: { theme: "index", at: "2026-11-03T09:00:00Z", skipped: true } });
  const desk = createShopLooks({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), registry, shopData, now: () => new Date(NOW) });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: shopLooksRoutes(desk), log: () => {} });
  const ask = (claims, method, path, body) => api({ method, path, body, headers: { Authorization: `Bearer ${JSON.stringify(claims)}` } });
  return { desk, ask, shopData };
}

test("only platform admins see a shop's look, or the looks across presses", async () => {
  const w = await world();
  assert.equal((await w.ask(PRESS, "POST", "/api/control/shop-look", { shopId: "moth" })).status, 403);
  assert.equal((await w.ask(PRESS, "GET", "/api/control/live-looks")).status, 403);
  assert.equal((await w.ask(ADMIN, "POST", "/api/control/shop-look", { shopId: "nope" })).status, 404);
  assert.equal((await w.ask(ADMIN, "POST", "/api/control/shop-look", { shopId: "moth" })).status, 200);
});

test("a shop's look: what shoppers see, a different look in the draft, and the welcome's pick", async () => {
  const w = await world();
  assert.deepEqual((await w.desk.forShop(ADMIN, { shopId: "moth" })).look, {
    live: { id: "marquee", name: "Marquee", version: 1 }, template: "marquee", templateDetails: [], publishedAt: "2026-11-01T10:00:00Z", samples: 0, draft: { id: "atlas", name: "Atlas", version: 1 },
    welcome: { theme: "marquee", at: "2026-10-30T09:00:00Z", skipped: false, adminLook: "paper" }, waiting: false,
  });
  const newt = (await w.desk.forShop(ADMIN, { shopId: "newt" })).look;
  assert.equal(newt.waiting, true, "picked in the welcome, never published");
  assert.equal(newt.welcome.skipped, true);
  assert.match((await w.desk.forShop(ADMIN, { shopId: "stock" })).words, /no website/);
  assert.equal((await w.desk.forShop(ADMIN, { shopId: "new-press" })).look, null);
  assert.deepEqual(lookOf(null, null, null), { live: null, template: null, templateDetails: [], publishedAt: null, samples: 0, draft: null, welcome: null, waiting: false });
  assert.equal(lookOf({ design: marquee }, { draft: marquee }, null).draft, null, "the same look in the draft isn't news");
});

test("across presses: live websites only, counted per look, their own designs last", async () => {
  const { looks, templates, shops, waiting, welcome, wearers, unread } = await (await world()).desk.acrossPresses(ADMIN);
  // Who wears each starter: live shops on a ready-made look, with its version and the sample sections left.
  assert.deepEqual(wearers.map((x) => [x.starter, x.version]), [["marquee", 1], ["marquee", 1]]);
  for (const x of wearers) assert.equal(typeof x.samples, "number");
  assert.deepEqual(welcome, { picked: 1, skipped: 1 });
  assert.deepEqual(templates, [{ id: "marquee", count: 2 }, { id: "", count: 1 }]);
  assert.equal(shops, 3, "no test shop, no stockroom-only plan, nothing not live");
  assert.equal(waiting, 1);
  assert.deepEqual(unread, []);
  assert.deepEqual(looks, [{ id: "marquee", name: "Marquee", count: 2, versions: { 1: 2 } }, { id: "", name: "", count: 1, versions: {} }]);
  assert.deepEqual(lookTally([]), []);
});

test("starter versions: each live shop counted on the version it started from (none recorded is version 1)", () => {
  const live = (version) => lookOf({ design: { themeBase: { id: "aurel-editorial", name: "Aurel Pink", ...(version ? { version } : {}) } } }, null, null);
  assert.deepEqual(lookTally([live(2), live(2), live(undefined), live(1)]), [{ id: "aurel-editorial", name: "Aurel Pink", count: 4, versions: { 1: 2, 2: 2 } }]);
});

test("Mix your own: counted apart from the starters, with what those shops chose in it", async () => {
  const mixed = (name, mix) => ({ design: { themeBase: { id: "mix-your-own", name, mix } } });
  const looks = [mixed("Big photo", { feel: "calm", colour: "forest", opening: "photo" }), mixed("Side by side", { feel: "calm", colour: "logo", opening: "beside" }), mixed("Odd", {}), { design: marquee }, { design: {} }].map((s) => lookOf(s, null, null));
  const mixes = mixTally(looks);
  assert.deepEqual(mixes, { count: 3, feel: [{ id: "calm", count: 2 }], colour: [{ id: "forest", count: 1 }, { id: "logo", count: 1 }], opening: [{ id: "beside", count: 1 }, { id: "photo", count: 1 }] });
  assert.equal(lookTally(looks).find((l) => l.id === "mix-your-own").name, "Mix your own");
  const worn = { looks: lookTally(looks), mixes, shops: 5 };
  assert.deepEqual(websiteChoices(worn, [{ id: "marquee", name: "Marquee" }, { id: "atlas", name: "Atlas" }]), { shops: 5, starter: 1, mix: 3, other: 1, top: [{ name: "Marquee", n: 1 }] });
  assert.equal(websiteChoices(worn, []).other, 2, "a look no longer offered counts as something else");
  assert.deepEqual(websiteChoices({ looks: [], shops: 0 }, []), { shops: 0, starter: 0, mix: 0, other: 0, top: [] });
  const w = await world();
  await w.shopData.set("newt", "settings/website", mixed("Big photo", { feel: "bold", colour: "ink", opening: "photo" }));
  const across = await w.desk.acrossPresses(ADMIN);
  assert.equal(across.mixes.count, 1);
  assert.ok(!across.wearers.some((x) => x.shopId === "newt"));
});

test("Mix your own's words are the shop's own", () => {
  const ts = readFileSync(new URL("../apps/shop/src/app/admin/studio/starterMaker/mixYourOwn.ts", import.meta.url), "utf8");
  const listed = (name) => Object.fromEntries([...ts.slice(ts.indexOf(name)).split(/^\];/m)[0].matchAll(/^  \{ id: "(\w+)", name: "([^"]+)"/gm)].map((m) => [m[1], m[2]]));
  assert.deepEqual(MIX_WORDS.feel, listed("export const FEELS"));
  assert.deepEqual(MIX_WORDS.colour, { ...listed("export const MIX_COLOURS"), logo: "Their logo's colours" });
  assert.deepEqual(MIX_WORDS.opening, listed("const OPENINGS"));
});

test("a shop that can't be read is named, not fatal", async () => {
  const w = await world();
  const get = w.shopData.get;
  w.shopData.get = async (shopId, path) => { if (shopId === "wasp") throw new Error("permission denied"); return get(shopId, path); };
  const { shops, unread } = await w.desk.acrossPresses(ADMIN);
  assert.equal(shops, 2);
  assert.deepEqual(unread.map((u) => u.shopId), ["wasp"]);
});

test("the shop drawer and the Setting up page show the looks, and both web doors serve the routes", () => {
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  assert.match(app, /"\/control\/shop-look"/);
  assert.match(app, /"\/control\/live-looks"/);
  assert.match(app, /"Website look"/);
  const joining = readFileSync(new URL("./ui/joiningUi.js", import.meta.url), "utf8");
  assert.match(joining, /"Websites shops wear"/);
  assert.match(joining, /"Full templates live shops show"/);
  for (const door of ["../server/world.js", "../walkthrough/world.js"]) assert.match(readFileSync(new URL(door, import.meta.url), "utf8"), /shopLooksRoutes\(shopLooks\)/, door);
});

test("the template list matches the shop's own", () => {
  const ts = readFileSync(new URL("../apps/shop/src/app/features/site/templateStyles.ts", import.meta.url), "utf8");
  // The shop keeps its templates as TEMPLATE_STYLES rows ({ id, label }), with TEMPLATE_STYLE_IDS made from them.
  const list = /TEMPLATE_STYLES = \[([\s\S]*?)\r?\n\];/.exec(ts)?.[1] ?? "";
  const ids = [...list.matchAll(/\bid: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...TEMPLATES], ids);
  assert.equal(lookOf({ design: { themeStyle: "default" } }, null, null).template, null, "the plain look is no template");
});

test("the template details match the shop's Reset template details, and the record names the ones changed", () => {
  const ts = readFileSync(new URL("../apps/shop/src/app/admin/studio/templateNote.ts", import.meta.url), "utf8");
  const block = /TEMPLATE_DETAIL_NAMES[^=]*=\s*\{([\s\S]*?)\};/.exec(ts)?.[1] ?? "";
  const shop = Object.fromEntries([...block.matchAll(/(\w+): "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual({ ...TEMPLATE_DETAIL_NAMES }, shop);
  assert.deepEqual(lookOf({ design: { themeStyle: "shelf", templateCardTilt: 2, templateFrameWidth: 0, templateRuleWidth: "" } }, null, null).templateDetails, ["photo frames", "card tilt"]);
  assert.deepEqual(lookOf({ design: {} }, null, null).templateDetails, []);
});

test("counts the starter website's sample sections still on the published website", () => {
  const design = {
    heroPage: { sections: [{ id: "a", sample: true }, { id: "b" }] },
    globalSections: [{ id: "c", sample: true }],
    productPage: { sections: [] },
    themeBase: { id: "juniper-slow-season", name: "Slow Season" },
  };
  assert.equal(sampleSections(design), 2);
  assert.equal(sampleSections(null), 0);
  assert.equal(lookOf({ design }, null, null).samples, 2);
});
