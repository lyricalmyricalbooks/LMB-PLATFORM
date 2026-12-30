import test from "node:test";
import assert from "node:assert/strict";
import { fakeRegistry } from "../../setup/fakes.js";
import { hashServiceKey } from "../email/http.js";
import { readWalletConfig } from "./config.js";
import { classOf, createWallet, objectOf } from "./index.js";

const ISSUER = "3388000000012345678", ACCOUNT = "platform-wallet@lmb-platform-prod.iam.gserviceaccount.com";
const ENV = { GOOGLE_WALLET: "on", GOOGLE_WALLET_ISSUER: ISSUER, PLATFORM_PROJECT: "lmb-platform-prod" };
const KEYS = { fern: "fern-service-key-0123456789abcdefgh", wasp: "wasp-service-key-0123456789abcdefgh" };
const LOOK = { name: "Fern & Comb", colour: "#1f4a3c", picture: "https://fern.example/card-art/tiles.png", logo: "https://fern.example/card-art/f.png", site: "https://fern.example" };
const PERSON = { key: "a".repeat(64), code: "CARD-23456789ABCDEFGHJKLM", name: "Maya Chen", points: { label: "Points", value: "84" }, lines: [{ label: "Next reward", value: "$10 off" }] };

/** A pretend Google: signs, swaps, and keeps classes and cards by id. */
function fakeGoogle({ refuse = null } = {}) {
  const kept = new Map(), calls = [];
  const answer = (status, body = {}) => ({ ok: status < 300, status, json: async () => body });
  const fetch = async (url, { method, body, headers }) => {
    calls.push(`${method} ${url}`);
    const no = refuse?.(url, method);
    if (no) return answer(no, { error: { message: "no" } });
    if (url.includes(":signJwt")) { assert.equal(headers.Authorization, "Bearer server-token"); return answer(200, { signedJwt: `signed.${Buffer.from(JSON.parse(body).payload).toString("base64url")}` }); }
    if (url.startsWith("https://oauth2.googleapis.com/")) return answer(200, { access_token: "wallet-token", expires_in: 3600 });
    assert.equal(headers.Authorization, "Bearer wallet-token");
    const given = JSON.parse(body), id = given.id;
    if (method === "POST") { if (kept.has(id)) return answer(409); kept.set(id, given); return answer(200, given); }
    if (!kept.has(id)) return answer(404);
    kept.set(id, { ...kept.get(id), ...given });
    return answer(200);
  };
  return { fetch, kept, calls };
}
async function build({ env = ENV, refuse, billing = {} } = {}) {
  const registry = fakeRegistry(), google = fakeGoogle({ refuse });
  for (const id of Object.keys(KEYS)) await registry.createShop(id, { shopId: id, status: "live", serviceKeyHash: hashServiceKey(KEYS[id]), billing: { access: "open", ...billing } });
  const wallet = createWallet({ env, fetch: google.fetch, token: async () => "server-token", registry, now: () => Date.parse("2026-12-30T18:00:00Z") });
  const call = (op, args = {}, shop = "fern", key = KEYS[shop]) => wallet.shopCall({ headers: { "x-shop-id": shop, authorization: `Bearer ${key}` }, body: { op: `wallet.${op}`, args } });
  return { call, google, wallet };
}

test("off until it is switched on with an issuer number", async () => {
  assert.equal(readWalletConfig({}).on, false);
  assert.equal(readWalletConfig({ ...ENV, GOOGLE_WALLET_ISSUER: "" }).on, false);
  assert.throws(() => readWalletConfig({ ...ENV, GOOGLE_WALLET_ISSUER: "BCR2DN" }), /digits/);
  assert.equal(readWalletConfig(ENV).account, ACCOUNT);
  const { call, google } = await build({ env: {} });
  assert.deepEqual(await call("status"), { google: false });
  assert.equal((await call("add", { look: LOOK, person: PERSON })).ok, false);
  assert.deepEqual(google.calls, []);
});

