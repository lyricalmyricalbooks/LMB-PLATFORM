// The owner's phone alerts: the sealed message against RFC 8291's own figures, once per trouble, quiet hours, and what counts.
import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify } from "node:crypto";
import { test } from "node:test";
import { fakePlatformState } from "../../control-room/fakes.js";
import { createPhoneAlerts } from "../../control-room/phoneAlerts.js";
import { KEYS, LOG, SETTINGS, createOwnerAlerts, isQuiet, lasted, readSubscription } from "./index.js";
import { emailsStopped, troubles, watchForPhone } from "./watch.js";
import { makeKeys, sealed, signedLine } from "./webPush.js";

const b = (text) => Buffer.from(text, "base64url");
const ME = "admin@example.com";
/** A pretend phone that can open what it is sent. */
function phone(n = 1) {
  const pair = createECDH("prime256v1");
  pair.generateKeys();
  const auth = Buffer.alloc(16, n);
  return {
    subscription: { endpoint: `https://web.push.apple.com/phone-${n}`, keys: { p256dh: pair.getPublicKey().toString("base64url"), auth: auth.toString("base64url") } },
    open(body) {
      const salt = body.subarray(0, 16);
      const from = body.subarray(21, 86);
      const h = (s, key, info, len) => Buffer.from(hkdfSync("sha256", key, s, info, len));
      const secret = h(auth, pair.computeSecret(from), Buffer.concat([Buffer.from("WebPush: info\0"), pair.getPublicKey(), from]), 32);
      const d = createDecipheriv("aes-128-gcm", h(salt, secret, "Content-Encoding: aes128gcm\0", 16), h(salt, secret, "Content-Encoding: nonce\0", 12));
      d.setAuthTag(body.subarray(-16));
      return JSON.parse(Buffer.concat([d.update(body.subarray(86, -16)), d.final()]).subarray(0, -1).toString());
    },
  };
}
async function setUp({ at = "2026-12-23T15:00:00Z", status = 201, admins = [ME] } = {}) {
  const state = fakePlatformState();
  const mine = phone();
  const heard = [];
  const w = { at: new Date(at), status, state, mine, heard };
  w.alerts = createOwnerAlerts({ state, admins, subject: "mailto:help@example.com", now: () => w.at, fetch: async (url, init) => { if (w.status < 300) heard.push(mine.open(init.body)); return new Response(null, { status: w.status }); } });
  assert.ok((await w.alerts.addPhone({ email: ME, subscription: mine.subscription, label: "iPhone", timeZone: "America/Toronto" })).id);
  w.later = (minutes) => { w.at = new Date(w.at.getTime() + minutes * 60_000); };
  return w;
}
const down = (shopId, name, kind = "checkout", since = "2026-12-23T14:58:00Z") => ({ tag: `${kind}-${shopId}`, kind, shopId, name, since });

