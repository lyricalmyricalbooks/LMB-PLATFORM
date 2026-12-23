// A move with no gap, the reminders for an address left halfway, and the email for a name just bought (moving.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createDomainService } from "./domains.js";
import { needsOf, prepareLines, prepareRecords, reminderDue } from "./moving.js";
import { fakeDeploy, fakeEnvFiles, fakeHosting, fakePlatformEmail, fakeProfileFiles, fakePublicLines, fakeSellers } from "./fakes.js";
import { fakeAuditLog, fakeRegistry } from "../../setup/fakes.js";

const SHOP = "moth-press";
const NAME = "mothpress.example";
const HOUR = 3_600_000, DAY = 24 * HOUR;
const START = Date.parse("2026-12-24T12:00:00Z");
const OLD = { host: NAME, type: "A", value: "192.0.2.10" };
const OURS = { host: NAME, type: "A", value: "199.36.158.100" };
const OWNER = { host: NAME, type: "TXT", value: "hosting-site=moth-press" };
const PROOF = { host: `_acme-challenge.${NAME}`, type: "TXT", value: "proof-1" };

async function world({ old = true } = {}) {
  const registry = fakeRegistry();
  await registry.createShop(SHOP, { shopId: SHOP, projectId: SHOP, status: "live", pressName: "Moth Press", ownerEmail: "owner@example.com" });
  const hosting = fakeHosting(), emails = fakePlatformEmail(), publicLines = fakePublicLines(), auditLog = fakeAuditLog();
  let at = START, bought = false;
  if (old) publicLines.show(OLD);
  const service = createDomainService({
    registry, auditLog, hosting, publicLines, deploy: fakeDeploy(), sellers: fakeSellers({ [NAME]: { registrar: { name: "GoDaddy.com, LLC" } } }), platformDomain: "platform.example",
    registries: { ask: async () => (bought ? "taken" : "free") }, now: () => at, envFiles: fakeEnvFiles({}), profileFiles: fakeProfileFiles({}), email: emails,
  });
  return {
    registry, hosting, publicLines, service, at: (ms) => (at = START + ms), buy: () => (bought = true),
    entry: async () => (await registry.getShop(SHOP)).domains.find((d) => d.name === NAME),
    sent: (kind) => emails.list().filter((m) => m.kind === kind).map((m) => m.data),
    act: (op) => service.keepOldSite(SHOP, NAME, op === "keep"),
  };
}
const shows = (check) => check.guide?.lines.map((l) => [l.action, l.name, l.status]) ?? [];

test("a website open at the address: we ask first, then the padlock, then the switch, and only then the old line goes", async () => {
  const w = await world();
  const first = await w.service.connect(SHOP, NAME);
  assert.equal(first.move, "ask");
  assert.deepEqual((await w.entry()).needs, { kind: "choose", left: 0 });

  assert.equal((await w.act("keep")).move, "making", "Google hasn't made the proof line yet");
  w.hosting.set(SHOP, NAME, "moving");
  const prepare = await w.service.check(SHOP, NAME);
  assert.equal(prepare.move, "prepare");
  assert.deepEqual(shows(prepare), [["add", "@", "needed"], ["add", "_acme-challenge", "needed"]], "nothing to take out, and not the address");

  w.publicLines.show(OWNER); w.publicLines.show(PROOF);
  assert.deepEqual(shows(await w.service.check(SHOP, NAME)).map((l) => l[2]), ["in", "in"]);
  assert.equal((await w.entry()).needs.kind, "us");
  assert.equal(w.sent("domain-ready-to-switch").length, 0);

  w.at(3 * HOUR);
  w.hosting.set(SHOP, NAME, "ready-to-switch");
  await w.service.checkAll(); await w.service.checkAll();
  assert.equal(w.sent("domain-ready-to-switch").length, 1);
  assert.equal(w.sent("domain-ready-to-switch")[0].seller, "GoDaddy");
  const swap = await w.service.check(SHOP, NAME);
  assert.equal(swap.move, "switch");
  assert.ok(shows(swap).some((l) => l[0] === "remove") && shows(swap).some((l) => l[0] === "add" && l[2] === "needed"));
  // Google going back a step never takes the owner back.
  w.hosting.set(SHOP, NAME, "moving");
  assert.equal((await w.service.check(SHOP, NAME)).move, "switch");

  w.publicLines.hide(OLD); w.publicLines.show(OURS);
  w.hosting.set(SHOP, NAME, "live");
  assert.equal((await w.service.check(SHOP, NAME)).move, undefined);
  assert.equal((await w.entry()).needs, null);
});

