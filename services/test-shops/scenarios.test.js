import { test } from "node:test";
import assert from "node:assert/strict";
import { TEST_SHOP_SCENARIOS, applyTestShopScenario, prepareTestShopsForRelease } from "./scenarios.js";

function makeWorld(initialRow) {
  let row = structuredClone(initialRow);
  const docs = new Map();
  const registry = {
    async getShop(id) { return id === row.shopId ? row : null; },
    async updateShop(id, fields) { if (id === row.shopId) row = { ...row, ...fields }; },
  };
  const shopData = {
    async get(id, path) { return docs.get(`${id}:${path}`) ?? null; },
    async set(id, path, data) { docs.set(`${id}:${path}`, data); },
  };
  const stockroomData = {
    async ready() { return true; },
    async get(id, path) { return docs.get(`stockroom:${id}:${path}`) ?? null; },
    async set(id, path, data) { docs.set(`stockroom:${id}:${path}`, data); },
  };
  const settings = { platformUrl: "https://platform.example" };
  return { registry, shopData, stockroomData, settings, docs, getRow: () => row };
}

test("switching a test shop through all 7 lifecycle scenarios updates wall, onboarding, plan, and status", async () => {
  const w = makeWorld({
    shopId: "test-press",
    pressName: "Test Press",
    ownerEmail: "owner@example.com",
    publishes: "books",
    country: "CA",
    testShop: true,
  });

  for (const spec of TEST_SHOP_SCENARIOS) {
    const res = await applyTestShopScenario({
      shopId: "test-press",
      scenario: spec.id,
      options: spec.id === "day-1" ? { withHandover: true } : {},
      registry: w.registry,
      shopData: w.shopData,
      stockroomData: w.stockroomData,
      settings: w.settings,
      now: () => new Date("2026-12-06T12:00:00Z"),
    });
    assert.equal(res.scenario, spec.id);
    assert.equal(w.docs.get("test-press:settings/website").design.showUnderConstruction, spec.privateWall);
    assert.equal(w.docs.get("test-press:platform/status").access, res.access);
    if (spec.id === "day-1") {
      const start = w.docs.get("test-press:firstWeek/start");
      assert.equal(start.welcome, undefined);
      assert.ok(w.docs.get("test-press:setupHandover/start").fromSignup);
    }
    if (spec.id === "live-paying") {
      assert.ok(w.docs.get("test-press:books/test-book-one"));
      assert.equal(w.docs.get("test-press:platform/plan").state, "active");
    }
    if (spec.id === "paused" || spec.id === "closed") {
      assert.equal(w.docs.get("test-press:platform/status").access, spec.id);
    }
  }
});

test("scenarios refuse non-test shops with 409", async () => {
  const w = makeWorld({ shopId: "moth-press", pressName: "Moth Press", ownerEmail: "owner@example.com", testShop: false });
  await assert.rejects(
    () => applyTestShopScenario({ shopId: "moth-press", scenario: "day-1", registry: w.registry, shopData: w.shopData }),
    (err) => err.status === 409,
  );
});

test("prepareTestShopsForRelease restores paused/private test shops to live-paying before release checks", async () => {
  const w = makeWorld({
    shopId: "test-press",
    pressName: "Test Press",
    ownerEmail: "owner@example.com",
    publishes: "books",
    country: "CA",
    testShop: true,
  });
  await applyTestShopScenario({
    shopId: "test-press",
    scenario: "day-1",
    registry: w.registry,
    shopData: w.shopData,
    stockroomData: w.stockroomData,
    settings: w.settings,
  });
  assert.equal(w.docs.get("test-press:settings/website").design.showUnderConstruction, true);

  const logs = [];
  const { restored } = await prepareTestShopsForRelease({
    testShops: [w.getRow()],
    registry: w.registry,
    shopData: w.shopData,
    stockroomData: w.stockroomData,
    settings: w.settings,
    print: (line) => logs.push(line),
  });
  assert.deepEqual(restored, ["test-press"]);
  assert.equal(logs.length, 1);
  assert.equal(w.docs.get("test-press:settings/website").design.showUnderConstruction, false);
  assert.equal(w.docs.get("test-press:platform/status").access, "open");
});
