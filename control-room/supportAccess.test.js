// Opening a real shop's admin in the shared system (supportAccess.js sharedSupportAccess): only on that shop's own
// sign-in list, only once Google lets the control room, and in plain words until then.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NOT_ALLOWED, SUPPORT_UID, sharedSupportAccess } from "./supportAccess.js";
import { projectSigner } from "../clients/identity.js";

function world({ may = true, row = {}, record = {}, signs = null } = {}) {
  const shop = { shopId: "moth", shared: true, status: "live", projectId: "lmb-test-shop", tenant: "t1", ...row };
  const clock = { now: Date.parse("2026-12-28T12:00:00Z") };
  const made = [];
  const asked = [];
  const state = { may };
  const access = sharedSupportAccess({
    registry: { getShop: async (id) => (id === "moth" ? shop : null), getProfile: async () => ({ siteUrl: "https://moth.example", apps: { shop: true }, firebase: { projectId: "lmb-test-shop" } }) },
    recordsFor: async () => ({ get: async () => (record ? { tenant: "t1", ...record } : null) }),
    identity: {
      maySignAs: async (signer) => { asked.push(signer); if (state.may instanceof Error) throw state.may; return state.may; },
      customToken: async (...args) => { if (signs) throw signs; made.push(args); return "made.up.pass"; },
      removeSecondSteps: async (...args) => ({ found: true, removed: 1, args }),
    },
    now: () => new Date(clock.now),
  });
  return { access, made, asked, state, clock };
}
const VISIT = { by: "team@platform.example", reason: "Stuck order", minutes: 30, mode: "view" };

test("a visit is signed for the shop's own list, by the project's own account, for at most an hour", async () => {
  const { access, made, clock } = world();
  const { url, until } = await access.supportSignIn("moth", { ...VISIT, minutes: 600 });
  assert.equal(url, "https://moth.example/admin/#support=made.up.pass");
  assert.equal(until, clock.now / 1000 + 3600);
  const [signer, uid, claims, options] = made[0];
  assert.deepEqual([signer, uid, options.tenantId], [projectSigner("lmb-test-shop"), SUPPORT_UID, "t1"]);
  assert.deepEqual([claims.support.mode, claims.support.by], ["view", "team@platform.example"]);
});

test("a shop whose list isn't known to be its own opens for nobody", async () => {
  for (const over of [{ record: { tenant: "t2" } }, { record: null }, { row: { tenant: null } }, { row: { shared: false } }, { row: { status: "making" } }]) {
    const { access, made } = world(over);
    await assert.rejects(access.supportSignIn("moth", VISIT), { status: 503 });
    await assert.rejects(access.mayVisit("moth"), { status: 503 });
    await assert.rejects(access.removeTwoStep("moth", "ada@moth.example"), { status: 503 });
    assert.equal(made.length, 0);
  }
  await assert.rejects(world().access.supportSignIn("nope", VISIT), { status: 503 });
});

test("until Google lets it, it says so and signs nothing; a yes is noticed, and a no-answer isn't kept", async () => {
  const w = world({ may: false });
  await assert.rejects(w.access.supportSignIn("moth", VISIT), { status: 503, message: NOT_ALLOWED });
  assert.equal(w.made.length, 0);
  assert.equal(await w.access.canOpen("lmb-test-shop"), false);
  await assert.rejects(w.access.mayVisit("moth"), { status: 503, message: NOT_ALLOWED });
  assert.equal(w.asked.length, 1, "asked once, then remembered for half a minute");
  w.state.may = true;
  w.clock.now += 31_000;
  assert.equal(await w.access.canOpen("lmb-test-shop"), true);
  w.state.may = new Error("Google is down");
  w.clock.now += 11 * 60_000;
  assert.equal(await w.access.canOpen("lmb-test-shop"), null);
  assert.ok((await w.access.supportSignIn("moth", VISIT)).url, "not known to be refused, so it is tried");
});

test("a permission taken away since shows as not allowed, straight away", async () => {
  const w = world({ signs: Object.assign(new Error("PERMISSION_DENIED"), { status: 403 }) });
  await assert.rejects(w.access.supportSignIn("moth", VISIT), { status: 503, message: NOT_ALLOWED });
  w.state.may = false;
  assert.equal(await w.access.canOpen("lmb-test-shop"), false);
});

test("two-step comes off on the shop's own list only", async () => {
  const { args } = await world().access.removeTwoStep("moth", "ada@moth.example");
  assert.deepEqual(args, ["lmb-test-shop", "ada@moth.example", { tenantId: "t1" }]);
});
