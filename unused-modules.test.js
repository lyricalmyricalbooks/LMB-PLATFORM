import { test } from "node:test";
import assert from "node:assert/strict";
import { inventory } from "./site/launchInventory.js";

// These are review exceptions, never evidence of feature availability.
// New callers and deletions must retire the corresponding exception.
const kept = {
  "accounts/teamSync.js": "Team synchronization adapter pending shop integration",
  "control-room/taxThresholds.js": "Regional threshold rules awaiting review",
  "experts/directory.js": "Unpublished experts directory",
  "experts/page.js": "Inline import in the unpublished experts page",
  "experts/reviews.js": "Unpublished experts directory",
  "features/rollout.js": "Optional staged rollout policy",
  "plain-words/words.js": "Copy checks run by tests",
  "security/secretScan.js": "Repository checks run by tests",
  "services/apps/billing.js": "Deferred third-party marketplace billing",
  "services/apps/sandbox.js": "Deferred third-party marketplace isolation",
  "services/billing/retention.js": "Cancellation retention rules awaiting integration",
  "services/domains/loadBalancer.js": "Optional domain routing adapter",
  "services/klaviyo/client.js": "Optional marketing integration",
  "services/klaviyo/index.js": "Optional marketing integration",
  "services/moving/contentMigrator.js": "Pending guided page migration",
  "services/moving/extraMigrators.js": "Pending guided data migration",
  "services/moving/migrator.js": "Pending guided catalogue migration",
  "services/moving/oldPages.js": "Legacy page migration input",
  "services/moving/oldPosts.js": "Legacy post migration input",
  "services/moving/readinessAudit.js": "Pending migration preview",
  "services/social/commerce.js": "Deferred social commerce",
  "services/zapier/index.js": "Optional automation provider",
  "services/zapier/keys.mjs": "Optional automation provider",
  "shared/admin-look/platform-look.js": "Copied into each page by the design sync script",
  "signup/activationNudges.js": "Legacy onboarding reminder rules",
  "signup/onboarding.js": "Setup guidance awaiting integration",
  "waitlist/firestore-emulator.mjs": "Rules test harness",
  "walkthrough/site/build.js": "Manual walkthrough build",
  "walkthrough/stub/firebase-app.js": "Walkthrough runtime substitution",
  "walkthrough/stub/firebase-auth.js": "Walkthrough runtime substitution",
  "walkthrough/stub/waitlistStore.js": "Walkthrough runtime substitution",
};

test("every platform module has an entry path or a current review exception", () => {
  const disconnected = inventory().modules.filter(row => !row.reachable).map(row => row.path);
  assert.deepEqual(disconnected, Object.keys(kept).sort());
});
