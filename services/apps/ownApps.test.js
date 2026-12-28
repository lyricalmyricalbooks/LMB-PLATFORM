// Colophon's own apps (code plan 26.11-26.13): they put themselves on the store with no setup step, and each one works
// from end to end through the real app store plumbing: found on the store, added with the owner's permission, connected,
// told about a paid order, answering back through the app connection, and forgetting the shop when it's removed.
// Only the outside company (Chit Chats) and the shop's own database are pretend.
import { test } from "node:test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";
import { fakeAppAlertStores, fakeAppInstallStores, fakeAppStore, fakeChitChatsStores } from "./fakes.js";
import { createAppMakers } from "./makers.js";
import { createAppInstalls } from "./installs.js";
import { createAppAlerts } from "./alerts.js";
import { createAppConnection, optOutId as optOut } from "./connection.js";
import { BUILT_IN_NAMES, createOwnApps, ownAppId, ownAppSecret } from "./ownApps.js";
import { createChitChatsApp } from "../chitchats/app.js";

const ROOT = "a-link-phrase-of-plenty-length";
const ZAPIER = { inviteUrl: "https://zapier.com/developer/public-invite/123/abc/", returnAddress: "https://zapier.com/dashboard/auth/oauth/return/App123CLIAPI/" };
const URL_ = "https://platform.example";
const OWNER = { uid: "uid-ada", email: "ada@moth.example", email_verified: true };
const ADMIN = { uid: "uid-team", email: "team@platform.example", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(Date.now() / 1000) };

test("own apps list themselves once, keep their secret, and stay off the store when an admin takes them off", async () => {
  const store = fakeAppStore();
  const own = createOwnApps({ store, root: ROOT, platformUrl: URL_, supportEmail: "support@platform.example" });
  const makers = createAppMakers({ store, admins: [ADMIN.email], ensureOwnApps: () => own.ensure() });

  const { apps } = await makers.storeList();
  assert.deepEqual(apps.map((a) => a.name), ["Chit Chats"], "on the store with nothing registered by hand; Zapier waits for its addresses");
  const appId = ownAppId("chitchats");
  assert.equal(apps[0].appId, appId);
  assert.ok(await makers.verifyClient(appId, ownAppSecret(ROOT, "chitchats")), "the secret made from the link phrase is the app's");
  assert.equal(await makers.verifyClient(appId, ownAppSecret("another-phrase-altogether", "chitchats")), null);
  assert.equal(own.appOf("chitchats").appId, appId);
  assert.equal(own.sealKeyOf("chitchats").length, 32);

  // A second process (another server, the next deploy) changes nothing.
  const again = createOwnApps({ store, root: ROOT, platformUrl: URL_, supportEmail: "support@platform.example" });
  assert.deepEqual((await again.ensure()).listed, [{ appId, changed: false }, { appId: ownAppId("zapier"), changed: false, waiting: true },
    ...BUILT_IN_NAMES.map((name) => ({ appId: ownAppId(name), changed: false }))], "the ones shops connect themselves are kept too, off the store");

  // Once Zapier has its addresses it lists itself with its logo, and comes off again if they go away.
  const withZapier = () => createOwnApps({ store, root: ROOT, platformUrl: URL_, supportEmail: "support@platform.example", zapier: ZAPIER });
  await withZapier().ensure();
  assert.equal((await makers.storeList()).apps.find((a) => a.name === "Zapier").brand, "zapier");
  await createOwnApps({ store, root: ROOT, platformUrl: URL_, supportEmail: "support@platform.example" }).ensure();
  assert.equal((await store.get(ownAppId("zapier"))).onStore, false);
  await withZapier().ensure();
  assert.equal((await store.get(ownAppId("zapier"))).onStore, true, "back once it can connect again");

  // The team's own choices stand: a logo from the review card, and taking it off the store.
  await makers.setBrand(ADMIN, { appId, brand: "mailchimp" });
  await makers.unlist(ADMIN, { appId, reason: "Paused while Chit Chats changes its address." });
  const later = createOwnApps({ store, root: ROOT, platformUrl: "https://new.platform.example", supportEmail: "support@platform.example" });
  await later.ensure();
  const kept = await store.get(appId);
  assert.equal(kept.onStore, false, "an app taken off the store isn't put back");
  assert.equal(kept.listing.details.brand, "mailchimp", "a logo set by the team stays");
  assert.equal(kept.listing.details.installAddress, "https://new.platform.example/account/chitchats.html", "details follow the platform");

  assert.deepEqual((await createOwnApps({ store, root: "short", platformUrl: URL_, supportEmail: "x@platform.example" }).ensure()).listed, [], "no secret, nothing listed");
});

