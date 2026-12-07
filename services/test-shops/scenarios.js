// Lifecycle scenarios for the platform's own test shops (Pillars T1, T5, T6).
// Lets Control Room and release-check pre-flight switch any test shop between Day-1 onboarding,
// mid-setup, trial ending, live paying, payment declined, paused, and closed — and restore
// Release-Check Ready automatically before deploys without ever touching real customer shops.
import {
  SAMPLE_PLAN_DOC,
  SAMPLE_STATUS_DOC,
  sampleBillingPreset,
  testShopPlanDocument,
  testShopStatusDocument,
} from "../billing/sampleBilling.js";
import { testShopDocs } from "../../setup/test-catalogue.js";
import { writeTestSamples } from "../../setup/test-sample-data.js";
import { testStudioDocs, testStudioStart } from "../../setup/test-studio-data.js";
import { testShopKind, testShopServices } from "../../setup/testShopPlace.js";

export class ScenarioError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "ScenarioError";
    this.status = status;
  }
}

export const TEST_SHOP_SCENARIOS = Object.freeze([
  {
    id: "day-1",
    label: "Day-1 new shop",
    summary: "Private wall on, Day-1 onboarding wizard at step 1, 14-day free trial, no card.",
    billingPreset: "fresh-trial",
    privateWall: true,
    onboardingMode: "day-1",
    releaseCheckReady: false,
  },
  {
    id: "mid-setup",
    label: "Mid-setup shop",
    summary: "Private wall on, half-finished setup guide ready to practise orders and open.",
    billingPreset: "fresh-trial",
    privateWall: true,
    onboardingMode: "mid-setup",
    releaseCheckReady: false,
  },
  {
    id: "trial-ending",
    label: "Trial ending soon",
    summary: "Open shop on day 12 of 14 free trial, amber trial banner, no card yet.",
    billingPreset: "trial-ending",
    privateWall: false,
    onboardingMode: "keep",
    releaseCheckReady: true,
  },
  {
    id: "live-paying",
    label: "Live paying shop",
    summary: "Open shop, active paid plan, Visa 4242, 3 past invoices, full sample data (release-check ready).",
    billingPreset: "active-paid",
    privateWall: false,
    onboardingMode: "restore-open",
    releaseCheckReady: true,
  },
  {
    id: "payment-declined",
    label: "Payment declined",
    summary: "Open shop, red declined-payment banner with Pay now, expiring card, and usage heads-up.",
    billingPreset: "payment-declined",
    privateWall: false,
    onboardingMode: "keep",
    releaseCheckReady: true,
  },
  {
    id: "paused",
    label: "Paused shop",
    summary: "Admin locked to Plan & billing; storefront shows the short-break page.",
    billingPreset: "paused",
    privateWall: false,
    onboardingMode: "keep",
    releaseCheckReady: false,
  },
  {
    id: "closed",
    label: "Closed shop",
    summary: "Admin locked to Plan & billing with 90-day download; storefront shows the closed page.",
    billingPreset: "closed",
    privateWall: false,
    onboardingMode: "keep",
    releaseCheckReady: false,
  },
]);

export function findScenario(scenarioId) {
  return TEST_SHOP_SCENARIOS.find((s) => s.id === scenarioId) ?? null;
}

function buildFirstWeekForScenario(row, existingStart, mode, now) {
  const base = existingStart && typeof existingStart === "object" ? existingStart : {};
  const sells = typeof row.publishes === "string" && row.publishes ? row.publishes : base.publishes ?? null;
  const country = typeof row.country === "string" && row.country ? row.country : base.country ?? "CA";
  const core = {
    sellingToday: base.sellingToday ?? "starting",
    publishes: sells,
    country,
    plan: "both",
    ...(row.sellsProducts === true || base.sellsProducts === true ? { sellsProducts: true } : {}),
    ...(base.alsoSells ? { alsoSells: base.alsoSells } : {}),
    ...(base.productGroups ? { productGroups: base.productGroups } : {}),
  };
  let next;
  if (mode === "day-1") {
    next = { ...core };
  } else if (mode === "mid-setup") {
    const at = now.toISOString();
    next = {
      ...core,
      offer: { at },
      welcome: { theme: "press-zine", at, firstRun: true },
      bring: { at, count: 1 },
      details: { at },
    };
  } else {
    next = { ...base, ...core };
  }
  return testShopServices(row) ? testStudioStart(next) : next;
}

/**
 * Switches one test shop to a named lifecycle scenario.
 * Always refuses non-test shops (409). Syncs settings/website, firstWeek/start,
 * row.sampleBilling, platform/plan, platform/status, and (when release-check ready) starter catalogue.
 */
