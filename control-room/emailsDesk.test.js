// The control room's Emails page: admins only; From Colophon counts each email's sends over 30 days (never a test, never
// a shop's own email) and draws a preview; "Send a test to me" goes only to the admin who asked, marked [Test], and only
// when sending is on; only the friendly extras can be paused, and the real email service then skips them (a test still
// goes); From shops counts each shop's own log, what it turned off or rewrote and what waits to retry, counts only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DAYS, PAUSES_RECORD, WORDS_RECORD, createEmailsDesk, emailsDeskRoutes, summarizePlatformEmails, summarizeShopEmails } from "./emailsDesk.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { PAUSABLE_KINDS, PLATFORM_EMAILS } from "../services/email/catalog.js";
import { SHOP_EMAILS } from "../services/email/shopCatalog.js";
import { createEmailService } from "../services/email/index.js";
import { fakeGmailFetch, fakeSentLog, pretendEmailEnv } from "../services/email/fakes.js";
import { fakeShopData } from "../accounts/fakes.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";
import { createApi } from "../signup/api.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { platformSettings } from "../services/settings.js";

const NOW = Date.parse("2026-12-08T12:00:00Z");
const ADMIN = { uid: "uid-admin", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const OWNER = { uid: "uid-owner", email: "owner@example.com", email_verified: true };
const ago = (days) => new Date(NOW - days * 86_400_000).toISOString();

async function world({ sending = true, broken = [] } = {}) {
  const registry = fakeRegistry();
  await registry.createShop("moth-press", { shopId: "moth-press", status: "live", pressName: "Moth Press" });
  await registry.createShop("fern-goods", { shopId: "fern-goods", status: "live", pressName: "Fern Goods" });
  await registry.createShop("new-press", { shopId: "new-press", status: "making" });
  await registry.createShop("gone-press", { shopId: "gone-press", status: "live", closure: { at: "2026-11-01" } });
  const real = fakeShopData();
  const shopData = { ...real, find: async (shopId, ...rest) => { if (broken.includes(shopId)) throw new Error("no answer"); return real.find(shopId, ...rest); } };
  const records = new Map();
  const state = { get: async (name) => records.get(name) ?? null, set: async (name, value) => void records.set(name, value) };
  const activity = { rows: [], record: async (entry) => void activity.rows.push(entry) };
  const sentLog = fakeSentLog();
  const sent = [];
  const email = { settings: platformSettings({}), sendPlatform: async (message) => void sent.push(message) };
  const desk = createEmailsDesk({
    admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), sentLog, email, sending: () => sending, state,
    registry, auditLog: fakeAuditLog(), shopData, activity, now: () => new Date(NOW),
  });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: emailsDeskRoutes(desk), log: () => {} });
  const auth = (claims) => ({ Authorization: `Bearer ${JSON.stringify(claims)}` });
  const ask = (claims, path, body) => api({ method: "POST", path, body, headers: auth(claims) });
  const get = (claims, path) => api({ method: "GET", path, headers: auth(claims) });
  return { desk, ask, get, sentLog, sent, records, activity, shopData: real };
}

test("only admins open the Emails page, its previews, tests and pauses", async () => {
  const { get, ask } = await world();
  for (const path of ["/api/control/emails", "/api/control/emails/shops"]) assert.equal((await get(OWNER, path)).status, 403, path);
  for (const path of ["/api/control/emails/preview", "/api/control/emails/test", "/api/control/emails/pause", "/api/control/emails/words", "/api/control/emails/shop-preview"]) {
    assert.equal((await ask(OWNER, path, { kind: "trial-tip", id: "order-confirmed" })).status, 403, path);
  }
});