/** Pretend Chit Chats: client 12345 with token tok-good-123. */
function chitChats() {
  const shipments = new Map();
  let n = 0;
  const reply = (status, body) => new Response(body ? JSON.stringify(body) : "", { status, headers: { "content-type": "application/json" } });
  const fetch = async (url, init = {}) => {
    const { pathname, searchParams } = new URL(url);
    if (!pathname.startsWith("/api/v1/clients/12345/") || init.headers?.Authorization !== "tok-good-123") return reply(401, { error: { message: "Unauthorized" } });
    if (init.method === "GET" && searchParams.get("limit") === "1") return reply(200, []);
    if (init.method === "POST") {
      const id = `CC${(n += 1)}`;
      shipments.set(id, { id, status: "unpaid", ...JSON.parse(init.body) });
      return reply(201, { shipment: shipments.get(id) });
    }
    const one = /\/shipments\/([A-Z0-9]+)$/.exec(pathname);
    return one && shipments.has(one[1]) ? reply(200, { shipment: shipments.get(one[1]) }) : reply(404, null);
  };
  return { fetch, shipments };
}

/** The whole platform side, as server/world.js wires it, with the shop's database in memory. */
function platform() {
  let clock = Date.parse("2026-11-11T12:00:00Z");
  const now = () => new Date(clock);
  const docs = new Map();
  const shopData = {
    get: async (shopId, path) => structuredClone(docs.get(`${shopId}/${path}`) ?? null),
    create: async (shopId, path, data) => {
      if (docs.has(`${shopId}/${path}`)) throw new Error("exists");
      docs.set(`${shopId}/${path}`, structuredClone(data));
    },
    list: async (shopId, collection) => [...docs].filter(([k]) => k.startsWith(`${shopId}/${collection}/`)).map(([k, data]) => ({ id: k.split("/").pop(), data: structuredClone(data) })),
    find: async (shopId, collection, { where }) => {
      const [[field, , value]] = where;
      return (await shopData.list(shopId, collection)).filter((row) => String(row.data[field] ?? "") >= value);
    },
  };
  const roles = { "ada@moth.example moth-press": "owner" };
  const roleIn = async (person, shopId) => roles[`${person.email} ${shopId}`] ?? null;
  const registry = fakeRegistry();
  registry.shops?.set?.("moth-press", { shopId: "moth-press", pressName: "Moth Press" });
  const apps = fakeAppStore();
  const { installs: installStore, codes } = fakeAppInstallStores();
  const alertStores = fakeAppAlertStores();
  const own = createOwnApps({ store: apps, root: ROOT, platformUrl: URL_, supportEmail: "support@platform.example", zapier: ZAPIER, now });
  const makers = createAppMakers({ store: apps, admins: [ADMIN.email], now, ensureOwnApps: () => own.ensure() });
  const courier = chitChats();
  const delivered = [];
  // Alerts leave by the internet; here each address is answered by the app behind it.
  const alertFetch = async (url, init) => {
    const headers = Object.fromEntries(Object.entries(init.headers).map(([k, v]) => [k.toLowerCase(), v]));
    delivered.push(JSON.parse(init.body).topic);
    const app = { [`${URL_}/api/chitchats/alerts`]: chitchats }[url];
    if (!app) return new Response("", { status: 404 });
    try {
      return new Response(JSON.stringify(await app.alert({ headers, rawBody: init.body })), { status: 200 });
    } catch (error) {
      return new Response(JSON.stringify({ message: error.message }), { status: error.status ?? 500 });
    }
  };
  const alerts = createAppAlerts({ apps, installs: installStore, outbox: alertStores.outbox, state: alertStores.state, shopData, fetch: alertFetch, now });
  const installs = createAppInstalls({ apps, makers, installs: installStore, codes, registry, auditLog: fakeAuditLog(), now, roleIn, onRemoved: (install) => alerts.removed(install) });
  // The shop answers app requests with its own rules (apps/shop/functions/appRequests.js); here it says yes.
  const sleep = async () => {
    for (const [k, data] of docs) {
      if (!k.includes("/appRequests/") || data.status) continue;
      if (data.op === "newsletter.unsubscribe") {
        const shopId = k.split("/")[0];
        docs.set(`${shopId}/marketing-optout/${optOut(data.input.email)}`, { at: now().toISOString(), source: `app:${data.appId}` });
        docs.delete(`${shopId}/newsletter/${data.input.email}`);
        docs.set(k, { ...data, status: "done", result: "unsubscribed", reason: "" });
      } else docs.set(k, { ...data, status: "done", result: "dispatched", reason: "Marked sent." });
    }
  };
  const connection = createAppConnection({ installs, shopData, registry, outbox: alertStores.outbox, now, sleep, waitMs: 1000 });
  const chitchatsSaved = fakeChitChatsStores();
  const keys = own.appOf("chitchats");
  const chitchats = createChitChatsApp({
    appId: keys.appId, appSecret: keys.appSecret, sealKey: own.sealKeyOf("chitchats"), connections: chitchatsSaved.connections, shipments: chitchatsSaved.shipments,
    exchange: (args) => installs.exchange(args), appCall: (request) => connection(request), roleIn, fetch: courier.fetch, base: "https://staging.chitchats.example",
    returnAddress: `${URL_}/account/chitchats.html`, now,
  });
  return { docs, own, makers, installs, connection, alerts, chitchats, chitchatsSaved, courier, delivered, tick: (m) => { clock += m * 60_000; }, iso: () => now().toISOString() };
}

