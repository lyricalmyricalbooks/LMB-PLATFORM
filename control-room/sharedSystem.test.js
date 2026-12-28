// The shared system in the control room: admins only; shared release runs newest first, per project with its pages;
// each shared shop's month of use, busiest first, with its share of the bill once the month is reconciled.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RUNS_SHOWN, createSharedSystemDesk, sharedSystemRoutes } from "./sharedSystem.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeRegistry } from "../setup/fakes.js";
import { createHash } from "node:crypto";
import { createApi } from "../signup/api.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { createHelper } from "../services/helper/index.js";
import { fromChat } from "../services/helper/models.js";
import { platformSettings } from "../services/settings.js";

const NOW = Date.parse("2026-11-10T12:00:00Z");
const ADMIN = { uid: "uid-admin", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(NOW / 1000) };
const PRESS = { uid: "uid-owner", email: "owner@example.com", email_verified: true };

function fakeMeters(records = {}) {
  return { get: async (shopId, month) => structuredClone(records[`${shopId}_${month}`] ?? null) };
}

async function world({ meters = fakeMeters(), texts = null, helper = null } = {}) {
  const registry = fakeRegistry();
  await registry.createShop("moth", { shopId: "moth", pressName: "Moth Press", status: "live", shared: true, projectId: "demo-shared" });
  await registry.createShop("wasp", { shopId: "wasp", pressName: "Wasp Books", status: "live", shared: true, projectId: "demo-shared" });
  await registry.createShop("own", { shopId: "own", status: "live" });
  await registry.createShop("lmb-test-shop", { shopId: "lmb-test-shop", status: "abandoned", shared: true });
  await registry.recordRelease({ kind: "release", version: "1.0.0", runId: "r0", startedAt: "2026-11-08T10:00:00Z", ok: true, shops: [] });
  await registry.recordRelease({ kind: "shared-first-release", version: "1.1.0", runId: "r1", startedAt: "2026-11-09T10:00:00Z", ok: true, projects: [{ projectId: "demo-shared", status: "shipped" }] });
  await registry.recordRelease({ kind: "shared-release", version: "1.2.0", runId: "r2", startedAt: "2026-11-10T10:00:00Z", finishedAt: "2026-11-10T10:05:00Z", ok: false, error: "demo-shared: the check failed",
    projects: [{ projectId: "lmb-test-shop", status: "shipped", pages: { done: ["test-press"], failed: [] } }, { projectId: "demo-shared", status: "rolled-back", error: "the check failed", pages: { done: ["moth"], failed: [{ shopId: "wasp", error: "timed out" }] } }, { projectId: "demo-later", status: "not-run" }] });
  const desk = createSharedSystemDesk({ admins: controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" }), registry, meters, texts, helper, now: () => new Date(NOW) });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: sharedSystemRoutes(desk), log: () => {} });
  const ask = (claims, method, path, body) => api({ method, path, body, headers: { Authorization: `Bearer ${JSON.stringify(claims)}` } });
  return { desk, ask, registry };
}

test("only platform admins see the shared releases and the use", async () => {
  const w = await world();
  assert.equal((await w.ask(PRESS, "GET", "/api/control/shared-releases")).status, 403);
  assert.equal((await w.ask(PRESS, "POST", "/api/control/usage", {})).status, 403);
  assert.equal((await w.ask(ADMIN, "GET", "/api/control/shared-releases")).status, 200);
  assert.equal((await w.ask(ADMIN, "POST", "/api/control/usage", { month: "November" })).status, 400);
});

test("shared release runs: newest first, each project's result and its shops' pages", async () => {
  const { runs } = await (await world()).desk.releases(ADMIN);
  assert.deepEqual(runs.map((r) => r.version), ["1.2.0", "1.1.0"], "the per-project runner's runs aren't listed");
  const [latest] = runs;
  assert.equal(latest.ok, false);
  assert.equal(latest.error, "demo-shared: the check failed");
  assert.deepEqual(latest.projects.map((p) => [p.projectId, p.status, p.pagesDone, p.pagesFailed.length]), [["lmb-test-shop", "shipped", 1, 0], ["demo-shared", "rolled-back", 1, 1], ["demo-later", "not-run", 0, 0]]);
  assert.deepEqual(latest.projects[1].pagesFailed, [{ shopId: "wasp", error: "timed out" }]);
  assert.equal(runs[1].kind, "shared-first-release");
});

test("only the newest runs are listed", async () => {
  const w = await world();
  for (let i = 0; i < RUNS_SHOWN + 5; i += 1) await w.registry.recordRelease({ kind: "shared-release", version: `2.0.${i}`, runId: `x${i}`, startedAt: `2026-11-20T10:${String(i).padStart(2, "0")}:00Z`, ok: true, projects: [] });
  const { runs } = await w.desk.releases(ADMIN);
  assert.equal(runs.length, RUNS_SHOWN);
  assert.equal(runs[0].version, `2.0.${RUNS_SHOWN + 4}`);
});

test("each shared shop's month of use, busiest first, and its share once the bill is in", async () => {
  const meters = fakeMeters({
    "moth_2026-11": { invocations: 40, computeGbSeconds: 2, egressGb: 0.1, fileGb: 0.04, storageGb: 0.5, emails: 3, reconciled: false, updatedAt: "2026-11-10T06:00:00Z" },
    "moth_2026-10": { invocations: 300, computeGbSeconds: 9, egressGb: 1, storageGb: 0.4, emails: 20, reconciled: true, costCents: 120 },
    "wasp_2026-10": { invocations: 600, computeGbSeconds: 18, egressGb: 2, storageGb: 0.2, emails: 5, reconciled: true, costCents: 240 },
  });
  const w = await world({ meters });
  const now = await w.desk.usage(ADMIN);
  assert.equal(now.month, "2026-11");
  assert.deepEqual(now.shops.map((s) => [s.shopId, s.measured]), [["moth", true], ["wasp", false]], "the abandoned old test shop and the shop on its own project aren't listed");
  assert.equal(now.shops[0].costCents, null, "not split until the bill is in");
  assert.equal(now.reconciled, false);
  // What the owner's own tracker shows them: the month so far, and where it is heading.
  assert.ok(now.shops[0].soFarCents >= 0 && now.shops[0].monthEndCents >= now.shops[0].soFarCents);
  assert.deepEqual([now.shops[1].soFarCents, now.shops[1].monthEndCents], [null, null], "nothing measured, nothing estimated");
  assert.equal(now.totals.soFarCents, now.shops[0].soFarCents);
  assert.deepEqual([now.shops[0].fileGb, now.totals.fileGb], [0.04, 0.04], "download traffic (Digital D3) shows apart, inside the web traffic");
  const last = await w.desk.usage(ADMIN, { month: "2026-10" });
  assert.deepEqual(last.shops.map((s) => s.shopId), ["wasp", "moth"]);
  assert.equal(last.reconciled, true);
  assert.equal(last.totals.costCents, 360);
  assert.equal(last.totals.invocations, 900);
  assert.equal(last.shops[0].monthEndCents, null, "a finished month has no estimate");
});

test("each shop's text reminders this month sit beside its use, at cost", async () => {
  const texts = { monthTexts: async (month) => (month === "2026-11" ? { moth: { texts: 30, parts: 40 } } : {}), cents: (_currency, parts) => parts * 2 };
  const w = await world({ meters: fakeMeters({ "moth_2026-11": { invocations: 1 } }), texts });
  const now = await w.desk.usage(ADMIN);
  assert.deepEqual(now.shops.map((s) => [s.shopId, s.texts, s.textCents]), [["moth", 30, 80], ["wasp", 0, 0]]);
  assert.deepEqual([now.totals.texts, now.totals.textCents], [30, 80]);
  const broken = await (await world({ texts: { monthTexts: async () => { throw new Error("down"); }, cents: () => 0 } })).desk.usage(ADMIN);
  assert.ok(broken.shops.every((s) => s.texts === 0));
});

test("before the shared system is on, the use says so", async () => {
  const w = await world({ meters: null });
  assert.deepEqual(await w.desk.usage(ADMIN), { month: "2026-11", connected: false, shops: [] });
});

test("the shop helper's health is for admins, and a wrong answer is ticked off once", async () => {
  const open = [{ id: "m1", asked: "Mark it down", said: "", want: "", at: "2026-11-09T10:00:00Z" }];
  const helper = { health: async () => ({ month: "2026-11", calls: 9, failed: 1, seconds: 2, misses: 1, models: [] }), misses: async () => open, missDone: async (id) => id === "m1" };
  const w = await world({ helper });
  assert.equal((await w.ask(PRESS, "GET", "/api/control/helper-health")).status, 403);
  assert.equal((await w.ask(PRESS, "POST", "/api/control/helper-miss-done", { id: "m1" })).status, 403);
  assert.deepEqual((await w.desk.helperHealth(ADMIN)).open, open);
  assert.equal((await w.ask(ADMIN, "POST", "/api/control/helper-miss-done", { id: "m1" })).status, 200);
  assert.equal((await w.ask(ADMIN, "POST", "/api/control/helper-miss-done", { id: "a/b" })).status, 404);
  assert.deepEqual(await (await world()).desk.helperHealth(ADMIN), { connected: false });
});

test("helper-health surfaces per-model telemetry, savedMicros, live circuit state, and legacy compatibility", async () => {
  // Legacy v1 stub (like walkthrough/world.js) passes through cleanly without adding unexpected keys.
  const legacyHelper = { health: async () => ({ month: "2026-11", calls: 3, failed: 0, seconds: 0, misses: 0, models: [] }), misses: async () => [] };
  const legacyView = await (await world({ helper: legacyHelper })).desk.helperHealth(ADMIN);
  assert.equal(legacyView.connected, true);
  assert.equal(legacyView.calls, 3);
  assert.equal("byModel" in legacyView, false);

  // Partial v2 payload fills in missing telemetry defaults cleanly.
  const partialV2 = { health: async () => ({ month: "2026-11", calls: 1, failed: 0, seconds: 0, misses: 0, byModel: {}, models: [] }), misses: async () => [] };
  const partialView = await (await world({ helper: partialV2 })).desk.helperHealth(ADMIN);
  assert.deepEqual([partialView.savedMicros, partialView.byModel, partialView.circuit], [0, {}, null]);

  // Real createHelper wired through /api/control/helper-health with fake clock.
  const DEEPSEEK = "deepseek-ai/deepseek-v4.1-flash-maas";
  const GEMINI = "gemini-3.1-flash-lite";
  let clock = NOW;
  let failPrimary = false;
  const key = "k".repeat(40);
  const shopRow = { shopId: "moth", testShop: true, serviceKeyHash: createHash("sha256").update(key).digest("hex"), billing: { currency: "USD" } };
  const months = new Map();
  const shops = new Map();
  const blank = (shopId, month) => ({ shopId, month, micros: 0, holds: [], calls: 0 });
  const get = (id, m) => months.get(`${id || "all"}_${m}`) ?? blank(id, m);
  const store = {
    getShop: async (id) => shops.get(id) ?? null,
    setShop: async (id, v) => void shops.set(id, v),
    getMonth: async (id, m) => get(id, m),
    update: async (id, m, change) => {
      const next = change(get(id, m), get("", m));
      if (next.shop) months.set(`${id}_${m}`, next.shop);
      if (next.all) months.set(`all_${m}`, next.all);
      return next.result;
    },
    addMiss: async () => {},
    doneMiss: async () => false,
    openMisses: async () => [],
    listMonth: async (m) => [...months.values()].filter((r) => r.month === m && r.shopId),
  };
  const helper = createHelper({
    registry: { getShop: async (id) => (id === "moth" ? shopRow : null) },
    store,
    now: () => new Date(clock),
    ask: async (model) => {
      if (model === DEEPSEEK) {
        if (failPrimary) throw new Error("down");
        clock += 300;
        return fromChat({
          choices: [{ message: { content: "ok" }, finish_reason: "stop" }],
          usage: { prompt_tokens: 6000, completion_tokens: 200, total_tokens: 6200, prompt_tokens_details: { cached_tokens: 4000 } },
        });
      }
      clock += 450;
      return { candidates: [{ content: { parts: [{ text: "ok" }] } }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 500 } };
    },
  });
  const req = { contents: [{ role: "user", parts: [{ text: "hi" }] }], generationConfig: { maxOutputTokens: 1000 } };
  const askShop = () => helper.shopCall({ headers: { "x-shop-id": "moth", authorization: `Bearer ${key}` }, body: { op: "helper.ask", args: { request: req } } });
  await askShop();
  failPrimary = true;
  await askShop();
  await askShop();
  await askShop();

  const w = await world({ helper });
  const res = await w.ask(ADMIN, "GET", "/api/control/helper-health");
  assert.equal(res.status, 200);
  assert.equal(res.body.connected, true);
  assert.equal(res.body.calls, 4);
  assert.equal(res.body.failed, 0);
  assert.equal(res.body.savedMicros, 1080);
  assert.deepEqual(res.body.byModel[DEEPSEEK], { calls: 1, failed: 3, micros: 960, savedMicros: 1080, totalMs: 300 });
  assert.deepEqual(res.body.byModel[GEMINI], { calls: 3, failed: 0, micros: 3000, savedMicros: 0, totalMs: 1350 });
  assert.equal(res.body.circuit.model, DEEPSEEK);
  assert.equal(res.body.circuit.resting, true);
  assert.ok(typeof res.body.circuit.restUntil === "string" && res.body.circuit.restUntil.endsWith("Z"));
  assert.equal(res.body.circuit.failsInARow, 0);
  assert.deepEqual(res.body.open, []);
});

test("both worlds serve the routes and the page shows them", () => {
  for (const door of ["../server/world.js", "../walkthrough/world.js"]) assert.match(readFileSync(new URL(door, import.meta.url), "utf8"), /sharedSystemRoutes\(createSharedSystemDesk/, door);
  const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
  assert.match(app, /"\/control\/shared-releases"/);
  assert.match(app, /"\/control\/usage"/);
});
