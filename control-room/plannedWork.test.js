// Planned work (plannedWork.js): the status page says it ahead, shops hear once in their own time, and it can be called off.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PLANNED_RECORD, createPlannedWork, publicPlanned } from "./plannedWork.js";
import { fakePlatformState } from "../control-room/fakes.js";
import { renderStatus } from "../status/page.js";
import { workWhen } from "../services/email/pressTemplates.js";

const admin = { uid: "a", email: "admin@example.com", email_verified: true, auth_time: Date.parse("2026-12-26T12:00:00Z") / 1000, firebase: { sign_in_provider: "google.com" } };
const live = (shopId, extra = {}) => ({ shopId, pressName: shopId, ownerEmail: `${shopId}@press.example`, status: "live", ...extra });
function world() {
  const w = { ms: Date.parse("2026-12-26T12:00:00Z"), mail: [], shown: 0, state: fakePlatformState() };
  const rows = [live("fern", { timeZone: "America/Halifax" }), live("lune"), live("test-press", { testShop: true }), live("shut", { closure: { at: "x" } }), live("ended", { billing: { access: "closed", status: "canceled" } })];
  w.work = createPlannedWork({ admins: ["admin@example.com"], registry: { listShops: async () => rows }, state: w.state, settings: { platformUrl: "https://platform.example" }, email: { sendPlatform: async (m) => void w.mail.push(m) }, republish: async () => { w.shown += 1; }, now: () => new Date(w.ms) });
  w.public = async () => publicPlanned((await w.state.get(PLANNED_RECORD)).items, { now: () => new Date(w.ms) });
  return w;
}
const plan = { what: "admin", startsAt: "2026-12-29T11:00:00.000Z", minutes: 60, tell: true };

test("open shops hear once, in their own time zone; test and closed shops don't", async () => {
  const w = world();
  assert.equal((await w.work.save(admin, plan)).told, 2);
  assert.equal((await w.work.save(admin, plan)).told, 2);
  assert.deepEqual(w.mail.map((m) => [m.shopId, m.data.zone]), [["fern", "America/Halifax"], ["lune", "America/Toronto"]]);
  assert.equal((await w.work.list(admin)).items.length, 1);
  assert.match(workWhen(w.mail[0].data), /^Tuesday, December 29, 7:00.a\.m\. to 8:00.a\.m\. \(Atlantic Standard Time\)$/);
  assert.match(workWhen(w.mail[0].data, "fr"), /^mardi 29 décembre/);
});

test("the status page says when, says it's under way, and drops it when it's over", async () => {
  const w = world();
  await w.work.save(admin, { ...plan, tell: false });
  const page = async (lang) => renderStatus({ planned: await w.public(), checkedAt: null }, { now: () => new Date(w.ms), lang });
  assert.match(await page("en"), /Planned work.*Tuesday, December 29/);
  assert.match(await page("fr"), /Travaux prévus.*administration/);
  assert.equal(JSON.stringify(await w.public()).includes("admin@example.com"), false);
  w.ms = Date.parse("2026-12-29T11:30:00Z");
  const later = { ...admin, auth_time: w.ms / 1000 };
  const [{ id }] = (await w.work.list(later)).items;
  assert.match(await page("en"), /Under way, until/);
  assert.equal((await w.work.longer(later, { id, minutes: 30 })).endsAt, "2026-12-29T12:30:00.000Z");
  w.ms = Date.parse("2026-12-29T12:31:00Z");
  assert.doesNotMatch(await page("en"), /Planned work/);
  await assert.rejects(w.work.done(later, { id }), { status: 404 });
});

test("calling it off tells the shops that were told, and takes it down", async () => {
  const w = world();
  const { id } = await w.work.save(admin, plan);
  assert.equal((await w.work.off(admin, { id })).told, 2);
  assert.deepEqual(w.mail.slice(2).map((m) => m.kind), ["work-off", "work-off"]);
  assert.deepEqual(await w.public(), []);
  // Planned again for the same time: a new plan, so shops hear again.
  w.ms += 60_000;
  assert.equal((await w.work.save(admin, plan)).told, 2);
  assert.equal(w.mail.length, 6);
});

test("the time, the length and the words are checked", async () => {
  const w = world();
  for (const wrong of [{ what: "x" }, { what: "other", other: "" }, { startsAt: "2026-12-25T00:00:00Z" }, { startsAt: "2027-06-01T00:00:00Z" }, { minutes: 2 }]) await assert.rejects(w.work.save(admin, { ...plan, ...wrong }), { status: 400 });
  await assert.rejects(w.work.list({ ...admin, email: "someone@example.com" }), { status: 403 });
});