test("Chit Chats from the store to a sent order and back off the shop, through the real plumbing", async () => {
  const p = platform();
  const listed = (await p.makers.storeList()).apps.find((a) => a.name === "Chit Chats");
  assert.ok(listed, "the shop's store shows Chit Chats");
  const back = listed.installAddress;

  // The permission page, then the connect page with the code it hands back.
  const preview = await p.installs.preview(OWNER, { appId: listed.appId, shopId: "moth-press", returnAddress: back });
  assert.equal(preview.canApprove, true);
  assert.deepEqual(preview.permissions.map((x) => x.scope), ["write_orders"]);
  const { redirect } = await p.installs.approve(OWNER, { appId: listed.appId, shopId: "moth-press", returnAddress: back, state: "s1" });
  const code = new URL(redirect).searchParams.get("code");
  const connected = await p.chitchats.connect(OWNER, { shopId: "moth-press", code, clientId: "12345", accessToken: "tok-good-123" });
  assert.equal(connected.connected, true);

  // An order is paid in the shop: the alert reaches the app and a Chit Chats shipment is made, once.
  p.tick(1);
  p.docs.set("moth-press/orders/o1", {
    orderId: "1001", paymentStatus: "paid", fulfillmentStatus: "unfulfilled", deliveryMethod: "shipping", currency: "CAD", updatedAt: p.iso(),
    items: [{ bookId: "b1", title: "Moth Songs", quantity: 2, price: 24 }], subtotal: 48,
    customer: { name: "Bea Reader", email: "bea@example.com", address: { line1: "1 Main St", city: "Toronto", state: "ON", postalCode: "M6G 1A1", country: "CA" } },
  });
  await p.alerts.sweep();
  assert.deepEqual(p.delivered, ["orders/paid"]);
  assert.equal(p.courier.shipments.size, 1, "the paid order is in Chit Chats");
  const [shipment] = p.courier.shipments.values();
  assert.equal(shipment.postage_type, "unknown", "no postage is bought");
  assert.equal(shipment.line_items[0].quantity, 2);
  await p.alerts.sweep();
  assert.equal(p.courier.shipments.size, 1, "a second look makes no second shipment");

  // Chit Chats has a tracking number: the app marks the order sent through the app connection, as any app would.
  shipment.status = "in_transit";
  shipment.carrier = "Canada Post";
  shipment.carrier_tracking_code = "7023210039414604";
  await p.chitchats.sweep();
  const requests = [...p.docs].filter(([k]) => k.startsWith("moth-press/appRequests/")).map(([, d]) => d);
  assert.equal(requests.length, 1, "one request to the shop");
  assert.equal(requests[0].op, "order.dispatch");
  assert.equal(requests[0].input.orderId, "o1");
  assert.equal(requests[0].input.trackingNumber, "7023210039414604");
  assert.equal(requests[0].appId, listed.appId);

  // The owner removes the app in Settings › Apps: the key stops at once and the goodbye alert makes the app forget.
  await p.installs.removeForShop("moth-press", listed.appId, OWNER.email);
  await p.alerts.sweep();
  assert.ok(p.delivered.includes("app/uninstalled"));
  assert.equal(p.chitchatsSaved.shops.size, 0, "the Chit Chats details are forgotten");
});

