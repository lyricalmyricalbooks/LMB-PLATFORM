// The pasted-in apps from end to end on the real app store plumbing (installs, app connection, signed alerts), with
// pretend companies answering as their docs say.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAppInstalls } from "../apps/installs.js";
import { createAppConnection, optOutId } from "../apps/connection.js";
import { createAppAlerts } from "../apps/alerts.js";
import { createOwnApps, ownAppId } from "../apps/ownApps.js";
import { fakeAppAlertStores, fakeAppInstallStores, fakeAppStore, fakeConnectorStores } from "../apps/fakes.js";
import { createConnectors, remember } from "./connectors.js";
import { signatureOf } from "./addresses.js";
import { memberHash } from "./mailchimp.js";

const PK = `pk_${"a1".repeat(17)}`;
const HOOK = "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_ABC-123456";
// Put together here so it never looks like a real one to the secret scan.
const MC_KEY = ["ab".repeat(16), "us21"].join("-");
const SLACK = `https://hooks.slack.com/services/${["T00000000", "B00000000", "abcdefghijklmnopqrstuvwx"].join("/")}`;
const ZAP = "https://hooks.zapier.com/hooks/catch/123456/abc12de/";
const json = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), { status });

function world() {
  const w = {};
  let time = Date.parse("2026-12-23T12:00:00Z");
  const now = () => new Date(time);
  const pass = (minutes) => { time += minutes * 60_000; };
  const shops = { alpha: {}, beta: {} };
  const docs = (shop, col) => (shops[shop][col] ??= {});
  const shopData = {
    get: async (shop, path) => { const [col, id] = path.split("/"); return structuredClone(docs(shop, col)[id] ?? null); },
    list: async (shop, col) => Object.entries(docs(shop, col)).map(([id, data]) => ({ id, data: structuredClone(data) })),
    find: async (shop, col, { where }) => Object.entries(docs(shop, col)).filter(([, d]) => where.every(([f, , v]) => String(d[f] ?? "") >= v)).map(([id, data]) => ({ id, data: structuredClone(data) })),
    // The shop answers a request at once, as its own function does.
    create: async (shop, path, data) => { const [col, id] = path.split("/"); if (docs(shop, col)[id]) throw new Error("exists"); docs(shop, col)[id] = { ...data, ...(w.shopAnswer ?? { status: "done", result: {} }) }; },
  };
  const registry = { getShop: async (id) => ({ pressName: id }), recordEvent: async () => {} };
  const appStore = fakeAppStore();
  const ownApps = createOwnApps({ store: appStore, root: "a long root secret for tests", platformUrl: "https://platform.example", supportEmail: "help@platform.example", now });
  const installStores = fakeAppInstallStores();
  const alertStores = fakeAppAlertStores();
  const stores = fakeConnectorStores();
  const calls = [];
  const company = { answer: () => json(500) };
  const fetch = async (url, options = {}) => {
    const call = { url: String(url), method: options.method ?? "GET", headers: options.headers ?? {}, raw: options.body, body: options.body ? JSON.parse(options.body) : null };
    calls.push(call);
    return company.answer(call);
  };
  let connectors;
  // The alerts reach the app through its web door.
  const doorFetch = async (url, options) => {
    const name = /\/api\/connect\/(\w+)\/alerts$/.exec(url)[1];
    try { await connectors.alert(name, { headers: Object.fromEntries(Object.entries(options.headers).map(([k, v]) => [k.toLowerCase(), v])), rawBody: options.body }); return json(200, {}); } catch (error) { return json(error.status ?? 500, {}); }
  };
  const alerts = createAppAlerts({ apps: appStore, installs: installStores.installs, outbox: alertStores.outbox, state: alertStores.state, shopData, fetch: doorFetch, now });
  const installs = createAppInstalls({ apps: appStore, makers: {}, installs: installStores.installs, codes: installStores.codes, roleIn: async () => "owner", registry, auditLog: { ready: async () => false }, onRemoved: (i) => alerts.removed(i), now });
  const connection = createAppConnection({ installs, shopData, registry, now, sleep: async () => {} });
  connectors = createConnectors({ ownApps, installs, ...stores, appCall: (r) => connection(r), fetch, lookup: async (host) => [{ address: host.startsWith("inside") ? "10.0.0.5" : "93.184.216.34" }], sleep: async () => {}, now });
  const order = (shop, id, more = {}) => { docs(shop, "orders")[id] = { orderId: `NO-${id}`, createdAt: now().toISOString(), paidAt: now().toISOString(), updatedAt: now().toISOString(), paymentStatus: "paid", currency: "CAD", total: 42, subtotal: 37, items: [{ title: "Field *Notes*", quantity: 2, price: 18.5, sku: "FN" }], customer: { name: "Sam Reader", email: "sam@example.com", address: { line1: "1 King St", city: "Toronto", state: "ON", postalCode: "M5V 2T6", country: "CA" } }, ...more }; };
  const reader = (shop, email, more = {}) => { docs(shop, "newsletter")[email] = { email, status: "subscribed", subscribedAt: now().toISOString(), ...more }; };
  const leave = (shop, email) => { docs(shop, "marketing-optout")[optOutId(email)] = { at: now().toISOString() }; };
  return Object.assign(w, { now, pass, shops, docs, connectors, alerts, installs, installStores, stores, calls, company, order, reader, leave, appStore });
}

/** MailerLite as its docs describe it. */
function mailerlite(w, { groups = [{ id: "7", name: "Readers" }] } = {}) {
  const people = new Map();
  w.company.answer = (call) => {
    const u = new URL(call.url);
    if (u.pathname.endsWith("/groups")) { if (call.method === "POST") { groups.push({ id: "9", name: call.body.name }); return json(201, { data: groups.at(-1) }); } return json(200, { data: groups }); }
    if (u.pathname.endsWith("/subscribers") && call.method === "POST") {
      const row = people.get(call.body.email) ?? { id: String(people.size + 1), email: call.body.email, status: "active" };
      people.set(row.email, row);
      return json(200, { data: row });
    }
    if (u.pathname.endsWith("/subscribers")) return json(200, { data: [...people.values()].filter((p) => p.status === "unsubscribed"), meta: { next_cursor: null } });
    const row = [...people.values()].find((p) => u.pathname.endsWith(`/${p.id}`));
    Object.assign(row, call.body);
    return json(200, { data: row });
  };
  return { people, groups };
}
const TOKEN = "x".repeat(60);