test("From Colophon lists every email with its 30-day sends and failures, skipping tests, old sends and shops' own emails", async () => {
  const { get, sentLog } = await world();
  await sentLog.put("a", { kind: "owner-welcome", status: "sent", at: ago(1), platform: true, shopId: "moth-press" });
  await sentLog.put("b", { kind: "owner-welcome", status: "sent", at: ago(3), platform: true, shopId: "fern-goods" });
  await sentLog.put("c", { kind: "owner-welcome", status: "failed", at: ago(2), platform: true });
  await sentLog.put("d", { kind: "owner-welcome", status: "sent", at: ago(DAYS + 1), platform: true });
  await sentLog.put("e", { kind: "owner-welcome", status: "sent", at: ago(1), platform: true, test: true });
  await sentLog.put("f", { kind: "owner-welcome", status: "sent", at: ago(1), shopId: "moth-press" });
  const response = await get(ADMIN, "/api/control/emails");
  assert.equal(response.status, 200);
  const page = response.body;
  assert.equal(page.emails.length, PLATFORM_EMAILS.length);
  assert.equal(page.sending, true);
  const welcome = page.emails.find((e) => e.kind === "owner-welcome");
  assert.deepEqual([welcome.sent, welcome.failed, welcome.lastAt], [2, 1, ago(1)]);
  assert.deepEqual([page.totals.sent, page.totals.failed, page.totals.paused], [2, 1, 0]);
  assert.ok(page.sections.length > 0 && page.emails.every((e) => page.sections.some((s) => s.id === e.section)));
});

test("a preview draws the email with its sample words, in French where it has French", async () => {
  const { ask } = await world();
  const en = (await ask(ADMIN, "/api/control/emails/preview", { kind: "owner-welcome" })).body;
  assert.ok(en.subject && en.html.includes("<") && en.text);
  assert.doesNotMatch(en.html, /undefined|NaN/);
  const french = PLATFORM_EMAILS.find((e) => e.french);
  const fr = (await ask(ADMIN, "/api/control/emails/preview", { kind: french.kind, language: "fr" })).body;
  assert.equal(fr.language, "fr");
  assert.equal((await ask(ADMIN, "/api/control/emails/preview", { kind: "no-such-email" })).status, 404);
});

test("Send a test to me goes only to the admin who asked, marked as a test, and only while sending is on", async () => {
  const { ask, sent } = await world();
  const response = await ask(ADMIN, "/api/control/emails/test", { kind: "trial-tip", to: "someone@example.com" });
  assert.equal(response.status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "admin@example.com");
  assert.equal(sent[0].test, true);
  assert.equal(sent[0].kind, "trial-tip");
  const off = await world({ sending: false });
  assert.equal((await off.ask(ADMIN, "/api/control/emails/test", { kind: "trial-tip" })).status, 409);
  assert.equal(off.sent.length, 0);
});

test("only the friendly extras pause; pausing is recorded and shows on the page", async () => {
  const { ask, get, records, activity, desk } = await world();
  assert.equal((await ask(ADMIN, "/api/control/emails/pause", { kind: "owner-welcome", paused: true })).status, 400);
  assert.equal((await ask(ADMIN, "/api/control/emails/pause", { kind: "trial-tip", paused: true })).status, 200);
  assert.ok(records.get(PAUSES_RECORD).kinds["trial-tip"]);
  assert.equal(await desk.isPaused("trial-tip"), true);
  assert.equal(await desk.isPaused("owner-welcome"), false);
  const tip = (await get(ADMIN, "/api/control/emails")).body.emails.find((e) => e.kind === "trial-tip");
  assert.equal(tip.paused, true);
  await ask(ADMIN, "/api/control/emails/pause", { kind: "trial-tip", paused: false });
  assert.equal(await desk.isPaused("trial-tip"), false);
  assert.deepEqual(activity.rows.map((r) => r.what), ["email-paused", "email-resumed"]);
});