/**
 * Runs the Zapier app (services/zapier, pushed to Zapier as its own app) the way Zapier does: its requests, with its
 * own before and after steps, reach the platform's real token exchange and app connection.
 */
function zapierRunner(p) {
  const keys = p.own.appOf("zapier");
  Object.assign(process.env, { CLIENT_ID: keys.appId, CLIENT_SECRET: keys.appSecret, COLOPHON_URL: URL_ });
  const app = createRequire(import.meta.url)("../zapier/index.js");
  class ZapError extends Error {
    constructor(message, code, status) { super(message); Object.assign(this, { code, status }); }
  }
  const run = (bundle) => {
    const z = {
      errors: { Error: ZapError, ThrottledError: class extends ZapError {} },
      async request(options) {
        let request = { method: "GET", headers: {}, ...options };
        for (const step of app.beforeRequest) request = step(request, z, bundle);
        const url = new URL(request.url);
        for (const [k, v] of Object.entries(request.params ?? {})) url.searchParams.set(k, v);
        assert.equal(url.origin, URL_, "only the platform is called");
        let answer;
        if (url.pathname === "/api/apps/oauth/token") {
          answer = await p.installs.exchange(request.body).then((body) => ({ status: 200, body }), (error) => ({ status: error.status, body: { ok: false, message: error.message } }));
        } else {
          assert.ok(url.pathname.startsWith("/api/apps/v1/"));
          answer = await p.connection({ method: request.method, path: url.pathname + url.search, headers: request.headers, body: request.body });
        }
        let response = { status: answer.status, json: answer.body, data: answer.body };
        for (const step of app.afterResponse) response = step(response, z, bundle);
        return response;
      },
    };
    return z;
  };
  const fill = (template, bundle) => template.replace(/\{\{(process\.env|bundle\.inputData)\.(\w+)\}\}/g, (_, where, key) => (where === "process.env" ? process.env[key] : bundle.inputData[key]));
  return {
    app,
    authorizeUrl(bundle) {
      const { url, params } = app.authentication.oauth2Config.authorizeUrl;
      return `${url}?${new URLSearchParams(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, fill(v, bundle)])))}`;
    },
    call: (fn, bundle) => fn(run(bundle), bundle),
  };
}

