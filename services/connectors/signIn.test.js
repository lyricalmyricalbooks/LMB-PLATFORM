// "Continue with Klaviyo / Discord": the round trip, who can finish it, and what's kept.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { fakeConnectorStores } from "../apps/fakes.js";
import { createConnectors } from "./connectors.js";
import { readFileSync } from "node:fs";
import { KLAVIYO_PERMISSIONS } from "./klaviyo.js";
import { createSignIns, signInClients } from "./signIn.js";

const HOOK = "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_ABC-123456";
const json = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), { status });
const ALPHA = { shopId: "alpha", hostingSites: ["alpha"], projectId: "lmb-test-shop", siteUrl: "https://alpha.example" };

function world(clients = { klaviyo: { id: "k-id", secret: "k-secret" }, mailchimp: { id: "m-id", secret: "m-secret" }, discord: { id: "d-id" }, slack: { id: "s-id", secret: "s-secret" } }) {
  let time = Date.parse("2026-12-23T12:00:00Z");
  const now = () => new Date(time);
  const kept = new Map();
  const states = { put: async (id, row) => { kept.set(id, row); }, take: async (id) => { const row = kept.get(id) ?? null; kept.delete(id); return row; } };
  const calls = [];
  const company = { answer: () => json(500) };
  const fetch = async (url, options = {}) => { const call = { url: String(url), method: options.method ?? "GET", headers: options.headers ?? {}, form: Object.fromEntries(new URLSearchParams(typeof options.body === "string" ? options.body : "")) }; calls.push(call); return company.answer(call); };
  const signIns = createSignIns({ clients, platformUrl: "https://platform.example/", states, fetch, now });
  const stores = fakeConnectorStores();
  const ownApps = { ready: true, sealKeyOf: (name) => createHash("sha256").update(name).digest(), ensure: async () => {}, appOf: (name) => ({ appId: `app_${name}`, appSecret: "s" }) };
  const installs = { authenticate: async () => null, installOwn: async () => ({ accessToken: "shop-key" }), removeForShop: async () => {} };
  const connectors = createConnectors({ ownApps, installs, ...stores, signIns, appCall: async () => ({ status: 200, body: {} }), fetch, lookup: async () => [{ address: "93.184.216.34" }], sleep: async () => {}, now });
  return { signIns, connectors, kept, calls, company, stores, pass: (minutes) => { time += minutes * 60_000; } };
}
async function allow(w, name, extra = {}) {
  const { url } = await w.connectors.signIn(ALPHA, name, `https://alpha.example/admin?x=1#settings/apps/${name}`);
  const asked = new URL(url);
  const back = await w.signIns.callback(name, { state: asked.searchParams.get("state"), code: "the-code", ...extra });
  return { asked, back, home: back.headers && new URL(back.headers.Location) };
}

test("Klaviyo: signs in, keeps only the lasting word, renews its pass, and lets go on Disconnect", async () => {
  const w = world();
  const { asked, home } = await allow(w, "klaviyo");
  assert.equal(asked.origin + asked.pathname, "https://www.klaviyo.com/oauth/authorize");
  assert.equal(asked.searchParams.get("redirect_uri"), "https://platform.example/api/connect/klaviyo/signed-in");
  assert.equal(home.hash, "#settings/apps/klaviyo");
  assert.equal(home.searchParams.get("x"), "1");
  assert.equal(home.searchParams.get("appSignIn"), "ok");
  assert.equal(home.search.includes("the-code"), false, "Klaviyo's code never reaches the shop's address");
  let passes = 0;
  w.company.answer = (c) => {
    if (c.url.endsWith("/oauth/token")) return json(200, { refresh_token: "lasting", access_token: `pass-${passes += 1}`, expires_in: 3600 });
    if (c.url.endsWith("/oauth/revoke")) return json(200, {});
    if (c.url.endsWith("/accounts")) return json(200, { data: [{ attributes: { contact_information: { organization_name: "Moth Press" } } }] });
    return json(200, { data: [{ id: "L1", attributes: { name: "Newsletter" } }], links: {} });
  };
  const done = await w.connectors.finish("alpha", "klaviyo", home.searchParams.get("appTicket"), "ada@example.com");
  assert.equal(done.state, "working");
  assert.equal(done.account, "Moth Press");
  const swap = w.calls[0];
  assert.equal(createHash("sha256").update(swap.form.code_verifier).digest("base64url"), asked.searchParams.get("code_challenge"));
  assert.equal(swap.headers.Authorization, `Basic ${Buffer.from("k-id:k-secret").toString("base64")}`);
  assert.equal(w.calls.find((c) => c.url.endsWith("/accounts")).headers.Authorization, "Bearer pass-2");
  assert.equal(JSON.stringify([...w.stores.rows.links.values()]).includes("lasting"), false, "sealed");
  // One pass serves every call until it runs out.
  await w.connectors.choose("alpha", "klaviyo", "L1");
  assert.equal(passes, 2);
  w.pass(61);
  await w.connectors.choose("alpha", "klaviyo", "L1");
  assert.equal(passes, 3);
  await w.connectors.disconnect("alpha", "klaviyo", "ada@example.com");
  assert.deepEqual([w.calls.at(-1).url, w.calls.at(-1).form.token], ["https://a.klaviyo.com/oauth/revoke", "lasting"]);
  assert.equal(w.stores.rows.links.size, 0);
});

