// The download is called "all your data", so nothing a shop keeps may be missing from it without a reason. This reads the
// shop's own rules and server for every collection it has: a new one fails here until it is exported or given a reason below.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { EXTRA_COLLECTIONS, SETTINGS, SHOP_COLLECTIONS, buildExport } from "./export.js";
import { toCsv } from "./files.js";
import { fakeExportStorage, fakeShopData } from "./fakes.js";

const SHOP = fileURLToPath(new URL("../../apps/shop/", import.meta.url));
const words = (text) => text.trim().split(/\s+/);
/** Left out, each for one reason. */
const LEFT_OUT = {
  "sign-ins, keys and secrets": words("adminSecrets private-integrations members twoStepBackup twoStepState sign-in-codes pagePasswords previewTokens givingSecret licenceKeys bookingReaders bookingHooks phone-alert-keys phone-alert-devices bookingCalendars bookingFeed rentalCalendar invoicePayLinks referralCodes"),
  "holds, claims, limits and queues": words("stock-holds stock-hold-owners rate-limits email-claims emailOutbox contact-email-throttle abandoned-cart-throttle guest-order-claims payment-webhook-events booking-slots booking-waitlist bookingRuns bookingDays bookingEarlier bookingHookQueue inventoryPushes websiteLink websiteOrders websiteStockFeed receiptInbox receiptInboxState bankFeed bankFeedState membershipUsage loyaltyState givingYearly givingReceipts givingBlocked giftCardImports returnEmails appRequests helperJobs carts entries order-operations"),
  "logs, counts and working records": words("audit-log change-history systemStatus clientErrors emailLog analytics live linkPageStats bookingChannelStats plays inventoryLog digitalUpdates fundraiserUpdates shopCardNotes promoTexts"),
  "the admin's own choices and the designer's drafts (the look itself is in settings.json)": words("adminPrefs firstWeek themes theme-versions savedThemes themeSchedule designTests productLooks media ruleBook helperSearch helperChanges helperRoutines helperApprovals"),
  "kept by the platform": words("platform approvalRequests shops data private sent parts columnDrafts addresses marketplaces"),
  "a helper list beside something that is in it, or a shopper's own passing choice": words("givingSettings stockistPages makerPages eventPlaces tillTabs fairTill clientMail customerLists savedProducts shopCards welcomeOffers bookingIntros reviewContacts abandoned-carts marketing-optout privacyRequests"),
};

test("every collection a shop has is in its download, or named here with why it isn't", () => {
  const rules = readFileSync(`${SHOP}firestore.rules`, "utf8");
  const found = new Set([...rules.matchAll(/^\s+match \/([A-Za-z-]+)\/\{/gm)].map((m) => m[1]).filter((name) => name !== "databases"));
  for (const file of readdirSync(`${SHOP}functions`).filter((name) => name.endsWith(".js") && !name.includes(".test."))) {
    for (const m of readFileSync(`${SHOP}functions/${file}`, "utf8").matchAll(/\bcollection\("([A-Za-z-]+)"\)/g)) found.add(m[1]);
  }
  assert.ok(found.size > 120, "the shop's collections are still found this way");
  const exported = [...SHOP_COLLECTIONS, ...EXTRA_COLLECTIONS, SETTINGS].map((one) => one.name);
  const left = Object.values(LEFT_OUT).flat();
  assert.deepEqual([...found].filter((name) => !exported.includes(name) && !left.includes(name)), [], "add these to services/export/export.js, or say here why they stay out");
  assert.deepEqual(exported.filter((name) => left.includes(name)), [], "one or the other");
});

test("a salon's download has its bookings, services, posts and messages, and nobody's private link", async () => {
  const shopData = fakeShopData(), storage = fakeExportStorage();
  await shopData.set("salon", "bookings/b1", { customer: { name: "Noor", email: "noor@example.com" }, start: "2026-12-30T15:00:00.000Z", manageKeyHash: "never1", pendingKey: "never2", payKey: "never3" });
  await shopData.set("salon", "bookingServices/cut", { title: "Haircut", priceMinor: 6000 });
  await shopData.set("salon", "posts/open", { title: "We are open" });
  await shopData.set("salon", "contactMessages/m1", { name: "Ben", message: "Do you do beards?" });
  const built = await buildExport({ shopId: "salon", pressName: "Salon", apps: { shop: true, stockroom: false }, shopData, storage });
  const file = (name) => storage.files.get(`${built.folder}/${name}`)?.content;
  assert.match(file("bookings.csv"), /noor@example\.com/);
  assert.doesNotMatch(file("bookings.csv"), /never/);
  assert.match(file("bookingServices.csv"), /Haircut/);
  assert.match(file("posts.csv"), /We are open/);
  assert.match(file("contactMessages.csv"), /beards/);
  assert.match(file("README.txt"), /bookings\.csv: every booking, .* \(1 row\)/);
  assert.equal(file("rentals.csv"), undefined, "a part the shop never used adds no empty file");
});

test("a customer's link to their order stays out, an ordinary key stays in", () => {
  const csv = toCsv([{ id: "1", data: { trackingKey: "never", unsubscribeKey: "never", keyHashes: ["never"], colourKey: "blue" } }]);
  assert.doesNotMatch(csv, /never/);
  assert.match(csv, /blue/);
});