test("adding makes the shop's look and the card, then a link to Google that names only that card", async () => {
  const { call, google } = await build();
  assert.deepEqual(await call("status"), { google: true });
  const first = await call("add", { look: LOOK, person: PERSON });
  assert.match(first.link, /^https:\/\/pay\.google\.com\/gp\/v\/save\/signed\./);
  const claims = JSON.parse(Buffer.from(first.link.split("signed.")[1], "base64url"));
  assert.deepEqual([claims.iss, claims.aud, claims.typ], [ACCOUNT, "google", "savetowallet"]);
  assert.deepEqual(claims.payload, { loyaltyObjects: [{ id: `${ISSUER}.fern.${PERSON.key}`, classId: `${ISSUER}.fern` }] });
  const card = google.kept.get(`${ISSUER}.fern.${PERSON.key}`);
  assert.deepEqual([card.accountName, card.barcode.value, card.loyaltyPoints.balance.string, card.textModulesData[0].body], ["Maya Chen", PERSON.code, "84", "$10 off"]);
  // Pressing it again changes what is there and makes nothing new.
  assert.equal((await call("add", { look: LOOK, person: { ...PERSON, name: "Maya C" } })).ok, true);
  assert.equal(google.kept.size, 2);
  assert.equal(google.kept.get(card.id).accountName, "Maya C");
});

test("a change reaches a card that is there and says when there is none; forgetting empties it", async () => {
  const { call, google } = await build();
  assert.deepEqual(await call("change", { person: PERSON }), { ok: true, there: false });
  await call("add", { look: LOOK, person: PERSON });
  assert.deepEqual(await call("change", { person: { ...PERSON, points: null, lines: [] } }), { ok: true, there: true });
  const id = `${ISSUER}.fern.${PERSON.key}`;
  assert.deepEqual([google.kept.get(id).loyaltyPoints, google.kept.get(id).textModulesData], [null, []]);
  assert.deepEqual(await call("forget", { key: PERSON.key }), { ok: true });
  const gone = google.kept.get(id);
  assert.deepEqual([gone.state, gone.accountName, gone.barcode], ["INACTIVE", "", null]);
});

test("one shop never reaches another's cards, and a wrong key gets nothing", async () => {
  const { call, google } = await build();
  await call("add", { look: LOOK, person: PERSON });
  await call("forget", { key: PERSON.key }, "wasp");
  assert.equal(google.kept.get(`${ISSUER}.fern.${PERSON.key}`).state, "ACTIVE");
  await assert.rejects(call("status", {}, "fern", KEYS.wasp), /can't make wallet cards/);
  await assert.rejects(call("status", {}, "nobody", KEYS.fern), /can't make wallet cards/);
});

test("a paused shop adds none; Google's trouble is an answer, never a crash", async () => {
  const paused = await build({ billing: { access: "paused" } });
  assert.deepEqual(await paused.call("status"), { google: false });
  assert.equal((await paused.call("add", { look: LOOK, person: PERSON })).ok, false);
  const busy = await build({ refuse: (url, method) => (url.includes("loyaltyObject") && method === "POST" ? 503 : 0) });
  assert.deepEqual(await busy.call("add", { look: LOOK, person: PERSON }), { ok: false, retryable: true });
  const no = await build({ refuse: (url) => (url.includes("signJwt") ? 403 : 0) });
  assert.deepEqual(await no.call("add", { look: LOOK, person: PERSON }), { ok: false, retryable: false });
});

test("only whole, safe parts are sent", () => {
  assert.equal(classOf(ISSUER, "fern", { ...LOOK, logo: "http://x.example/a.png" }), null);
  assert.equal(classOf(ISSUER, "fern", { ...LOOK, colour: "green" }), null);
  assert.equal(classOf(ISSUER, "fern", { ...LOOK, picture: "javascript:1" }).heroImage, undefined);
  assert.equal(objectOf(ISSUER, "fern", { ...PERSON, key: "../wasp" }), null);
  assert.equal(objectOf(ISSUER, "fern", { ...PERSON, code: "9780000000000" }), null);
  assert.equal(objectOf(ISSUER, "fern", { ...PERSON, lines: Array(9).fill({ label: "A", value: "b" }) }).textModulesData.length, 3);
});