test("switching right away shows every line at once, and changing your mind works", async () => {
  const w = await world();
  await w.service.connect(SHOP, NAME);
  await w.act("keep");
  const now = await w.act("switch");
  assert.equal(now.move, undefined);
  assert.deepEqual(shows(now).map((l) => l[0]).sort(), ["add", "remove"]);
});

test("nothing is asked when no website is there, or our line is in already", async () => {
  const bare = await world({ old: false });
  assert.equal((await bare.service.connect(SHOP, NAME)).move, undefined);
  const half = await world();
  half.publicLines.show(OURS);
  assert.equal((await half.service.connect(SHOP, NAME)).move, undefined);
});

test("an alias can't carry a text line, so www only gets the padlock's", () => {
  const www = `www.${NAME}`, padlock = { host: `_acme-challenge.${www}`, type: "TXT", value: "p" };
  const got = prepareLines(www, [{ action: "add", ...OWNER, host: www }, { action: "add", ...padlock }], [], { records: [{ host: www, type: "CNAME", value: "old.example" }], unknown: [], ttl: null }, { records: [], unknown: [] });
  assert.deepEqual(got.asked, [{ action: "add", ...padlock }]);
  assert.deepEqual(got.seen.records, []);
  assert.deepEqual(prepareRecords(null, [{ action: "add", ...OURS }, { action: "remove", ...OLD }]), []);
});

test("reminders: a day and a week in, only while something is the owner's to do, and never late", async () => {
  const w = await world({ old: false });
  await w.service.connect(SHOP, NAME);
  await w.service.checkAll();
  assert.equal(w.sent("domain-unfinished").length, 0);
  for (const h of [25, 30, 100]) { w.at(h * HOUR); await w.service.checkAll(); }
  assert.deepEqual(w.sent("domain-unfinished").map((m) => [m.needs, m.left, m.last, m.seller]), [["lines", 1, false, "GoDaddy"]]);
  for (const d of [7.1, 8, 20, 60]) { w.at(d * DAY); await w.service.checkAll(); }
  assert.deepEqual(w.sent("domain-unfinished").map((m) => m.last), [false, true]);

  const waits = { state: "waiting_dns", addedAt: new Date(START).toISOString(), needs: { kind: "lines", left: 1 } };
  assert.equal(reminderDue(waits, START + 2 * DAY).day, 1);
  assert.equal(reminderDue(waits, START + 8 * DAY).day, 7, "the first is skipped, not sent on top");
  assert.equal(reminderDue(waits, START + 15 * DAY), null, "an address left long ago is left alone");
  for (const no of [{ needs: { kind: "us", left: 0 } }, { state: "live" }, { free: true }, { redirectTo: NAME }, { brokeAt: "x" }]) assert.equal(reminderDue({ ...waits, ...no }, START + 2 * DAY), null);
});

test("a name bought while the owner was away: one email, an hour on; none once it is connected", async () => {
  const w = await world({ old: false });
  await w.registry.updateShop(SHOP, { wantedDomain: { name: NAME, at: new Date(START).toISOString() } });
  w.buy();
  await w.service.checkAll();
  assert.equal(w.sent("domain-bought").length, 0);
  w.at(2 * HOUR);
  await w.service.checkAll(); await w.service.checkAll();
  assert.deepEqual(w.sent("domain-bought").map((m) => m.domain), [NAME]);
  await w.service.connect(SHOP, NAME);
  assert.equal((await w.registry.getShop(SHOP)).wantedDomain, null);
});

test("what an address waits for", () => {
  const lines = (...l) => ({ guide: { lines: l.map(([action, status]) => ({ action, status })) } });
  assert.equal(needsOf({ state: "live" }), null);
  assert.equal(needsOf({ state: "conflict" }).kind, "taken");
  assert.equal(needsOf({ state: "waiting_dns", answer: { ...lines(["add", "needed"]), allowUrl: "https://x.example" } }).kind, "allow");
  assert.deepEqual(needsOf({ state: "waiting_dns", answer: lines(["remove", "in_the_way"], ["add", "in"]) }), { kind: "old", left: 1 });
  assert.equal(needsOf({ state: "waiting_dns", answer: { ...lines(["add", "needed"]), trouble: [{ kind: "proxy" }] } }).kind, "cloud");
  assert.equal(needsOf({ state: "securing", answer: { trouble: [{ kind: "locked" }] } }).kind, "locked");
  assert.equal(needsOf({ state: "securing", answer: lines(["add", "in"]) }).kind, "us");
});