export async function applyTestShopScenario({
  shopId,
  scenario: scenarioId,
  options = {},
  by = "admin",
  registry,
  shopData,
  stockroomData = null,
  settings = null,
  now = () => new Date(),
}) {
  const spec = findScenario(scenarioId);
  if (!spec) throw new ScenarioError(400, `Unknown test-shop scenario: ${scenarioId}`);
  const row = await registry.getShop(shopId);
  if (!row) throw new ScenarioError(404, "That shop wasn't found.");
  if (row.testShop !== true) throw new ScenarioError(409, "Only the platform's own test shops can switch scenarios.");
  if (!shopData) throw new ScenarioError(503, "Shop data isn't reachable right now.");

  const at = now();
  const platformUrl = settings?.platformUrl || "https://lmb-platform-prod.web.app";

  // 1. Update private wall in settings/website without clobbering other design settings.
  const currentWebsite = (await shopData.get(shopId, "settings/website")) ?? {};
  const nextWebsite = {
    ...currentWebsite,
    design: {
      ...(currentWebsite.design ?? {}),
      showUnderConstruction: spec.privateWall,
    },
  };
  await shopData.set(shopId, "settings/website", nextWebsite);

  // 2. Update firstWeek/start for onboarding replay or keep existing progress.
  if (spec.onboardingMode !== "keep") {
    const existingStart = await shopData.get(shopId, "firstWeek/start");
    const nextStart = buildFirstWeekForScenario(row, existingStart, spec.onboardingMode, at);
    await shopData.set(shopId, "firstWeek/start", nextStart);
  }

  // 3. Optional sign-up handover preview for Day-1 mode.
  if (spec.id === "day-1" && options.withHandover === true) {
    await shopData.set(shopId, "setupHandover/start", {
      at: at.toISOString(),
      theme: "press-zine",
      pressName: row.pressName ?? shopId,
      fromSignup: true,
    });
  }

  // 4. Restore starter catalogue + sample records when entering live-paying so release checks pass.
  const kind = testShopKind(row);
  const stockroom = stockroomData && (await stockroomData.ready(shopId)) ? stockroomData : null;
  if (spec.id === "live-paying") {
    const docs = [...testShopDocs(kind), ...(testShopServices(row) ? testStudioDocs() : [])];
    for (const { path, data } of docs) await shopData.set(shopId, path, data);
    await writeTestSamples({ shop: shopData, stockroom }, shopId, kind, {
      replace: true,
      now: at,
      pressName: row.pressName,
      currency: row.currency,
    });
  }

  // 5. Update sampleBilling + registry scenario metadata and sync platform/plan + platform/status.
  const presetBilling = sampleBillingPreset(spec.billingPreset, row, { settings, now: at, email: row.ownerEmail ?? "" });
  const nextBilling = {
    ...presetBilling,
    requireTwoStep: typeof options.requireTwoStep === "boolean" ? options.requireTwoStep : (row.sampleBilling?.requireTwoStep === true),
  };
  const registryPatch = {
    sampleBilling: nextBilling,
    testScenario: { id: spec.id, appliedAt: at.toISOString(), by },
    ...(typeof options.samplePaymentsState === "string" ? { samplePaymentsState: options.samplePaymentsState } : {}),
  };
  await registry.updateShop(shopId, registryPatch);

  const updatedRow = { ...row, ...registryPatch };
  const planDoc = testShopPlanDocument(updatedRow, { platformUrl, now: at, settings });
  const statusDoc = testShopStatusDocument(planDoc);
  await shopData.set(shopId, SAMPLE_PLAN_DOC, planDoc);
  await shopData.set(shopId, SAMPLE_STATUS_DOC, statusDoc);
  if (stockroom) await stockroom.set(shopId, SAMPLE_PLAN_DOC, planDoc);

  return {
    shopId,
    scenario: spec.id,
    label: spec.label,
    privateWall: spec.privateWall,
    access: statusDoc.access,
    planState: planDoc.state,
  };
}

/**
 * Release-check pre-flight (Pillar T6): before automated release checks buy item #1 on the test shops,
 * automatically restore any test shop left in a private, paused, closed, or non-ready scenario back to
 * live-paying (open, wall off, starter catalogue at stock 5).
 */
export async function prepareTestShopsForRelease({
  testShops = [],
  registry,
  shopData,
  stockroomData = null,
  settings = null,
  now = () => new Date(),
  print = () => {},
}) {
  const restored = [];
  for (const shop of testShops) {
    if (shop?.testShop !== true) continue;
    const statusDoc = await shopData.get(shop.shopId, SAMPLE_STATUS_DOC).catch(() => null);
    const website = await shopData.get(shop.shopId, "settings/website").catch(() => null);
    const scenarioId = shop.testScenario?.id;
    const needsRestore = statusDoc?.access !== "open"
      || website?.design?.showUnderConstruction === true
      || (scenarioId && scenarioId !== "live-paying" && !findScenario(scenarioId)?.releaseCheckReady);
    if (!needsRestore) continue;
    await applyTestShopScenario({
      shopId: shop.shopId,
      scenario: "live-paying",
      by: "release-check",
      registry,
      shopData,
      stockroomData,
      settings,
      now,
    });
    restored.push(shop.shopId);
    print(`Restored test shop ${shop.shopId} to open release-check state before checks.`);
  }
  return { restored };
}
