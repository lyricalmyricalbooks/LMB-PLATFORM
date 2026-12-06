import test from "node:test";
import assert from "node:assert/strict";
import { recordAppCharge, splitAppCharge } from "./billing.js";

test("splitAppCharge calculates platform and maker shares in whole cents", () => {
  assert.deepEqual(splitAppCharge(1000, 15), {
    grossCents: 1000,
    platformCents: 150,
    makerCents: 850,
    sharePercent: 15,
  });
  assert.deepEqual(splitAppCharge(999, 10), {
    grossCents: 999,
    platformCents: 100,
    makerCents: 899,
    sharePercent: 10,
  });
});

test("recordAppCharge validates and records charge with share split", async () => {
  const saved = [];
  const store = { addCharge: async (rec) => saved.push(rec) };
  const rec = await recordAppCharge({
    store,
    shopId: "s1",
    appId: "app_123",
    amountCents: 2000,
    description: "Monthly app plan",
    sharePercent: 15,
    now: () => "2026-12-05T12:00:00Z",
  });
  assert.equal(saved.length, 1);
  assert.equal(rec.platformCents, 300);
  assert.equal(rec.makerCents, 1700);
  await assert.rejects(() => recordAppCharge({ store, shopId: "s1", appId: "app_123", amountCents: 0 }));
});