test("a message is sealed exactly as RFC 8291's worked example", () => {
  const sender = createECDH("prime256v1");
  sender.setPrivateKey(b("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"));
  const body = sealed("When I grow up, I want to be a watermelon", { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" }, { salt: b("DGv6ra1nlYgDCS1FRnbzlw"), sender });
  assert.equal(body.toString("base64url"), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

test("the signed line names the push service and checks out with the public key", () => {
  const keys = makeKeys();
  const [, token, k] = /^vapid t=(.+), k=(.+)$/.exec(signedLine("https://web.push.apple.com/x", keys, { subject: "mailto:help@example.com", now: 0 }));
  const [head, claims, signature] = token.split(".");
  assert.deepEqual(JSON.parse(b(claims)), { aud: "https://web.push.apple.com", exp: 43200, sub: "mailto:help@example.com" });
  const pub = b(k);
  const key = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") } });
  assert.ok(verify("sha256", Buffer.from(`${head}.${claims}`), { key, dsaEncoding: "ieee-p1363" }, b(signature)));
});

test("only a browser's own push service is ever written to", () => {
  const good = phone().subscription;
  assert.ok(readSubscription(good));
  for (const endpoint of ["http://web.push.apple.com/x", "https://evil.example/x", "https://web.push.apple.com.evil.example/x", "https://web.push.apple.com:8443/x", "nonsense"]) assert.equal(readSubscription({ ...good, endpoint }), null, endpoint);
  assert.equal(readSubscription({ ...good, keys: { ...good.keys, p256dh: "abc" } }), null);
});

test("a checkout that stops buzzes once, and once more when it works again", async () => {
  const w = await setUp();
  await w.alerts.sweep([down("lantern", "Lantern Zines")]);
  w.later(15);
  await w.alerts.sweep([down("lantern", "Lantern Zines")]);
  assert.deepEqual(w.heard.map((h) => [h.title, h.body, h.url]), [["Lantern Zines can’t take orders", "Checkout stopped at 9:58. Tap to see what to do.", "/control/#shop/lantern"]]);
  w.later(15);
  await w.alerts.sweep([]);
  assert.equal(w.heard.length, 2);
  assert.deepEqual([w.heard[1].title, w.heard[1].body], ["Lantern Zines can take orders again", "Checkout stopped for 32 minutes."]);
  await w.alerts.sweep([]);
  assert.equal(w.heard.length, 2);
  assert.deepEqual((await w.state.get(LOG)).past, [{ kind: "checkout", name: "Lantern Zines", at: "2026-12-23T15:30:00.000Z", minutes: 32 }]);
});

test("quiet hours: a checkout still buzzes, an update waits for the morning, and one fixed by then says nothing", async () => {
  const w = await setUp({ at: "2026-12-23T06:00:00Z" }); // 1 am in Toronto
  const update = { tag: "update-2", kind: "update", detail: "It stopped by itself." };
  await w.alerts.sweep([down("a", "A Press"), update, { tag: "emails", kind: "emails" }]);
  assert.deepEqual(w.heard.map((h) => h.title), ["A Press can’t take orders"]);
  w.later(60);
  await w.alerts.sweep([update]); // the checkout and the emails are fine again: nobody is woken to hear it
  assert.equal(w.heard.length, 1);
  w.at = new Date("2026-12-23T12:05:00Z");
  await w.alerts.sweep([update]);
  assert.deepEqual(w.heard.map((h) => h.title), ["A Press can’t take orders", "An update went wrong"]);
  assert.equal(isQuiet(new Date("2026-12-23T12:00:00Z"), "America/Toronto"), false);
  assert.equal(isQuiet(new Date("2026-12-23T04:00:00Z"), "America/Toronto"), true);
});

test("many shops at once are one buzz", async () => {
  const w = await setUp();
  const all = ["a", "b", "c", "d"].map((id) => down(id, id.toUpperCase()));
  await w.alerts.sweep(all);
  await w.alerts.sweep([]);
  assert.deepEqual(w.heard.map((h) => h.title), ["4 shops can’t take orders", "4 shops can take orders again"]);
});

test("a switched-off kind stays quiet, a backup starts off, and a phone nobody uses any more is forgotten", async () => {
  const w = await setUp();
  await w.alerts.choose({ kind: "checkout", on: false });
  await w.alerts.choose({ kind: "__proto__", on: true });
  await w.alerts.sweep([down("a", "A"), down("b", "B", "backup")]);
  await w.alerts.sweep([]);
  assert.equal(w.heard.length, 0);
  w.status = 410;
  assert.equal(await w.alerts.test(), 0);
  assert.deepEqual((await w.state.get(SETTINGS)).phones, []);
  const gone = await setUp({ admins: ["someone-else@example.com"] });
  assert.equal(await gone.alerts.test(), 0, "a person taken off the list hears nothing");
});

test("a push service that is down never breaks the checks, and the phone is kept", async () => {
  const w = await setUp({ status: 503 });
  assert.deepEqual(await w.alerts.sweep([down("a", "A")]), { open: 1, sent: 0 });
  assert.equal((await w.state.get(SETTINGS)).phones.length, 1);
});

test("emails count as stopped after three failures in a row, until one gets through", () => {
  const e = (minute, status, more = {}) => ({ at: `2026-12-23T15:${String(minute).padStart(2, "0")}:00Z`, status, ...(status === "failed" ? { retryable: true } : {}), ...more });
  assert.equal(emailsStopped([e(1, "sent"), e(2, "failed"), e(3, "failed")]), null);
  assert.equal(emailsStopped([e(1, "sent"), e(4, "failed"), e(2, "failed"), e(3, "failed")]), "2026-12-23T15:02:00Z");
  assert.equal(emailsStopped([e(2, "failed", { retryable: false }), e(3, "failed", { retryable: false }), e(4, "failed", { retryable: false })]), null, "mistyped addresses don't count");
  assert.equal(emailsStopped([], "2026-12-23T15:02:00Z"), "2026-12-23T15:02:00Z", "a quiet hour isn't a repair");
  assert.equal(emailsStopped([e(9, "sent")], "2026-12-23T15:02:00Z"), null);
});

test("what counts: confirmed failures only, a broken address, and updates that stopped", () => {
  const at = "2026-12-23T15:00:00Z";
  const row = (shopId, checks, more = {}) => ({ shopId, pressName: shopId.toUpperCase(), status: "live", health: { checks }, ...more });
  const bad = (failures) => ({ ok: false, failures, since: at });
  const found = troubles({ rows: [
    row("once", { checkout: bad(1) }), row("twice", { checkout: bad(2), pages: bad(2), backup: bad(1) }), row("fine", { checkout: { ok: true } }),
    row("closed", { checkout: bad(9) }, { status: "paused" }), row("test", { checkout: bad(2), backup: bad(1) }, { testShop: true, testMode: true }),
    row("address", {}, { mainDomain: "a.example", domains: [{ name: "a.example", brokeAt: at }] }),
  ], pause: { paused: true, automatic: true, version: "1.2", at } });
  assert.deepEqual(found.map((t) => t.tag), ["website-twice", "checkout-twice", "backup-twice", "checkout-test", "website-address", "update-1.2"]);
  assert.deepEqual(troubles({ pause: { paused: true, by: "a person" } }), [], "a pause someone chose isn't trouble");
  assert.match(troubles({ update: { sending: { state: "failed", version: "2", at, untouched: true } } })[0].detail, /no real shop was touched/);
});

test("someone waiting and a job Autopilot stopped buzz once each, with nobody's name or words", async () => {
  const now = new Date("2026-12-23T15:00:00Z");
  const ago = (h) => new Date(now.getTime() - h * 3_600_000).toISOString();
  const wait = { now, tickets: [{ id: "T1", status: "open", subject: "Secret", email: "x@example.com", updatedAt: ago(30) }, { id: "T2", status: "open", updatedAt: ago(2) }],
    signups: [{ shopId: "s1", pressName: "Secret Press", status: "waiting", canRetry: true, lastTryAt: ago(3) }, { shopId: "s2", status: "waiting", canRetry: true, nextTryAt: ago(-1) }, { shopId: "s3", status: "waiting", canRetry: false }],
    autopilot: { "errors-tidy": { stopped: { at: ago(1), title: "Clear errors", why: "many" } }, "jobs-again": { stopped: null } } };
  const found = troubles(wait);
  assert.deepEqual(found.map((t) => [t.tag, t.since]), [["autopilot-errors-tidy", ago(1)], ["people-question-T1", ago(30)], ["people-shop-s1", ago(3)]]);
  assert.deepEqual(troubles({ ...wait, tickets: [wait.tickets[1]], signups: [], autopilot: null }), []);
  const w = await setUp();
  await w.alerts.sweep(found);
  await w.alerts.sweep(found);
  assert.equal(w.heard.length, 3);
  assert.doesNotMatch(JSON.stringify(w.heard), /Secret|example\.com/);
  assert.deepEqual(w.heard.map((h) => h.url.split("#")[1]).sort(), ["autopilot", "making", "support"]);
  // A second question a day old buzzes too, while the first is still open.
  await w.alerts.sweep(troubles({ ...wait, tickets: [wait.tickets[0], { ...wait.tickets[1], updatedAt: ago(25) }] }));
  assert.equal(w.heard.length, 4);
  // Answered: it is over, and says nothing more.
  await w.alerts.sweep([]);
  assert.equal(w.heard.length, 4);
});

test("when who is waiting can't be read, a shop that is down still buzzes and nothing about the waiting changes", async () => {
  const w = await setUp();
  const rows = [];
  let away = false;
  const read = (answer) => async () => { if (away) throw new Error("away"); return answer; };
  const look = () => watchForPhone({
    alerts: w.alerts, registry: { listShops: async () => rows }, state: w.state, sentLog: {}, now: () => w.at,
    tickets: { list: read([{ id: "T1", status: "open", updatedAt: "2026-12-22T09:00:00Z" }]) }, signups: { listByStatus: read([]) },
  });
  await look();
  assert.equal(w.heard.length, 1);
  away = true;
  rows.push({ shopId: "down", pressName: "Down", status: "live", health: { checks: { checkout: { ok: false, failures: 2, since: "2026-12-23T14:30:00Z" } } } });
  await look();
  assert.deepEqual(w.heard.length, 2, "the checkout");
  away = false;
  await look();
  assert.equal(w.heard.length, 2, "the question was never taken for answered, so it doesn't buzz again");
});

test("the health run's look reads the shops, the emails and the updates together", async () => {
  const w = await setUp();
  const asked = [];
  const registry = { listShops: async () => [{ shopId: "a", pressName: "A Press", status: "live", health: { checks: { pages: { ok: false, failures: 2, since: "2026-12-23T14:30:00Z" } } } }] };
  await watchForPhone({ alerts: w.alerts, registry, state: w.state, now: () => w.at, sentLog: { listSince: async (since) => { asked.push(since); return []; } } });
  assert.deepEqual(asked, ["2026-12-23T14:00:00.000Z"]);
  assert.deepEqual(w.heard.map((h) => h.title), ["A Press’s website is down"]);
});

test("the page is for platform admins, and never shows a key or a phone's address", async () => {
  const w = await setUp();
  const desk = createPhoneAlerts({ admins: [ME], alerts: w.alerts, now: () => w.at });
  const claims = { uid: "a", email: ME, email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(w.at.getTime() / 1000) };
  await assert.rejects(desk.view({ ...claims, email: "else@example.com" }), /platform admins only/);
  const view = await desk.view(claims);
  assert.equal(view.phones.length, 1);
  const said = JSON.stringify(view);
  assert.ok(!said.includes("push.apple.com") && !said.includes((await w.state.get(KEYS)).privateKey) && !said.includes(ME));
  await desk.test(claims);
  assert.equal(w.heard[0].title, "This is a test");
  await assert.rejects(desk.add(claims, { subscription: { endpoint: "https://evil.example" } }), /can’t get alerts/);
  assert.equal((await desk.choose(claims, { quiet: false })).quiet, false);
  assert.deepEqual((await desk.remove(claims, { id: view.phones[0].id })).phones, []);
});

test("how long, in words", () => assert.deepEqual([1, 24, 180, 4320].map(lasted), ["1 minute", "24 minutes", "3 hours", "3 days"]));