test("Klaviyo: taken away on their side asks the owner to connect again; an outage doesn't", async () => {
  const w = world();
  w.company.answer = () => json(400, { error: "invalid_grant" });
  await assert.rejects(w.signIns.access("klaviyo", "r"), (e) => e.kind === "stop" && /Connect it again/.test(e.message));
  w.company.answer = () => json(503, {});
  await assert.rejects(w.signIns.access("klaviyo", "r"), (e) => e.kind === "later");
  await assert.rejects(world({}).signIns.access("klaviyo", "r"), (e) => e.kind === "later");
});

test("Discord: the channel picked there is connected with no secret, and its address is removed on Disconnect", async () => {
  const w = world();
  const { asked, home } = await allow(w, "discord");
  assert.equal(asked.searchParams.get("scope"), "webhook.incoming");
  w.company.answer = (c) => (c.url.endsWith("/oauth2/token") ? json(200, { webhook: { url: HOOK } }) : c.method === "DELETE" ? json(204) : json(200, { name: "orders" }));
  const done = await w.connectors.finish("alpha", "discord", home.searchParams.get("appTicket"), "ada@example.com");
  assert.equal(done.state, "working");
  assert.equal(w.calls[0].form.client_id, "d-id");
  assert.equal(w.calls[0].headers.Authorization, undefined);
  await w.connectors.disconnect("alpha", "discord", "ada@example.com");
  assert.deepEqual([w.calls.at(-1).method, w.calls.at(-1).url], ["DELETE", HOOK]);
});

test("Mailchimp: the account's own server is asked for once and kept with its lasting pass", async () => {
  const w = world();
  const { asked, home } = await allow(w, "mailchimp");
  assert.equal(asked.origin + asked.pathname, "https://login.mailchimp.com/oauth2/authorize");
  assert.equal(asked.searchParams.has("code_challenge"), false, "Mailchimp takes no PKCE");
  w.company.answer = (c) => {
    if (c.url.endsWith("/oauth2/token")) return json(200, { access_token: "mc-pass", expires_in: 0 });
    if (c.url.endsWith("/oauth2/metadata")) return json(200, { dc: "us7" });
    return json(200, c.url.includes("/lists") ? { lists: [{ id: "l1", name: "Readers" }] } : { account_name: "Moth" });
  };
  const done = await w.connectors.finish("alpha", "mailchimp", home.searchParams.get("appTicket"), "ada@example.com");
  assert.deepEqual([done.state, done.account], ["working", "Moth"]);
  assert.deepEqual([w.calls[0].form.client_id, w.calls[0].form.client_secret, w.calls[0].headers.Authorization], ["m-id", "m-secret", undefined]);
  assert.equal(w.calls[1].headers.Authorization, "OAuth mc-pass");
  assert.deepEqual([new URL(w.calls[2].url).host, w.calls[2].headers.Authorization], ["us7.api.mailchimp.com", "Bearer mc-pass"]);
  // An answer naming some other place is never called.
  const next = (await allow(w, "mailchimp")).home.searchParams.get("appTicket");
  w.company.answer = (c) => json(200, c.url.endsWith("/token") ? { access_token: "mc-pass" } : { dc: "evil.example/" });
  await assert.rejects(w.connectors.finish("alpha", "mailchimp", next, "ada@example.com"));
});

