import { test } from "node:test";
import assert from "node:assert/strict";
import { createFrontDoor } from "../signup/frontDoor.js";
import { createSignup } from "../signup/signup.js";
import { createShopMaker } from "../signup/shopMaker.js";
import { makingView } from "../signup/making.js";
import { fakeAuth, fakeFrontDoorStores, fakeSignupStores, fakeStagedFiles, fakeThrottle } from "../signup/fakes.js";
import { currentTermsVersion } from "../terms/terms.js";
import { fakeAuditLog, fakeRegistry, fakeServices, fakeShared, fakeTenants } from "./fakes.js";
import { TEST_CONFIG } from "./test-shop.js";
import { runSteps } from "./runner.js";
import { SHARED_STEP_PLAN, sharedShopSteps } from "./sharedSteps.js";

test("E2E shop opening canary: press signup -> crashed making recovery -> SSL securing -> live -> welcome email -> open", async () => {
  let clock = Date.parse("2026-12-06T14:00:00Z");
  const now = () => new Date(clock);
  const registry = fakeRegistry();
  const auditLog = fakeAuditLog();
  const signupStores = fakeSignupStores();
  const fdStores = fakeFrontDoorStores();
  const services = fakeServices();
  const email = services.world;
  const auth = fakeAuth();
  const settings = { platformUrl: "https://platform.example", shopAddressDomain: "shops.example", domain: "platform.example", openCountries: ["CA", "US"] };

  let sslState = "securing";
  const addresses = {
    async connectFreeAddress(shopId) {
      return { name: `${shopId}.shops.example`, state: sslState };
    },
  };

  const shared = fakeShared();
  const google = fakeTenants();

  const config = {
    ...TEST_CONFIG,
    sharedProject: "lmb-test-shop",
    shopDomain: "shops.example",
    stockroomBucket: "lmb-test-shop-stockroom",
    senderEmail: "shops@example.com",
    paymentsServiceUrl: "https://payments.platform.example",
    platformUrl: "https://platform.example",
    webApp: { projectId: "lmb-test-shop", apiKey: "fake", authDomain: "lmb-test-shop.firebaseapp.com", storageBucket: "b", messagingSenderId: "1", appId: "1" },
  };

  const steps = sharedShopSteps({ ...services, google, shared, registry, addresses, config, now });
  const maker = createShopMaker({
    signups: signupStores.signups,
    registry,
    steps: SHARED_STEP_PLAN,
    now,
    run: (shop, opts) => runSteps({ shop, steps, registry, auditLog, now, ...(opts ?? {}) }),
  });

  const signup = createSignup({
    ...signupStores,
    registry,
    billing: { startTrial: async () => ({ status: "trialing", trialEnd: null }) },
    email,
    auth,
    throttle: fakeThrottle(),
    settings,
    live: async () => ({ signupOpen: true, signupDailyCap: 10 }),
    now,
    suffix: () => "cnry1",
  });

  const door = createFrontDoor({
    ...fdStores,
    email,
    auth,
    settings,
    stagedFiles: fakeStagedFiles(),
    signup,
    making: (shopId) => maker.progress(shopId),
    live: async () => ({ signupOpen: true, servicesShops: true }),
    now,
  });

  const claims = { uid: "uid-canary", email: "canary@example.com", email_verified: true };
  const { press } = await door.startPress(claims);
  await door.saveSetup(claims, { pressId: press.pressId, pressName: "Canary Press", country: "CA", sells: "books" });
  const opened = await door.openShop(claims, { pressId: press.pressId, termsAccepted: true, termsVersion: currentTermsVersion() });
  const shopId = opened.press.shopId;

  // Simulate a crashed worker leaving the signup row stuck in "making" for 12 minutes.
  const queuedRow = await signupStores.signups.get(shopId);
  await signupStores.signups.set(shopId, { ...queuedRow, status: "making", lastTryAt: new Date(clock - 12 * 60_000).toISOString() });

  // Sweep automatically rescues the stale "making" shop and reaches Step 8 (waiting on SSL).
  const firstSweep = await maker.sweep();
  assert.equal(firstSweep[0].status, "waiting");
  assert.equal(email.sent.size, 0, "welcome email NOT sent while SSL is securing");

  const { presses: midPresses } = await door.myPresses(claims);
  const view = makingView(midPresses[0], clock);
  assert.equal(view.phase, "securing");

  // SSL finishes; next sweep completes Step 8 + Step 9 and sends the welcome email cleanly.
  sslState = "live";
  clock += 6 * 60_000;
  const secondSweep = await maker.sweep();
  assert.equal(secondSweep[0].status, "ready");
  assert.ok(email.sent.has(`${shopId} owner-welcome`), "welcome email sent once shop is live");

  const { presses: finalPresses } = await door.myPresses(claims);
  assert.equal(finalPresses[0].status, "open");
  assert.equal(finalPresses[0].openUrl, `https://${shopId}.shops.example/admin`);
});
