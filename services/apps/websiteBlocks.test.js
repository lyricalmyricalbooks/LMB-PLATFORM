// Blocks apps offer for a press's website (plan "Studio to Shopify/Squarespace level", phase 4.5): the maker gives a
// name, an https address and a height; the shop's settings list the blocks of its active installs, written after every
// install, removal and approval; a removed app's block leaves at once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApi } from "../../signup/api.js";
import { fakeVerifyIdToken } from "../../signup/fakes.js";
import { platformSettings } from "../settings.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { fakeShopData } from "../../accounts/fakes.js";
import { fakeAppInstallStores, fakeAppStore } from "./fakes.js";
import { BLOCK_HEIGHT, blockOf, createAppMakers, detailsFrom } from "./makers.js";
import { createAppInstalls } from "./installs.js";
import { createWebsiteBlocks } from "./websiteBlocks.js";
import { appInstallPublicRoutes, appInstallRoutes, appMakerRoutes, appStorePublicRoutes } from "./routes.js";

const MAKER = { uid: "uid-maker", email: "dev@tools.example", email_verified: true };
const OWNER = { uid: "uid-ada", email: "ada@moth.example", email_verified: true };
const ADMIN = { uid: "uid-admin", email: "team@platform.example", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(Date.now() / 1000) };
const RETURN = "https://tools.example/installed";
const APP = {
  name: "Kind Words", tagline: "Reviews on your pages", category: "website", supportEmail: "help@tools.example",
  returnAddresses: [RETURN], scopes: ["read_products"], blockName: "Reviews", blockAddress: "https://tools.example/block", blockHeight: 420,
};

function world() {
  const stores = { apps: fakeAppStore(), ...fakeAppInstallStores() };
  const now = () => new Date("2026-12-02T12:00:00Z");
  const shopData = fakeShopData();
  let k = 0;
  const blocks = createWebsiteBlocks({ installs: stores.installs, apps: stores.apps, shopData });
  const makers = createAppMakers({ store: stores.apps, admins: ["team@platform.example"], now, onListed: (appId) => blocks.refreshApp(appId) });
  const installs = createAppInstalls({
    apps: stores.apps, makers, installs: stores.installs, codes: stores.codes, registry: fakeRegistry(), auditLog: fakeAuditLog(), now,
    roleIn: async (person, shopId) => (person.email === OWNER.email && shopId === "moth-press" ? "owner" : null), newKey: () => `cak_key${(k += 1)}`,
    onChanged: (shopId) => blocks.refresh(shopId),
  });
  const api = createApi({
    signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}),
    routes: { ...appMakerRoutes(makers), ...appInstallRoutes(installs) }, publicRoutes: { ...appStorePublicRoutes(makers), ...appInstallPublicRoutes(installs) },
  });
  const ask = async (claims, method, path, body) => api({ method, path, body, headers: claims ? { Authorization: `Bearer ${JSON.stringify(claims)}` } : {} });
  return { ask, installs, shopData, stores };
}

async function installed(w, details = APP) {
  const { app, secret } = (await w.ask(MAKER, "POST", "/api/apps/maker/create", details)).body;
  await w.ask(MAKER, "POST", "/api/apps/maker/submit", { appId: app.appId });
  await w.ask(ADMIN, "POST", "/api/control/apps/approve", { appId: app.appId });
  const yes = await w.ask(OWNER, "POST", "/api/apps/install/approve", { appId: app.appId, shopId: "moth-press", returnAddress: RETURN, state: "s" });
  const code = new URL(yes.body.redirect).searchParams.get("code");
  const swap = await w.ask(null, "POST", "/api/apps/oauth/token", { appId: app.appId, secret, code, returnAddress: RETURN });
  assert.equal(swap.status, 200, JSON.stringify(swap.body));
  return app.appId;
}

test("a maker's block: name, a public https address and a height, all or nothing", () => {
  const base = { ...APP };
  assert.deepEqual(blockOf(detailsFrom(base)), { name: "Reviews", address: "https://tools.example/block", height: 420 });
  assert.equal(blockOf(detailsFrom({ ...base, blockName: "", blockAddress: "" })), null);
  assert.equal(detailsFrom({ ...base, blockHeight: undefined }).blockHeight, BLOCK_HEIGHT.fallback);
  for (const [field, value] of [["blockAddress", "http://tools.example/block"], ["blockAddress", "https://127.0.0.1/block"], ["blockName", ""], ["blockHeight", 5000]]) {
    assert.throws(() => detailsFrom({ ...base, [field]: value }), (e) => Boolean(e.problems?.[field]), field);
  }
});

test("installing writes the block to the shop's website settings, keeping what else is there", async () => {
  const w = world();
  await w.shopData.set("moth-press", "settings/website", { storeName: "Moth Press" });
  const appId = await installed(w);
  const settings = await w.shopData.get("moth-press", "settings/website");
  assert.equal(settings.storeName, "Moth Press");
  assert.deepEqual(settings.appBlocks, [{ appId, appName: "Kind Words", name: "Reviews", address: "https://tools.example/block", height: 420 }]);
  const store = await w.ask(null, "GET", "/api/apps/store");
  assert.equal(store.body.apps.find((a) => a.appId === appId)?.blockName, "Reviews", "the store says the app offers a block");
  const shopRows = await w.installs.installedOn("moth-press");
  assert.deepEqual(shopRows[0].block, { name: "Reviews", address: "https://tools.example/block", height: 420 });
});

test("removing the app takes its block off the website at once; an app without a block adds none", async () => {
  const w = world();
  const appId = await installed(w);
  await installed(w, { ...APP, name: "Plain Tool", blockName: "", blockAddress: "" });
  assert.equal((await w.shopData.get("moth-press", "settings/website")).appBlocks.length, 1);
  await w.installs.removeForShop("moth-press", appId, "ada@moth.example");
  assert.deepEqual((await w.shopData.get("moth-press", "settings/website")).appBlocks, []);
});

test("a newly approved block reaches every shop that has the app", async () => {
  const w = world();
  const appId = await installed(w);
  await w.ask(MAKER, "POST", "/api/apps/maker/update", { appId, blockName: "Reviews and stars", blockHeight: 500 });
  await w.ask(MAKER, "POST", "/api/apps/maker/submit", { appId });
  assert.equal((await w.shopData.get("moth-press", "settings/website")).appBlocks[0].name, "Reviews", "an edit waits for approval");
  await w.ask(ADMIN, "POST", "/api/control/apps/approve", { appId });
  assert.deepEqual((await w.shopData.get("moth-press", "settings/website")).appBlocks.map((b) => [b.name, b.height]), [["Reviews and stars", 500]]);
});