test("MailerLite: one group connects at once, readers go in once, and leaving goes both ways", async () => {
  const w = world();
  const ml = mailerlite(w);
  w.reader("alpha", "old@example.com");
  w.reader("alpha", "waiting@example.com", { status: "pending" });
  w.pass(5);
  const state = await w.connectors.connect("alpha", "mailerlite", { key: TOKEN }, "owner@example.com");
  assert.equal(state.state, "working");
  assert.deepEqual(state.choice, { id: "7", name: "Readers" });
  w.pass(5);
  w.reader("alpha", "new@example.com");
  await w.connectors.sweep();
  await w.connectors.sweep();
  assert.deepEqual([...ml.people.keys()].sort(), ["new@example.com", "old@example.com"]);
  assert.equal((await w.connectors.statesFor("alpha")).mailerlite.count, 2);
  assert.equal(w.calls.filter((c) => c.method === "POST" && c.url.endsWith("/subscribers")).length, 2);

  w.pass(5);
  w.leave("alpha", "new@example.com");
  Object.assign(ml.people.get("old@example.com"), { status: "unsubscribed", unsubscribed_at: "2026-12-23 12:14:00" });
  ml.people.set("stranger@example.com", { id: "99", email: "stranger@example.com", status: "unsubscribed", unsubscribed_at: "2026-12-23 12:14:00" });
  await w.connectors.sweep();
  assert.equal(ml.people.get("new@example.com").status, "unsubscribed");
  const asked = Object.values(w.docs("alpha", "appRequests"));
  assert.deepEqual(asked.map((r) => [r.op, r.input.email]), [["newsletter.unsubscribe", "old@example.com"]], "a stranger in MailerLite is none of the shop's business");
  // Nothing kept holds an address.
  assert.doesNotMatch(JSON.stringify([...w.stores.rows.items, ...w.stores.rows.links]), /example\.com"?[^}]*subscri|old@|new@|xxxxx/);
});

test("MailerLite: no group makes one, two groups ask, and changing the group starts again", async () => {
  const w = world();
  const none = mailerlite(w, { groups: [] });
  assert.equal((await w.connectors.connect("alpha", "mailerlite", { key: TOKEN }, "o")).choice.name, "Shop readers");
  assert.equal(none.groups.length, 1);

  const ml = mailerlite(w, { groups: [{ id: "1", name: "A" }, { id: "2", name: "B" }] });
  w.reader("beta", "one@example.com");
  assert.equal((await w.connectors.connect("beta", "mailerlite", { key: TOKEN }, "o")).state, "choose");
  await w.connectors.sweep();
  assert.equal(ml.people.size, 0, "nobody is sent before a list is chosen");
  await assert.rejects(w.connectors.choose("beta", "mailerlite", "nope"), /Pick one/);
  await w.connectors.choose("beta", "mailerlite", "2");
  await w.connectors.sweep();
  assert.deepEqual(w.calls.findLast((c) => c.url.endsWith("/subscribers")).body, { email: "one@example.com", groups: ["2"], status: "active" });
  const moved = await w.connectors.choose("beta", "mailerlite", "1");
  assert.equal(moved.count, 0);
  await w.connectors.sweep();
  assert.deepEqual(w.calls.findLast((c) => c.method === "POST" && c.url.endsWith("/subscribers")).body.groups, ["1"]);
  // Connecting again with a new token keeps the group and what was sent.
  const again = await w.connectors.connect("beta", "mailerlite", { key: `${TOKEN}y` }, "o");
  assert.deepEqual([again.state, again.choice.id, again.count], ["working", "1", 1]);
});

test("a refused token says so at once; no answer waits before worrying the owner; working again clears it", async () => {
  const w = world();
  mailerlite(w);
  await w.connectors.connect("alpha", "mailerlite", { key: TOKEN }, "o");
  const works = w.company.answer;
  w.company.answer = () => json(503);
  for (let i = 0; i < 5; i += 1) { w.pass(10); await w.connectors.sweep(); }
  assert.equal((await w.connectors.statesFor("alpha")).mailerlite.state, "working");
  w.pass(10); await w.connectors.sweep();
  assert.equal((await w.connectors.statesFor("alpha")).mailerlite.state, "fix");
  w.company.answer = works;
  w.pass(10); await w.connectors.sweep();
  assert.equal((await w.connectors.statesFor("alpha")).mailerlite.state, "working");
  w.company.answer = () => json(401, {});
  w.pass(10); await w.connectors.sweep();
  assert.match((await w.connectors.statesFor("alpha")).mailerlite.problem, /didn't accept the token/);
  await assert.rejects(w.connectors.connect("alpha", "mailerlite", { key: TOKEN }, "o"), (e) => e.status === 400);
  await assert.rejects(w.connectors.connect("alpha", "mailerlite", { key: "short" }, "o"), /isn't a MailerLite token/);
});

/** Klaviyo as its docs describe it. */
function klaviyo(w) {
  const people = new Map();
  const log = { joined: [], left: [], events: [] };
  w.company.answer = (call) => {
    const u = new URL(call.url);
    assert.equal(call.headers.Authorization, `Klaviyo-API-Key ${PK}`);
    if (u.pathname === "/api/accounts") return json(200, { data: [{ attributes: { contact_information: { organization_name: "Alpha Press" } } }] });
    if (u.pathname === "/api/lists") return json(200, u.searchParams.has("page[cursor]") ? { data: [{ id: "L2", attributes: { name: "Two" } }], links: { next: "https://elsewhere.example/api/lists" } } : { data: [{ id: "L1", attributes: { name: "One" } }], links: { next: "https://a.klaviyo.com/api/lists?page%5Bcursor%5D=x" } });
    if (u.pathname === "/api/profile-import") { const { email } = call.body.data.attributes; const p = people.get(email) ?? { id: `P${people.size + 1}`, email, marketing: {} }; people.set(email, p); return json(201, { data: { id: p.id, attributes: { email, subscriptions: { email: { marketing: p.marketing } } } } }); }
    if (u.pathname.endsWith("create-jobs")) { log.joined.push(call.body.data); return json(202); }
    if (u.pathname.endsWith("delete-jobs")) { log.left.push(call.body.data); return json(202); }
    if (u.pathname === "/api/events") { log.events.push(call.body.data.attributes); return json(202); }
    if (u.pathname === "/api/profiles") return json(200, { data: u.searchParams.get("filter").includes("list_suppressions") ? [] : [...people.values()].filter((p) => p.marketing.suppression).map((p) => ({ id: p.id, attributes: { email: p.email, subscriptions: { email: { marketing: p.marketing } } } })) });
    const p = [...people.values()].find((x) => u.pathname.endsWith(`/${x.id}`));
    return json(200, { data: { id: p.id, attributes: { email: p.email } } });
  };
  return { people, log };
}

test("Klaviyo: someone who left before is never joined again, older readers join quietly, bounces don't unsubscribe", async () => {
  const w = world();
  const k = klaviyo(w);
  k.people.set("left@example.com", { id: "P9", email: "left@example.com", marketing: { consent: "UNSUBSCRIBED" } });
  w.reader("alpha", "left@example.com");
  w.reader("alpha", "older@example.com");
  w.pass(5);
  const state = await w.connectors.connect("alpha", "klaviyo", { key: ` ${PK} ` }, "o");
  assert.equal(state.state, "choose");
  assert.equal(state.account, "Alpha Press");
  assert.deepEqual(state.choices.map((c) => c.id), ["L1", "L2"], "a next page elsewhere isn't followed");
  await w.connectors.choose("alpha", "klaviyo", "L1");
  w.pass(5);
  w.reader("alpha", "new@example.com");
  await w.connectors.sweep();
  const joined = Object.fromEntries(k.log.joined.map((j) => [j.attributes.profiles.data[0].attributes.email, j.attributes.historical_import ?? false]));
  assert.deepEqual(joined, { "older@example.com": true, "new@example.com": false });
  assert.equal(k.log.joined[0].relationships.list.data.id, "L1");
  w.pass(10);
  k.people.get("older@example.com").marketing = { suppression: [{ reason: "HARD_BOUNCE" }] };
  k.people.get("new@example.com").marketing = { suppression: [{ reason: "UNSUBSCRIBE" }] };
  await w.connectors.sweep();
  assert.deepEqual(Object.values(w.docs("alpha", "appRequests")).map((r) => r.input.email), ["new@example.com"]);
  w.leave("alpha", "older@example.com");
  await w.connectors.sweep();
  assert.equal(k.log.left[0].attributes.profiles.data[0].attributes.email, "older@example.com");
});

test("Klaviyo: only readers' orders are sent, and a buyer who joins that day is caught later", async () => {
  const w = world();
  const k = klaviyo(w);
  await w.connectors.connect("alpha", "klaviyo", { key: PK }, "o");
  await w.connectors.choose("alpha", "klaviyo", "L1");
  w.reader("alpha", "sam@example.com");
  await w.connectors.sweep();
  w.pass(1);
  w.order("alpha", "o1");
  w.order("alpha", "o2", { customer: { name: "Ann", email: "ann@example.com" } });
  w.order("alpha", "o3", { customer: { name: "Bo", email: "bo@example.com" } });
  await w.alerts.sweep();
  assert.deepEqual(k.log.events.map((e) => [e.unique_id, e.value, e.metric.data.attributes.name]), [["o1", 42, "Placed Order"]]);
  assert.doesNotMatch(JSON.stringify([...w.stores.rows.items]), /ann@|bo@/);
  w.reader("alpha", "ann@example.com");
  w.pass(10);
  await w.connectors.sweep();
  assert.deepEqual(k.log.events.map((e) => e.unique_id), ["o1", "o2"]);
  w.pass(25 * 60);
  await w.connectors.sweep();
  assert.equal([...w.stores.rows.items.values()].filter((i) => i.status === "held").length, 0);
});

test("Discord: the order's number, items and total, and nothing about the buyer; nothing from before it was connected", async () => {
  const w = world();
  w.order("alpha", "before");
  w.pass(5);
  w.company.answer = (call) => (call.method === "GET" ? json(200, { name: "New orders" }) : json(200, {}));
  const state = await w.connectors.connect("alpha", "discord", { address: HOOK.replace("discord.com", "canary.discordapp.com") }, "o");
  assert.equal(state.account, "New orders");
  w.pass(1);
  w.docs("alpha", "orders").before.updatedAt = w.now().toISOString();
  w.order("alpha", "o1");
  await w.alerts.sweep();
  await w.alerts.sweep();
  const posts = w.calls.filter((c) => c.method === "POST");
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, `${HOOK}?wait=true`);
  assert.deepEqual(posts[0].body.allowed_mentions, { parse: [] });
  assert.match(posts[0].body.embeds[0].title, /NO-o1/);
  assert.match(posts[0].body.embeds[0].description, /2 × Field \\\*Notes\\\*/);
  assert.match(posts[0].body.embeds[0].footer.text, /42\.00 CAD/);
  assert.doesNotMatch(posts[0].raw, /Sam|example\.com|King|M5V/);
  await w.connectors.test("alpha", "discord");
  assert.match(w.calls.at(-1).body.content, /Hello/);
  for (const bad of ["https://evil.example/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz", "https://discord.com.evil.example/api/webhooks/1234567/abcdefghijklmnopqrstuvwxyz"]) {
    await assert.rejects(w.connectors.connect("alpha", "discord", { address: bad }, "o"), /isn't a Discord channel address/);
  }
});

test("a send that fails is tried again from the shop's own copy, and given up on after a day with the order named", async () => {
  const w = world();
  w.company.answer = () => json(200, {});
  await w.connectors.connect("alpha", "discord", { address: HOOK }, "o");
  w.pass(1);
  w.company.answer = () => json(503);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  assert.doesNotMatch(JSON.stringify([...w.stores.rows.items]), /Field|Sam|King/);
  w.docs("alpha", "orders").o1.items[0].title = "Changed since";
  w.company.answer = () => json(200, {});
  w.pass(2); await w.connectors.sweep();
  assert.equal((await w.connectors.statesFor("alpha")).discord.count, 0, "not before its time");
  w.pass(5); await w.connectors.sweep();
  assert.match(w.calls.at(-1).body.embeds[0].description, /Changed since/);
  assert.equal((await w.connectors.statesFor("alpha")).discord.count, 1);

  w.company.answer = () => json(500);
  w.order("alpha", "o2");
  await w.alerts.sweep();
  for (let i = 0; i < 8; i += 1) { w.pass(1100); await w.connectors.sweep(); }
  const state = (await w.connectors.statesFor("alpha")).discord;
  assert.equal(state.state, "fix");
  assert.match(state.note, /Order NO-o2 didn't go/);
  const before = w.calls.length;
  w.pass(1100); await w.connectors.sweep();
  assert.equal(w.calls.length, before, "given up");
});

/** Discord on, answering 200 until told otherwise. */
async function discordOn(w) {
  w.company.answer = () => json(200, {});
  await w.connectors.connect("alpha", "discord", { address: HOOK }, "o");
  w.pass(1);
}
const sentTo = (w) => w.calls.filter((c) => c.body?.embeds).map((c) => c.body.embeds[0].title);
const linesOf = async (w, name = "discord") => ((await w.connectors.statesFor("alpha"))[name].recent ?? []).map((e) => [e.number, e.state]);

test("an app's page lists what went and what didn't, by order number only, and sends one again on a press", async () => {
  const w = world();
  await discordOn(w);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  assert.deepEqual(await linesOf(w), [["NO-o1", "sent"]]);

  w.company.answer = () => json(400);
  w.pass(1);
  w.order("alpha", "o2");
  await w.alerts.sweep();
  let state = (await w.connectors.statesFor("alpha")).discord;
  assert.deepEqual([state.failed, state.waiting, state.state], [1, undefined, "working"], "one refused order is not a broken app");
  assert.deepEqual(await linesOf(w), [["NO-o2", "failed"], ["NO-o1", "sent"]]);
  assert.match(state.note, /NO-o2/);
  assert.doesNotMatch(JSON.stringify([...w.stores.rows.links]), /Field|Sam|King|example\.com/, "nothing about what was bought or by whom is kept");
  const { key } = state.recent[0];

  // Still refused: it says so, and stays.
  state = await w.connectors.again("alpha", "discord", key);
  assert.deepEqual([state.said, state.failed], [{ sent: 0, gone: 0, waiting: 0, failed: 1 }, 1]);

  w.company.answer = () => json(200, {});
  state = await w.connectors.again("alpha", "discord", key);
  assert.deepEqual([state.said.sent, state.failed, state.note, state.count], [1, undefined, undefined, 2]);
  assert.deepEqual(sentTo(w).filter((t) => /NO-o2/.test(t)).length, 3);
  await assert.rejects(w.connectors.again("alpha", "discord", key), (e) => e.status === 404 && /already gone/.test(e.message));
  await assert.rejects(w.connectors.again("alpha", "slack"), /Connect Slack first/);
  w.pass(30); await w.connectors.sweep();
  assert.equal(sentTo(w).length, 4, "nothing goes twice afterwards");
});

test("a broken app keeps its orders: connecting it again sends the waiting ones, and one press the ones given up on", async () => {
  const w = world();
  await discordOn(w);
  w.company.answer = () => json(404);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  assert.equal((await w.connectors.statesFor("alpha")).discord.state, "fix");
  for (let i = 0; i < 6; i += 1) { w.pass(1100); await w.connectors.sweep(); }
  w.order("alpha", "o2");
  await w.alerts.sweep();
  assert.deepEqual(await linesOf(w), [["NO-o2", "waiting"], ["NO-o1", "failed"]]);

  w.calls.length = 0;
  await discordOn(w);
  await w.connectors.sweep();
  assert.deepEqual(sentTo(w), ["New order NO-o2"], "not after its half hour: with the next run");
  const state = await w.connectors.again("alpha", "discord");
  assert.deepEqual([state.said.sent, state.failed, state.waiting], [1, undefined, undefined]);
  assert.deepEqual(sentTo(w), ["New order NO-o2", "New order NO-o1"]);
});

test("sending again never doubles one that's on its way, forgets an order that's gone, and works after the item was tidied away", async () => {
  const w = world();
  await discordOn(w);
  w.company.answer = () => json(400);
  for (const id of ["o1", "o2", "o3"]) { w.order("alpha", id); w.pass(1); }
  await w.alerts.sweep();
  assert.equal((await w.connectors.statesFor("alpha")).discord.failed, 3);

  // Two presses at once: the second finds it on its way.
  let let_go;
  const held = new Promise((done) => { let_go = done; });
  w.company.answer = async () => { await held; return json(200, {}); };
  const { key } = (await w.connectors.statesFor("alpha")).discord.recent.find((e) => e.number === "NO-o1");
  const before = sentTo(w).length;
  const first = w.connectors.again("alpha", "discord", key);
  const second = w.connectors.again("alpha", "discord", key);
  await new Promise((done) => setTimeout(done, 20));
  let_go();
  await Promise.all([first, second]);
  assert.equal(sentTo(w).length - before, 1);

  delete w.docs("alpha", "orders").o2;
  w.stores.rows.items.clear();
  w.company.answer = () => json(200, {});
  const all = await w.connectors.again("alpha", "discord");
  assert.deepEqual([all.said, all.failed], [{ sent: 1, gone: 1, waiting: 0, failed: 0 }, undefined]);
  assert.deepEqual((await linesOf(w)).map(([n]) => n).sort(), ["NO-o1", "NO-o3"]);

  // The next one nobody looks at leaves the page after two weeks.
  w.company.answer = () => json(400);
  w.order("alpha", "o4");
  await w.alerts.sweep();
  w.pass(15 * 1440);
  assert.equal((await w.connectors.statesFor("alpha")).discord.failed, undefined);
});

test("readers show as one line a day with how many went, never who, and can't be sent again", async () => {
  const w = world();
  mailerlite(w);
  await w.connectors.connect("alpha", "mailerlite", { key: TOKEN }, "o");
  w.pass(5);
  for (const n of ["a", "b"]) w.reader("alpha", `${n}@example.com`);
  await w.connectors.sweep();
  w.pass(5);
  w.reader("alpha", "c@example.com");
  await w.connectors.sweep();
  const { recent } = (await w.connectors.statesFor("alpha")).mailerlite;
  assert.deepEqual(recent.map((e) => [e.state, e.readers]), [["sent", 3]]);
  assert.doesNotMatch(JSON.stringify(recent), /example/);
  await assert.rejects(w.connectors.again("alpha", "mailerlite"), /go by themselves/);
});

test("the list stays short: ten that went, and the ones still to go, given up on before waiting", () => {
  let recent = [];
  for (let i = 0; i < 40; i += 1) recent = remember(recent, { key: `s${i}`, state: "sent", at: new Date(1e12 + i * 1000).toISOString() });
  for (let i = 0; i < 150; i += 1) recent = remember(recent, { key: `f${i}`, state: "failed", at: new Date(1e12 + i).toISOString() });
  for (let i = 0; i < 90; i += 1) recent = remember(recent, { key: `w${i}`, state: "waiting", at: new Date(3e12 + i).toISOString() });
  const count = (state) => recent.filter((e) => e.state === state).length;
  assert.deepEqual([count("sent"), count("failed"), count("waiting")], [10, 150, 50]);
  assert.equal(recent[0].key, "w89", "newest first");
  assert.equal(remember(recent, { key: "f24", state: "sent", at: new Date(4e12).toISOString() }).filter((e) => e.key === "f24").length, 1);
});

test("a long outage: every order is counted and goes on one press, however many the page lists", async () => {
  const w = world();
  await discordOn(w);
  w.company.answer = () => json(400);
  for (let i = 0; i < 30; i += 1) { w.order("alpha", `o${i}`); w.pass(1); }
  for (let i = 0; i < 4; i += 1) await w.alerts.sweep();
  let state = (await w.connectors.statesFor("alpha")).discord;
  assert.deepEqual([state.failed, state.recent.length], [30, 20]);
  w.company.answer = () => json(200, {});
  state = await w.connectors.again("alpha", "discord");
  assert.deepEqual([state.said.sent, state.failed], [30, undefined]);
  assert.equal(new Set(sentTo(w)).size, 30);
});

test("no answer in the middle of a press: the rest wait for the job, and the app isn't called broken for it", async () => {
  const w = world();
  await discordOn(w);
  w.company.answer = () => json(400);
  for (const id of ["o1", "o2", "o3", "o4"]) { w.order("alpha", id); w.pass(1); }
  await w.alerts.sweep();
  w.company.answer = () => json(503);
  const before = sentTo(w).length;
  let state = await w.connectors.again("alpha", "discord");
  assert.deepEqual([state.said, state.state, state.waiting, state.failed], [{ sent: 0, gone: 0, waiting: 4, failed: 0 }, "working", 4, undefined]);
  assert.equal(sentTo(w).length - before, 1, "it isn't asked four times in one breath");
  w.company.answer = () => json(200, {});
  w.pass(6); await w.connectors.sweep();
  state = (await w.connectors.statesFor("alpha")).discord;
  assert.deepEqual([state.waiting, state.count], [undefined, 4]);
});

test("an order that went while the owner connected again is known to have gone: never sent twice", async () => {
  const w = world();
  await discordOn(w);
  w.company.answer = () => json(503);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  assert.deepEqual(await linesOf(w), [["NO-o1", "waiting"]]);
  // The job is sending it while the owner pastes the address again.
  let let_go;
  const held = new Promise((done) => { let_go = done; });
  w.company.answer = async (call) => { if (call.body?.embeds) await held; return json(200, { name: "orders" }); };
  w.pass(6);
  const job = w.connectors.sweep();
  await new Promise((done) => setTimeout(done, 20));
  const again = discordOn(w);
  let_go();
  await Promise.all([job, again]);
  await w.connectors.sweep();
  const state = (await w.connectors.statesFor("alpha")).discord;
  assert.deepEqual([await linesOf(w), state.count], [[["NO-o1", "sent"]], 1]);

  // A line left behind (we stopped half-way through writing it down) puts itself right on a press.
  for (const row of w.stores.rows.links.values()) row.recent[0].state = "failed";
  const before = sentTo(w).length;
  w.pass(10 * 1440); await w.connectors.sweep();
  const said = await w.connectors.again("alpha", "discord");
  assert.deepEqual([said.said.sent, said.failed, sentTo(w).length - before], [1, undefined, 0]);
});

test("disconnecting in the middle of a press ends it: nothing is left for the next address", async () => {
  const w = world();
  await discordOn(w);
  w.company.answer = () => json(400);
  for (const id of ["o1", "o2", "o3"]) { w.order("alpha", id); w.pass(1); }
  await w.alerts.sweep();
  w.company.answer = async (call) => { if (call.body?.embeds) await w.connectors.disconnect("alpha", "discord", "o"); return json(503); };
  await w.connectors.again("alpha", "discord");
  assert.equal([...w.stores.rows.items.values()].length, 0);
  w.company.answer = () => json(200, { name: "orders" });
  w.calls.length = 0;
  await discordOn(w);
  w.pass(30); await w.connectors.sweep();
  assert.deepEqual(sentTo(w).filter((t) => /NO-o/.test(t)), []);
});

test("Make and Another app: a made-up order checks the address, real ones follow, and Another app's are signed", async () => {
  const w = world();
  w.company.answer = () => json(200, {});
  await assert.rejects(w.connectors.connect("alpha", "make", { address: "https://example.com/hook" }, "o"), /isn't a Make address/);
  await w.connectors.connect("alpha", "make", { address: "https://hook.eu2.make.com/abcdefghijk" }, "o");
  assert.equal(w.calls[0].body.event, "test");
  for (const bad of ["http://app.example.com/x", "https://localhost/x", "https://10.0.0.1/x", "https://app.example.com:8443/x", "https://metadata.google.internal/x"]) {
    await assert.rejects(w.connectors.connect("alpha", "anyapp", { address: bad }, "o"), (e) => e.status === 400, bad);
  }
  const quiet = w.calls.length;
  await assert.rejects(w.connectors.connect("alpha", "anyapp", { address: "https://inside.example.com/x" }, "o"), (e) => e.status === 400);
  assert.equal(w.calls.length, quiet, "an address that leads inside a network is never called");
  w.company.answer = () => json(302, {});
  await assert.rejects(w.connectors.connect("alpha", "anyapp", { address: "https://app.example.com/x" }, "o"), /moves somewhere else/);
  w.company.answer = () => json(200, {});
  await w.connectors.connect("alpha", "anyapp", { address: "https://app.example.com/x" }, "o");
  w.pass(1);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  w.pass(1);
  Object.assign(w.docs("alpha", "orders").o1, { fulfillmentStatus: "shipped", shippedAt: w.now().toISOString(), trackingNumber: "T1", trackingCarrier: "UPS", updatedAt: w.now().toISOString() });
  await w.alerts.sweep();
  Object.assign(w.docs("alpha", "orders").o1, { paymentStatus: "refunded", refundedAt: w.now().toISOString(), updatedAt: w.now().toISOString() });
  await w.alerts.sweep();
  const mine = w.calls.filter((c) => c.url === "https://app.example.com/x" && c.body.event !== "test");
  assert.deepEqual(mine.map((c) => c.body.event), ["order.paid", "order.sent", "order.refunded"]);
  assert.equal(mine[0].body.order.customer.email, "sam@example.com");
  assert.equal(mine[1].body.order.tracking.number, "T1");
  assert.equal(w.calls.filter((c) => c.url.includes("make.com") && c.body.event !== "test").length, 1);
  const { phrase } = await w.connectors.phrase("alpha", "anyapp");
  const header = mine[0].headers["X-Colophon-Order-Signature"];
  assert.equal(header, signatureOf(phrase, mine[0].raw, Number(/^t=(\d+)/.exec(header)[1])));
  await w.connectors.connect("beta", "anyapp", { address: "https://app.example.com/y" }, "o");
  assert.notEqual((await w.connectors.phrase("beta", "anyapp")).phrase, phrase);
});

test("Stallion: a paid order waits there for its label, once, and its own label's tracking marks the order sent", async () => {
  const w = world();
  const orders = [];
  let shipments = [];
  w.company.answer = (call) => {
    const u = new URL(call.url);
    if (u.pathname.endsWith("/shipments")) return json(200, { data: u.searchParams.has("order_id") ? shipments : [] });
    if (call.method === "POST") { orders.push({ id: 1, status: "awaiting_shipment", ...call.body }); return json(201, { data: orders.at(-1) }); }
    return json(200, { data: u.searchParams.has("search") ? orders : [] });
  };
  await w.connectors.connect("alpha", "stallion", { key: "t".repeat(40) }, "o");
  w.pass(1);
  w.order("alpha", "o1");
  w.order("alpha", "pick", { fulfillmentMethod: "pickup" });
  w.order("alpha", "digital", { customer: { name: "D", email: "d@example.com" } });
  await w.alerts.sweep();
  assert.equal(orders.length, 1);
  assert.equal(orders[0].display_id, "NO-o1");
  assert.equal(orders[0].customer.postal_code, "M5V 2T6");
  assert.equal(orders[0].value, 37);
  assert.doesNotMatch(JSON.stringify([...w.stores.rows.items]), /Sam|King St|sam@/);
  shipments = [{ tracking_number: "OTHER", service: "usps.x", status: "ready", created_at: w.now().toISOString(), to_address: { postal_code: "90210" } }];
  w.pass(10); await w.connectors.sweep();
  assert.deepEqual(w.docs("alpha", "appRequests"), {}, "another shop's parcel with the same number isn't ours");
  shipments.push({ tracking_number: "CP123", service: "canada_post.expedited", status: "ready", created_at: w.now().toISOString(), to_address: { postal_code: "m5v2t6" } });
  w.pass(10); await w.connectors.sweep(); await w.connectors.sweep();
  assert.deepEqual(Object.values(w.docs("alpha", "appRequests")).map((r) => [r.op, r.input.orderId, r.input.trackingCarrier, r.input.trackingNumber]), [["order.dispatch", "o1", "Canada Post", "CP123"]]);
});

test("Stallion: tracking the shop refuses is said, never shown as back, and never sends the parcel again", async () => {
  const w = world();
  const orders = [];
  let shipments = [];
  w.company.answer = (call) => {
    const u = new URL(call.url);
    if (u.pathname.endsWith("/shipments")) return json(200, { data: u.searchParams.has("order_id") ? shipments : [] });
    if (call.method === "POST") { orders.push({ id: 1, status: "awaiting_shipment", ...call.body }); return json(201, { data: orders.at(-1) }); }
    return json(200, { data: u.searchParams.has("search") ? orders : [] });
  };
  await w.connectors.connect("alpha", "stallion", { key: "t".repeat(40) }, "o");
  w.pass(1);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  shipments = [{ tracking_number: "CP123", service: "canada_post.expedited", status: "ready", created_at: w.now().toISOString(), to_address: { postal_code: "m5v2t6" } }];
  // The shop hasn't answered yet: asked again later, nothing said.
  w.shopAnswer = {};
  w.pass(10); await w.connectors.sweep();
  assert.deepEqual(await linesOf(w, "stallion"), [["NO-o1", "sent"]]);
  Object.assign(Object.values(w.docs("alpha", "appRequests"))[0], { status: "refused", reason: "This order is on hold." });
  w.pass(10); await w.connectors.sweep();
  const state = (await w.connectors.statesFor("alpha")).stallion;
  assert.deepEqual([await linesOf(w, "stallion"), state.failed, state.count], [[["NO-o1", "untracked"]], undefined, 1]);
  assert.match(state.recent[0].words, /on hold/);
  assert.match(state.note, /got no tracking/);
  await assert.rejects(w.connectors.again("alpha", "stallion"), /already gone/);
  assert.equal(orders.length, 1);
});

test("Stallion: no answer while an order goes in never makes it twice", async () => {
  const w = world();
  const orders = [];
  let fail = true;
  w.company.answer = (call) => {
    const u = new URL(call.url);
    if (call.method === "POST") { orders.push({ id: 1, status: "awaiting_shipment", ...call.body }); if (fail) throw new Error("cut off"); return json(201, { data: orders.at(-1) }); }
    return json(200, { data: u.searchParams.has("search") ? orders : [] });
  };
  await w.connectors.connect("alpha", "stallion", { key: "t".repeat(40) }, "o");
  w.pass(1);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  fail = false;
  w.pass(6); await w.connectors.sweep();
  assert.equal(orders.length, 1);
  assert.equal((await w.connectors.statesFor("alpha")).stallion.count, 1);
});

/** Mailchimp as its docs describe it: one account on server us21, two audiences unless told otherwise. */
function mailchimp(w, lists = [{ id: "list1", name: "Moth readers" }]) {
  const members = new Map();
  w.company.answer = (call) => {
    const u = new URL(call.url);
    assert.equal(u.host, "us21.api.mailchimp.com");
    if (call.headers.Authorization !== `Bearer ${MC_KEY}`) return json(401, { title: "API Key Invalid" });
    const path = u.pathname.replace("/3.0", "");
    if (path === "/") return json(200, { account_name: "Moth Press" });
    if (path === "/lists") return json(200, { lists });
    const one = /^\/lists\/(\w+)\/members\/([a-f0-9]{32})(\/tags)?$/.exec(path);
    if (!one) {
      const left = [...members].filter(([k, m]) => k.startsWith(path.split("/")[2]) && m.status === u.searchParams.get("status") && m.at >= u.searchParams.get("since_last_changed"));
      const offset = Number(u.searchParams.get("offset"));
      return json(200, { members: left.slice(offset, offset + 1).map(([, m]) => ({ email_address: m.email })), total_items: left.length });
    }
    const key = `${one[1]}/${one[2]}`;
    const had = members.get(key);
    if (call.method === "PUT") {
      members.set(key, { email: call.body.email_address, status: had?.status ?? call.body.status_if_new, at: had?.at ?? w.now().toISOString(), tags: [...new Set([...(had?.tags ?? []), ...call.body.tags])] });
      return json(200, { id: one[2], status: members.get(key).status });
    }
    if (!had) return json(404, { title: "Resource Not Found" });
    if (one[3]) { had.tags = [...new Set([...had.tags, ...call.body.tags.map((t) => t.name)])]; return json(204); }
    Object.assign(had, call.body, { at: w.now().toISOString() });
    return json(200, {});
  };
  return { members, of: (email, list = "list1") => members.get(`${list}/${memberHash(email)}`) ?? null };
}

test("Mailchimp: readers go in tagged, buyers get what they bought, and leaving goes both ways", async () => {
  const w = world();
  const mc = mailchimp(w);
  // She left in Mailchimp long ago, so the shop's list never brings her back.
  mc.members.set(`list1/${memberHash("gone@example.com")}`, { email: "gone@example.com", status: "unsubscribed", at: "2026-01-01", tags: [] });
  for (const who of ["ann", "bea", "gone"]) w.reader("alpha", `${who}@example.com`);
  w.reader("alpha", "cal@example.com", { status: "pending" });
  w.pass(5);
  const state = await w.connectors.connect("alpha", "mailchimp", { key: MC_KEY }, "o");
  assert.deepEqual([state.state, state.account, state.choice.name], ["working", "Moth Press", "Moth readers"]);
  await w.connectors.sweep();
  await w.connectors.sweep();
  assert.deepEqual(mc.of("ann@example.com").tags, ["Shop newsletter"]);
  assert.equal(mc.of("gone@example.com").status, "unsubscribed");
  assert.equal(mc.of("cal@example.com"), null);
  assert.equal(w.calls.filter((c) => c.method === "PUT").length, 3, "nobody is sent twice");

  w.pass(5);
  w.order("alpha", "o1", { customer: { name: "Bea", email: "bea@example.com" } });
  w.order("alpha", "o2", { customer: { name: "Zed", email: "zed@example.com" } });
  await w.alerts.sweep();
  assert.deepEqual(mc.of("bea@example.com").tags, ["Shop newsletter", "Customer", "Bought: Field *Notes*"]);
  assert.ok(!w.calls.some((c) => c.url.includes(memberHash("zed@example.com"))), "a buyer who isn't a reader is never looked up");

  w.pass(5);
  for (const who of ["ann@example.com", "bea@example.com"]) Object.assign(mc.of(who), { status: "unsubscribed", at: w.now().toISOString() });
  w.leave("alpha", "gone@example.com");
  await w.connectors.sweep();
  assert.deepEqual(Object.values(w.docs("alpha", "appRequests")).map((r) => r.input.email).filter((e) => e !== "gone@example.com").sort(), ["ann@example.com", "bea@example.com"], "every page of leavers is read");
  assert.doesNotMatch(JSON.stringify([...w.stores.rows.items, ...w.stores.rows.links]), /ann@|bea@|-us21/, "no addresses, and the code is sealed");
});

test("Mailchimp: someone who leaves there before the first run reaches them leaves the shop too, unless they said yes again", async () => {
  const w = world();
  const mc = mailchimp(w);
  for (const who of ["ann", "bea"]) w.reader("alpha", `${who}@example.com`);
  w.pass(5);
  await w.connectors.connect("alpha", "mailchimp", { key: MC_KEY }, "o");
  w.pass(2);
  for (const who of ["ann", "stranger", "zoe"]) mc.members.set(`list1/${memberHash(`${who}@example.com`)}`, { email: `${who}@example.com`, status: "unsubscribed", at: w.now().toISOString(), tags: [] });
  w.pass(1);
  await w.connectors.sweep();
  const told = () => Object.values(w.docs("alpha", "appRequests")).map((r) => r.input.email);
  assert.deepEqual(told(), ["ann@example.com"]);
  assert.deepEqual([mc.of("ann@example.com").status, mc.of("bea@example.com").status], ["unsubscribed", "subscribed"]);
  // Zoe says yes in the shop afterwards: her newer yes stands in the shop, and Mailchimp keeps her out.
  w.pass(5);
  w.reader("alpha", "zoe@example.com");
  await w.connectors.sweep();
  await w.connectors.sweep();
  assert.deepEqual(told(), ["ann@example.com"]);
  assert.equal(mc.of("zoe@example.com").status, "unsubscribed");
});

test("Mailchimp: two audiences ask, none says to make one, and a wrong code says so", async () => {
  const w = world();
  mailchimp(w, [{ id: "a", name: "One" }, { id: "b", name: "Two" }]);
  assert.equal((await w.connectors.connect("alpha", "mailchimp", { key: MC_KEY }, "o")).state, "choose");
  assert.equal((await w.connectors.choose("alpha", "mailchimp", "b")).choice.name, "Two");
  mailchimp(w, []);
  await assert.rejects(w.connectors.connect("beta", "mailchimp", { key: MC_KEY }, "o"), /no audience yet/);
  await assert.rejects(w.connectors.connect("beta", "mailchimp", { key: MC_KEY.replace("ab", "cd") }, "o"), /Connect it again/);
  await assert.rejects(w.connectors.connect("beta", "mailchimp", { key: "ab".repeat(16) }, "o"), /isn't a Mailchimp code/);
});

test("Slack: a hello on connecting, then each order with nothing about the buyer and no marks of its own", async () => {
  const w = world();
  w.company.answer = () => new Response("ok");
  await w.connectors.connect("alpha", "slack", { address: SLACK }, "o");
  assert.match(w.calls[0].body.text, /Hello from your shop/);
  w.order("alpha", "o1", { orderId: "A<!channel>&1" });
  await w.alerts.sweep();
  const sent = w.calls.at(-1);
  assert.equal(sent.url, SLACK);
  assert.equal(sent.body.text, "New order A&lt;!channel&gt;&amp;1, $42.00 CAD");
  assert.ok(sent.body.blocks.every((b) => (b.text ?? b.elements[0]).type === "plain_text"));
  assert.match(sent.raw, /2 × Field \*Notes\*/);
  assert.doesNotMatch(sent.raw, /Sam|sam@|King St/);
  for (const bad of ["https://hooks.slack.com.evil.example/services/T00000000/B00000000/abcdefghijklmnopqrstuvwx", "https://hooks.slack.com/workflows/T1/A1/1/x"]) await assert.rejects(w.connectors.connect("beta", "slack", { address: bad }, "o"), /isn't a Slack channel address/);
  // Slack answers 404 once the channel's address is removed there.
  w.company.answer = () => json(404);
  w.order("alpha", "o2");
  await w.alerts.sweep();
  assert.equal((await w.connectors.statesFor("alpha")).slack.state, "fix");
});

test("Zapier: a made-up order checks the Zap's address, real ones follow, and Colophon's own Zapier app is left alone", async () => {
  const w = world();
  w.company.answer = () => json(200, { status: "success" });
  await w.connectors.connect("alpha", "zapier", { address: ZAP }, "o");
  assert.equal(w.calls[0].url, ZAP);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  assert.match(w.calls.at(-1).raw, /NO-o1.*sam@example\.com|sam@example\.com.*NO-o1/);
  const mine = [...w.installStores.installs.rows.values()].map((i) => i.appId);
  assert.deepEqual(mine, [ownAppId("zaps")]);
  await w.connectors.disconnect("alpha", "zapier", "o");
  assert.equal((await w.connectors.statesFor("alpha")).zapier.state, "off");
  await assert.rejects(w.connectors.connect("alpha", "zapier", { address: "https://zapier.com/app/zaps" }, "o"), /isn't a Zapier address/);
});

test("disconnecting forgets everything, a late goodbye doesn't undo a new connection, and shops never mix", async () => {
  const w = world();
  w.company.answer = () => json(200, {});
  await w.connectors.connect("alpha", "discord", { address: HOOK }, "o");
  await w.connectors.connect("beta", "discord", { address: HOOK }, "o");
  w.pass(1);
  w.order("alpha", "o1");
  await w.alerts.sweep();
  await w.connectors.disconnect("alpha", "discord", "o");
  await w.connectors.disconnect("alpha", "discord", "o");
  assert.equal(w.stores.rows.items.size, 0);
  assert.equal((await w.connectors.statesFor("alpha")).discord.state, "off");
  assert.equal((await w.connectors.statesFor("beta")).discord.state, "working");
  await w.connectors.connect("alpha", "discord", { address: HOOK }, "o");
  await w.alerts.deliver();
  assert.equal((await w.connectors.statesFor("alpha")).discord.state, "working");
  // Removed as any app is (Settings › Apps' own Remove): the goodbye alert forgets it.
  await w.installs.removeForShop("alpha", ownAppId("discord"), "o");
  await w.alerts.deliver();
  assert.equal((await w.connectors.statesFor("alpha")).discord.state, "off");
  await w.connectors.forgetShop("beta");
  assert.equal(w.stores.rows.links.size, 0);
});

test("alerts must be signed, details are sealed, and the built-in apps stay off the public store", async () => {
  const w = world();
  w.company.answer = () => json(200, { name: "x" });
  await w.connectors.connect("alpha", "discord", { address: HOOK }, "owner@example.com");
  await assert.rejects(w.connectors.alert("discord", { headers: { "x-colophon-signature": "nope" }, rawBody: "{}" }), (e) => e.status === 401);
  assert.doesNotMatch(JSON.stringify([...w.stores.rows.links, ...w.installStores.installs.rows]), /abcdefghijklmnop|cak_/);
  assert.ok(!JSON.stringify(await w.connectors.list()).includes("sealed"));
  assert.ok(!(await w.appStore.listOnStore()).some((a) => a.listing.details.name === "Discord"));
  await assert.rejects(w.installs.installOwn({ shopId: "alpha", appId: ownAppId("chitchats"), by: "x" }), (e) => e.status === 404, "only the built-in ones skip the permission page");
});
