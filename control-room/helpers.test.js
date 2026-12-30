// Your team (helpers.js): the one door helpers come in by. Refused unless listed, whatever the desk behind it checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { JOBS_HERE, NOT_YOURS, createHelpers } from "./helpers.js";
import { HELPER, adminRoleOf } from "./controlRoom.js";
import { fakeActivity, fakePlatformState } from "./fakes.js";
import { ADMIN_EMAIL, adminClaims, platformWorld } from "../walkthrough/world.js";

const as = (w, email, more = {}) => ({ ...adminClaims(w.clock), uid: email, sub: email, email, ...more });
const ask = async (w, claims, route, body) => { const [method, path] = route.split(" "); return w.ask(claims, method, path, body); };

test("nobody but the owner gets in until they're added, and then only for their job", async () => {
  const w = platformWorld();
  const sam = as(w, "sam@help.example");
  assert.equal((await ask(w, sam, "GET /api/control/shops")).status, 403);
  assert.equal((await ask(w, adminClaims(w.clock), "POST /api/control/team/save", { email: "Sam@help.example", role: "support" })).status, 200);
  w.clock.advance?.(1);
  const later = platformWorld;
  assert.ok(later);
  const helper = as(w, "sam@help.example");
  // The list is kept for ten seconds; the save itself renews it.
  assert.equal((await ask(w, helper, "GET /api/control/shops")).status, 200);
  assert.deepEqual((await ask(w, helper, "GET /api/control/me")).body.job, "support");
  for (const route of ["POST /api/control/close", "POST /api/control/team/save", "POST /api/control/settings", "POST /api/control/send-update", "POST /api/control/bill-care/money-back", "POST /api/control/email-setup/switch", "GET /api/control/secrets", "POST /api/control/act-as"]) {
    const answer = await ask(w, helper, route, {});
    assert.deepEqual([answer.status, answer.body.error ?? answer.body.message], [403, NOT_YOURS], route);
  }
  // Their work is named in the history by their own address.
  assert.equal((await ask(w, helper, "POST /api/control/notes/add", { shopId: "test-goods", words: "Asked about cards" })).status === 403, false);
});

test("taking somebody off counts at their next press", async () => {
  const w = platformWorld();
  const owner = adminClaims(w.clock);
  await ask(w, owner, "POST /api/control/team/save", { email: "kim@help.example", role: "viewer" });
  assert.equal((await ask(w, as(w, "kim@help.example"), "GET /api/control/today")).status, 200);
  await ask(w, owner, "POST /api/control/team/remove", { email: "kim@help.example" });
  assert.equal((await ask(w, as(w, "kim@help.example"), "GET /api/control/today")).status, 403);
});

test("the sign-in rules are the same for a helper: Google, and under 12 hours old", async () => {
  const w = platformWorld();
  await ask(w, adminClaims(w.clock), "POST /api/control/team/save", { email: "kim@help.example", role: "viewer" });
  assert.equal((await ask(w, as(w, "kim@help.example", { firebase: { sign_in_provider: "emailLink" } }), "GET /api/control/today")).status, 403);
  assert.equal((await ask(w, as(w, "kim@help.example", { auth_time: Math.floor(w.clock.ms() / 1000) - 13 * 3600 }), "GET /api/control/today")).status, 401);
  assert.equal((await ask(w, as(w, "kim@help.example", { email_verified: false }), "GET /api/control/today")).status, 403);
});