test("the email service skips a paused friendly extra, still sends a test of it, and marks the test in its subject", async () => {
  const registry = fakeRegistry();
  const mail = fakeGmailFetch();
  const sentLog = fakeSentLog();
  const paused = new Set(PAUSABLE_KINDS);
  const service = createEmailService({ env: pretendEmailEnv(), fetch: mail.fetch, registry, sentLog, paused: (kind) => paused.has(kind), sleep: async () => {} });
  const tip = PLATFORM_EMAILS.find((e) => e.kind === "trial-tip");
  const skipped = await service.sendPlatform({ kind: "trial-tip", to: "owner@example.com", data: tip.sample, idempotencyKey: "tip-1" });
  assert.equal(skipped.paused, true);
  assert.equal(mail.requests.length, 0);
  await service.sendPlatform({ kind: "trial-tip", to: "admin@example.com", data: tip.sample, idempotencyKey: "tip-test", test: true });
  assert.equal(mail.requests.length, 1);
  assert.match(mail.requests[0].body.subject, /^\[Test\] /);
  assert.equal([...sentLog.entries.values()][0].test, true);
});

test("From shops counts each live shop's own emails, what it turned off or rewrote and what waits, counts only", async () => {
  const { get, shopData } = await world();
  await shopData.set("moth-press", "settings/notifications", { order_confirmation: { enabled: false } });
  await shopData.set("moth-press", "emailLog/1", { kind: "order-confirmed", status: "sent", at: ago(1), to: "shopper@example.com" });
  await shopData.set("moth-press", "emailLog/2", { kind: "order-confirmed", status: "failed", at: ago(2) });
  await shopData.set("moth-press", "emailLog/3", { kind: "order-confirmed", status: "sent", at: ago(DAYS + 2) });
  await shopData.set("moth-press", "emailOutbox/1", { status: "pending" });
  await shopData.set("fern-goods", "emailOutbox/1", { status: "sent" });
  await shopData.set("gone-press", "emailLog/1", { kind: "order-confirmed", status: "sent", at: ago(1) });
  const page = (await get(ADMIN, "/api/control/emails/shops")).body;
  assert.equal(page.shops, 2);
  assert.equal(page.emails.length, SHOP_EMAILS.length);
  assert.deepEqual([page.totals.sent, page.totals.waiting, page.totals.waitingShops], [1, 1, 1]);
  assert.doesNotMatch(JSON.stringify(page), /shopper@example\.com/);
  assert.deepEqual(page.unread, []);
});

test("one shop that can't be read is named and never stops the rest", async () => {
  const { get } = await world({ broken: ["fern-goods"] });
  const page = (await get(ADMIN, "/api/control/emails/shops")).body;
  assert.equal(page.shops, 1);
  assert.deepEqual(page.unread.map((u) => u.shopId), ["fern-goods"]);
});