test("Zapier: connect from Zapier, triggers from paid orders, readers and products, and Zaps that add tracking and change stock", async (t) => {
  const p = platform();
  // Zapier polls the last 30 days against the same clock as the simulated shop.
  t.mock.method(Date, "now", () => Date.parse(p.iso()));
  const zap = zapierRunner(p);
  const listed = (await p.makers.storeList()).apps.find((a) => a.name === "Zapier");
  assert.ok(listed, "the store shows Zapier once it's on Zapier");
  assert.equal(listed.brand, "zapier");
  assert.equal(listed.installAddress, ZAPIER.inviteUrl, "Add sends the press to Colophon's app on Zapier");
  assert.equal(createOwnApps({ store: fakeAppStore(), root: ROOT, platformUrl: URL_, supportEmail: "s@platform.example" }).names.includes("zapier"), true);

  // In Zapier the press picks Colophon and presses Sign in: Colophon's permission page, with no shop in the link.
  const redirect_uri = ZAPIER.returnAddress;
  const allow = new URL(zap.authorizeUrl({ inputData: { redirect_uri, state: "zap-state" } }));
  assert.equal(allow.pathname, "/account/install.html");
  assert.equal(allow.searchParams.get("shop"), null, "Zapier can't know the shop; the page picks it");
  const appId = allow.searchParams.get("app");
  const preview = await p.installs.preview(OWNER, { appId, shopId: "moth-press", returnAddress: allow.searchParams.get("back") });
  assert.equal(preview.canApprove, true);
  const back = new URL((await p.installs.approve(OWNER, { appId, shopId: "moth-press", returnAddress: allow.searchParams.get("back"), state: allow.searchParams.get("state") })).redirect);
  assert.equal(back.origin + back.pathname, redirect_uri);
  assert.equal(back.searchParams.get("state"), "zap-state");

  const auth = await zap.call(zap.app.authentication.oauth2Config.getAccessToken, { inputData: { code: back.searchParams.get("code"), redirect_uri } });
  assert.match(auth.access_token, /^cak_/);
  assert.equal(auth.shop_id, "moth-press");
  const shop = await zap.call(zap.app.authentication.test, { authData: auth, inputData: {} });
  assert.equal(zap.app.authentication.connectionLabel(null, { inputData: shop }), shop.name);

  // Things happen in the shop.
  p.docs.set("moth-press/orders/o1", { orderId: "1001", paymentStatus: "paid", createdAt: "2026-11-11T10:00:00Z", currency: "CAD", items: [{ bookId: "b1", title: "Moth Songs", quantity: 1, price: 24 }], customer: { name: "Bea", email: "bea@example.com" } });
  p.docs.set("moth-press/orders/o2", { orderId: "1002", paymentStatus: "paid", createdAt: "2026-11-11T11:00:00Z", currency: "CAD", items: [{ bookId: "b1", title: "Moth Songs", quantity: 2, price: 24 }], customer: { name: "Cal", email: "cal@example.com" } });
  p.docs.set("moth-press/orders/o3", { orderId: "1003", paymentStatus: "pending", createdAt: "2026-11-11T11:30:00Z", items: [] });
  p.docs.set("moth-press/newsletter/ann@example.com", { email: "ann@example.com", status: "subscribed", subscribedAt: "2026-11-10T09:00:00Z" });
  p.docs.set("moth-press/newsletter/dan@example.com", { email: "dan@example.com", status: "subscribed", subscribedAt: "2026-11-11T09:00:00Z" });
  p.docs.set("moth-press/newsletter/eve@example.com", { email: "eve@example.com", status: "pending", subscribedAt: "2026-11-11T09:30:00Z" });
  p.docs.set("moth-press/books/b1", { title: "Moth Songs", retailPrice: 24, stockLevel: 12, updatedAt: "2026-11-11T08:00:00Z" });
  p.docs.set("moth-press/books/b2", { title: "Night Garden", retailPrice: 30, stockLevel: 3, updatedAt: "2026-11-11T09:00:00Z" });

  const signedIn = { authData: auth, inputData: {} };
  const orders = await zap.call(zap.app.triggers.new_paid_order.operation.perform, signedIn);
  assert.deepEqual(orders.map((o) => o.orderNumber), ["1002", "1001"], "paid orders only, newest first");
  assert.equal(orders[0].customer.email, "cal@example.com");
  const readers = await zap.call(zap.app.triggers.new_newsletter_reader.operation.perform, signedIn);
  assert.deepEqual(readers.map((r) => r.email), ["dan@example.com", "ann@example.com"], "confirmed readers only, newest first");
  assert.equal(new Set(readers.map((r) => r.id)).size, 2);
  const products = await zap.call(zap.app.triggers.product_changed.operation.perform, signedIn);
  assert.deepEqual(products.map((x) => [x.productId, x.stock]), [["b2", 3], ["b1", 12]]);
  p.docs.set("moth-press/books/b1", { ...p.docs.get("moth-press/books/b1"), updatedAt: "2026-11-11T12:00:00Z" });
  const again = await zap.call(zap.app.triggers.product_changed.operation.perform, signedIn);
  assert.notEqual(again[0].id, products[1].id, "a changed product is new to Zapier");
  const pick = await zap.call(zap.app.triggers.product_list.operation.perform, signedIn);
  assert.deepEqual(pick, [{ id: "b1", title: "Moth Songs" }, { id: "b2", title: "Night Garden" }]);

  // Zaps change the shop, through the shop's own rules.
  const sent = await zap.call(zap.app.creates.add_tracking.operation.perform, { authData: auth, inputData: { orderId: "o2", trackingCarrier: "Canada Post", trackingNumber: "7023210039414604" } });
  assert.equal(sent.status, "done");
  const stocked = await zap.call(zap.app.creates.change_stock.operation.perform, { authData: auth, inputData: { productId: "b2", change: "-2" } });
  assert.equal(stocked.status, "done");
  const asked = [...p.docs].filter(([k]) => k.startsWith("moth-press/appRequests/")).map(([, d]) => [d.op, d.input]);
  assert.deepEqual(asked, [
    ["order.dispatch", { orderId: "o2", trackingCarrier: "Canada Post", trackingNumber: "7023210039414604", trackingUrl: "", shipped: true }],
    ["inventory.adjust", { productId: "b2", variantId: "", change: -2 }],
  ]);
  await zap.call(zap.app.creates.add_tracking.operation.perform, { authData: auth, inputData: { orderId: "o2", trackingCarrier: "Canada Post", trackingNumber: "7023210039414604" } });
  assert.equal([...p.docs].filter(([k]) => k.startsWith("moth-press/appRequests/")).length, 2, "Zapier trying again doesn't send it twice");
  // With a reference (an order number, say), the same stock change run again is taken once.
  const sale = { authData: auth, inputData: { productId: "b1", change: "-1", reference: "1002" } };
  assert.equal((await zap.call(zap.app.creates.change_stock.operation.perform, sale)).status, "done");
  assert.equal((await zap.call(zap.app.creates.change_stock.operation.perform, sale)).status, "done");
  assert.equal([...p.docs].filter(([k, d]) => k.startsWith("moth-press/appRequests/") && d.input.productId === "b1").length, 1, "one stock change, not two");
  await assert.rejects(
    zap.call(zap.app.creates.change_stock.operation.perform, { authData: auth, inputData: { productId: "b2", change: "0" } }),
    (error) => error.status === 400 && /whole number/.test(error.message),
    "Colophon's own words reach the press in Zapier",
  );

  // The owner removes Zapier in Settings › Apps: every Zap stops at once, with words saying how to fix it.
  await p.installs.removeForShop("moth-press", appId, OWNER.email);
  await assert.rejects(zap.call(zap.app.triggers.new_paid_order.operation.perform, signedIn), (error) => error.status === 401 && /Connect Colophon again/.test(error.message));
});