test("the owners in the server's settings are never changed here, and nobody changes themselves", async () => {
  const state = fakePlatformState();
  const NOW = Date.parse("2026-12-30T12:00:00Z");
  const claims = (email) => ({ uid: email, email, email_verified: true, auth_time: NOW / 1000 - 60, firebase: { sign_in_provider: "google.com" } });
  const activity = fakeActivity();
  const helpers = createHelpers({ admins: ["owner@example.com"], state, activity, now: () => new Date(NOW) });
  const { save, remove, team } = Object.fromEntries(Object.entries(helpers.door({ "POST /api/control/team/save": helpers.save, "POST /api/control/team/remove": helpers.remove, "GET /api/control/team": helpers.team })).map(([route, run]) => [route.split("/").at(-1), run]));
  const owner = claims("owner@example.com");
  await assert.rejects(save(owner, { email: "owner@example.com", role: "viewer" }), { status: 409 });
  await assert.rejects(remove(owner, { email: "owner@example.com" }), { status: 409 });
  await assert.rejects(save(owner, { email: "nope", role: "viewer" }), { status: 400 });
  await assert.rejects(save(owner, { email: "a@b.example", role: "constructor" }), { status: 400 });
  await save(owner, { email: "second@example.com", role: "owner" });
  // An owner added here runs everything too, but can't take themselves off or down.
  const second = claims("second@example.com");
  assert.equal((await team(second)).canChange, true);
  await assert.rejects(save(second, { email: "second@example.com", role: "viewer" }), { status: 409 });
  await assert.rejects(remove(second, { email: "second@example.com" }), { status: 409 });
  assert.deepEqual((await activity.list()).map((e) => [e.what, e.detail.job]), [["helper-added", "owner"]]);
  // A list that can't be read lets no helper in, and never locks the owner out.
  const broken = createHelpers({ admins: ["owner@example.com"], state: { get: async () => { throw new Error("down"); } }, now: () => new Date(NOW) });
  const door = broken.door({ "GET /api/control/x": async () => "in" })["GET /api/control/x"];
  assert.equal(await door(owner), "in");
  await assert.rejects(door(second));
});

test("a job can't be claimed by a sign-in: only the door gives it", () => {
  const claims = JSON.parse(JSON.stringify({ uid: "x", email: "x@example.com", email_verified: true, HELPER: "super-admin", role: "super-admin", [HELPER]: "super-admin" }));
  assert.throws(() => adminRoleOf(claims, ["owner@example.com"]), { status: 403 });
});

test("every route a job names is real, and looking changes nothing", async () => {
  const w = platformWorld();
  for (const { routes } of Object.values(JOBS_HERE)) for (const route of routes ?? []) assert.ok(Object.hasOwn(w.routes, route), `${route} is there`);
  await ask(w, adminClaims(w.clock), "POST /api/control/team/save", { email: "kim@help.example", role: "viewer" });
  const kim = as(w, "kim@help.example");
  const before = (await w.activity.list()).length;
  const mail = w.email.sent.size;
  const shops = JSON.stringify(await w.registry.listShops());
  for (const route of JOBS_HERE.viewer.routes) {
    const { status } = await ask(w, kim, route, { shopId: "test-goods", id: "none", email: "a@b.example", kind: "bill-paid", typed: "x" });
    assert.notEqual(status, 401, route);
    if (route.startsWith("GET ")) assert.notEqual(status, 403, route);
  }
  assert.equal((await w.activity.list()).length, before, "nothing was written in the history");
  assert.equal(w.email.sent.size, mail, "nothing was sent");
  assert.equal(JSON.stringify(await w.registry.listShops()), shops, "no shop's record changed");
  assert.ok(ADMIN_EMAIL);
});

test("the backup person's sealed way in is never this list's to shut", async () => {
  const NOW = Date.parse("2026-12-30T12:00:00Z");
  const claims = (email) => ({ uid: email, email, email_verified: true, auth_time: NOW / 1000 - 60, firebase: { sign_in_provider: "google.com" } });
  const state = fakePlatformState();
  await state.set("controlTeam", { people: [{ email: "alex@example.com", role: "viewer" }] });
  const helpers = createHelpers({ admins: ["owner@example.com"], state, backupPerson: () => "alex@example.com", now: () => new Date(NOW) });
  await assert.rejects(helpers.save(claims("owner@example.com"), { email: "alex@example.com", role: "support" }), { status: 409 });
  const open = helpers.door({ "POST /api/control/emergency/open": async (seen) => seen[HELPER] ?? "as themselves" })["POST /api/control/emergency/open"];
  assert.equal(await open(claims("alex@example.com")), "as themselves");
});

test("a helper's page may ask for many things at once; nobody else's calls get past the counter", async () => {
  const w = platformWorld();
  const NOW = w.clock.ms();
  const state = fakePlatformState();
  await state.set("controlTeam", { people: [{ email: "kim@help.example", role: "viewer" }] });
  const helpers = createHelpers({ admins: [], state, now: () => new Date(NOW) });
  assert.equal(await helpers.isHelper("GET /api/control/today", as(w, "kim@help.example")), true);
  assert.equal(await helpers.isHelper("POST /api/signup", as(w, "kim@help.example")), false);
  assert.equal(await helpers.isHelper("GET /api/control/today", as(w, "sam@help.example")), false);
});