test("Slack: the channel picked there is connected and named, and the pass is handed back on Disconnect", async () => {
  const w = world();
  const slack = `https://hooks.slack.com/services/${["T00000000", "B00000000", "abcdefghijklmnopqrstuvwx"].join("/")}`;
  const { asked, home } = await allow(w, "slack");
  assert.equal(asked.searchParams.get("scope"), "incoming-webhook");
  w.company.answer = (c) => (c.url.endsWith("/oauth.v2.access") ? json(200, { ok: true, access_token: "slack-pass", team: { name: "Moth" }, incoming_webhook: { url: slack, channel: "#orders" } }) : json(200, { ok: true }));
  const done = await w.connectors.finish("alpha", "slack", home.searchParams.get("appTicket"), "ada@example.com");
  assert.equal(done.account, "Moth, #orders");
  await w.connectors.disconnect("alpha", "slack", "ada@example.com");
  assert.deepEqual([w.calls.at(-1).url, w.calls.at(-1).form.token], ["https://slack.com/api/auth.revoke", "slack-pass"]);
  // Slack says no with a 200.
  const next = (await allow(w, "slack")).home.searchParams.get("appTicket");
  w.company.answer = () => json(200, { ok: false, error: "invalid_code" });
  await assert.rejects(w.connectors.finish("alpha", "slack", next, "ada@example.com"));
});

test("an address the owner pasted is left alone, and Disconnect works when the company doesn't answer", async () => {
  const w = world();
  w.company.answer = () => json(200, { name: "orders" });
  await w.connectors.connect("alpha", "discord", { address: HOOK }, "ada@example.com");
  await w.connectors.disconnect("alpha", "discord", "ada@example.com");
  assert.equal(w.calls.some((c) => c.method === "DELETE"), false);
  const { home } = await allow(w, "discord");
  w.company.answer = (c) => (c.url.endsWith("/token") ? json(200, { webhook: { url: HOOK } }) : json(200, {}));
  await w.connectors.finish("alpha", "discord", home.searchParams.get("appTicket"), "a");
  w.company.answer = () => { throw new Error("down"); };
  assert.deepEqual(await w.connectors.disconnect("alpha", "discord", "a"), { state: "off" });
  assert.equal(w.stores.rows.links.size, 0);
});

test("a ticket works once, in time, for the shop that asked and its own app", async () => {
  const w = world();
  w.company.answer = (c) => (c.url.endsWith("/token") ? json(200, { webhook: { url: HOOK } }) : json(200, {}));
  const ticket = async () => (await allow(w, "discord")).home.searchParams.get("appTicket");
  const gone = (e) => e.status === 410;
  await assert.rejects(w.connectors.finish("beta", "discord", await ticket(), "eve"), gone);
  await assert.rejects(w.connectors.finish("alpha", "klaviyo", await ticket(), "ada"), gone);
  const late = await ticket(); w.pass(6);
  await assert.rejects(w.connectors.finish("alpha", "discord", late, "ada"), gone);
  const once = await ticket();
  await w.connectors.finish("alpha", "discord", once, "ada");
  await assert.rejects(w.connectors.finish("alpha", "discord", once, "ada"), gone);
  assert.equal((await w.signIns.callback("discord", { state: "nope", code: "x" })).status, 400);
});

test("saying no comes back plainly; only the shop's own address is ever returned to", async () => {
  const w = world();
  assert.equal((await allow(w, "discord", { error: "access_denied" })).home.searchParams.get("appSignIn"), "denied");
  assert.equal(w.kept.size, 0);
  for (const url of ["https://evil.example/admin", "http://alpha.example/admin", "nonsense"]) await assert.rejects(w.connectors.signIn(ALPHA, "discord", url), (e) => e.status === 400);
});

test("offered only once Colophon is registered with the company", async () => {
  const states = await world().connectors.statesFor("alpha");
  assert.deepEqual(Object.keys(states).filter((name) => states[name].signIn), ["klaviyo", "mailchimp", "discord", "slack"]);
  const none = world(signInClients({ KLAVIYO_CLIENT_ID: "only-half" }));
  assert.equal(Object.values(await none.connectors.statesFor("alpha")).some((s) => s.signIn), false);
  await assert.rejects(none.connectors.signIn(ALPHA, "klaviyo", "https://alpha.example/admin"), (e) => e.status === 409);
});

test("the shop's page opens Klaviyo's form with exactly what the connection needs ticked", () => {
  const catalog = readFileSync(new URL("../../apps/shop/src/app/admin/apps/catalog.ts", import.meta.url), "utf8");
  assert.equal(/create-private-api-key\?scopes=([^"]+)"/.exec(catalog)[1], KLAVIYO_PERMISSIONS.join(","));
});