test("a shop preview fills the shop's default words; an unknown email is refused", async () => {
  const { ask } = await world();
  const editable = SHOP_EMAILS.find((e) => e.template);
  const preview = (await ask(ADMIN, "/api/control/emails/shop-preview", { id: editable.id })).body.preview;
  assert.ok(preview.subject && preview.body);
  assert.doesNotMatch(preview.subject + preview.body, /\{\{/);
  assert.equal((await ask(ADMIN, "/api/control/emails/shop-preview", { id: "nope" })).status, 404);
});

test("emails have stopped when one failed in the last day and nothing went out since", () => {
  const now = new Date(NOW);
  const at = (hours) => new Date(NOW - hours * 3_600_000).toISOString();
  const failed = { kind: "owner-welcome", status: "failed", platform: true };
  const sent = { kind: "owner-welcome", status: "sent", platform: true };
  assert.deepEqual(summarizePlatformEmails({ sending: true, now, entries: [{ ...sent, at: at(5) }, { ...failed, at: at(2) }, { ...failed, at: at(1) }] }).stopped, { failed: 2, since: at(1) });
  assert.equal(summarizePlatformEmails({ sending: true, now, entries: [{ ...failed, at: at(2) }, { ...sent, at: at(1) }] }).stopped, null);
  assert.equal(summarizePlatformEmails({ sending: true, now, entries: [{ ...failed, at: at(30) }] }).stopped, null);
  assert.equal(summarizePlatformEmails({ sending: false, now, entries: [{ ...failed, at: at(1) }] }).stopped, null);
});

test("the summaries never fail on empty input", () => {
  assert.equal(summarizePlatformEmails({}).totals.sent, 0);
  assert.equal(summarizeShopEmails().totals.sent, 0);
});

test("the owner's own words are drawn while typed, kept, shown on the list, and put back to the usual ones", async () => {
  const { desk, ask, get, records, activity } = await world();
  const words = { subject: "{shop} is yours", line: "Write back any time." };
  const typed = await ask(ADMIN, "/api/control/emails/preview", { kind: "owner-welcome", words });
  assert.equal(typed.body.subject, "Moth Press is yours");
  assert.match(typed.body.html, /Write back any time\./);
  assert.equal(await desk.ownWords("owner-welcome"), null, "drawing keeps nothing");
  assert.equal((await ask(ADMIN, "/api/control/emails/preview", { kind: "owner-welcome", words: { line: "www.x.example" } })).status, 400);

  for (const kind of ["sign-in-code", "terms-changed", "morning-note"]) assert.equal((await ask(ADMIN, "/api/control/emails/words", { kind, words })).status, 400, kind);
  assert.equal((await ask(ADMIN, "/api/control/emails/words", { kind: "owner-welcome", words })).body.words.by, "admin@example.com");
  await ask(ADMIN, "/api/control/emails/words", { kind: "bill-paid", words: { line: "Thank you." } });
  assert.equal((await desk.ownWords("owner-welcome")).line, "Write back any time.");
  const row = (await get(ADMIN, "/api/control/emails")).body.emails.find((e) => e.kind === "owner-welcome");
  assert.equal(row.subject, "Moth Press is yours");
  assert.equal(row.own.words.line, "Write back any time.");
  assert.equal((await get(ADMIN, "/api/control/emails")).body.emails.find((e) => e.kind === "sign-in-code").own, null);

  const back = await ask(ADMIN, "/api/control/emails/words", { kind: "owner-welcome", words: { subject: "", line: " " } });
  assert.equal(back.body.words, null);
  await ask(ADMIN, "/api/control/emails/words", { kind: "owner-welcome", words: {} });
  assert.deepEqual(Object.keys(records.get(WORDS_RECORD).kinds), ["bill-paid"]);
  assert.deepEqual(activity.rows.map((r) => [r.what, r.detail.name]), [["email-words", "Your shop is ready"], ["email-words", "Receipt for a paid bill"], ["email-words-usual", "Your shop is ready"]]);
});

test("a record that can't be read is never written over with one email's words", async () => {
  const { desk, records } = await world();
  records.set(WORDS_RECORD, { kinds: { "bill-paid": { line: "Kept" } } });
  const broken = createEmailsDesk({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), sentLog: fakeSentLog(), email: { settings: platformSettings({}) }, registry: fakeRegistry(), now: () => new Date(NOW),
    state: { get: async () => { throw new Error("no answer"); }, set: async (name, value) => void records.set(name, value) } });
  await assert.rejects(broken.saveWords(ADMIN, { kind: "owner-welcome", words: { line: "Hi" } }), /no answer/);
  assert.equal(await broken.ownWords("bill-paid"), null, "an email goes as usual");
  assert.equal((await desk.ownWords("bill-paid")).line, "Kept");
});

test("pausing one email while the record can't be read keeps the others paused", async () => {
  const saved = { kinds: { "trial-tip": { at: ago(3), by: "admin@example.com" } } };
  let written = null;
  const desk = createEmailsDesk({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), now: () => new Date(NOW),
    state: { get: async () => { throw new Error("no answer"); }, set: async (_name, value) => { written = value; } } });
  const other = [...PAUSABLE_KINDS].find((kind) => !saved.kinds[kind]);
  await assert.rejects(desk.pause(ADMIN, { kind: other, paused: true }));
  assert.equal(written, null);
});
