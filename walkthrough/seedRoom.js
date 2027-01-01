// A day in the life of the platform, for the control room in the walkthrough (plan 9.11): presses paying, on a trial
// and paused, open repairs, support requests, an account recovery waiting to be checked, a breach written down and
// dealt with, and a few things in the activity log. Every step goes through the platform's own code (sign-up, the shop
// maker, billing on the pretend Stripe, the repair queue, the support inbox, recovery, the breach register), so what
// the control room shows is what those parts would really write. Made-up people and money only.
import { monthsBefore } from "../control-room/salesMonths.js";
import { takeDownId } from "../control-room/takeDowns.js";
import { dueAfter } from "../control-room/privacyDesk.js";
import { createErrorBook } from "../services/errors/errorBook.js";
import { readFile } from "node:fs/promises";
import { adminClaims, person } from "./world.js";
import { TERMS_VERSION } from "../terms/terms.js";
import { dayKey } from "../control-room/incomeHistory.js";
import { NEWS_ART } from "../control-room/newsArt.js";
import { starterSummary } from "../control-room/starterScores.js";

/** Presses owned by other people than owner@example.com (whose account page keeps its three). */
export const ROOM_PRESSES = Object.freeze([
  { pressName: "Kestrel Books", address: "kestrel", plan: "both", owner: person("uid-kit", "kit@example.com", "Kit Kestrel"), pays: true, publishes: "books" },
  { pressName: "Lantern Zines", address: "lantern-zines", plan: "shop", owner: person("uid-lou", "lou@example.com", "Lou Lantern"), pays: true, publishes: "zines", from: "kestrel" },
  { pressName: "Driftwood Prints", address: "driftwood", plan: "stockroom", owner: person("uid-dee", "dee@example.com", "Dee Driftwood"), card: true, publishes: "prints", from: "kestrel" },
]);

const subscriptionOf = (world, shopId) => [...world.stripe.world.subscriptions.values()].find((sub) => sub.metadata?.lmb_shop_id === shopId)?.id;

async function addCard(world, owner, shopId) {
  const asked = await world.ask(owner, "POST", "/api/billing/card", { shopId });
  if (asked.status !== 200) throw new Error(`the walkthrough couldn't add a card for ${shopId}: ${asked.body?.message}`);
  await world.stripeEvent("checkout.session.completed", world.stripe.completeSetup(asked.body.url.split("/").pop()));
}

/** A referred shop's first real bill, paid: its fee off, a little running cost on. The shop that invited it earns its month. */
async function payReferred(world, press, sub) {
  const { customer } = world.stripe.world.subscriptions.get(sub);
  await world.stripeEvent("invoice.paid", {
    id: `in_walk_${press.address.replace(/-/g, "_")}`, customer, subscription: sub, currency: "cad", amount_paid: 214, total: 214,
    lines: { data: [{ amount: 500, metadata: {} }, { amount: -500, metadata: { lmb_kind: "free-month" } }, { amount: 214, metadata: { lmb_kind: "running-cost" } }] },
  });
}

/** Fills the control room. Safe to run on a fresh world only (the walkthrough runs it once at start). */
export async function seedRoom(world) {
  const admin = () => adminClaims(world.clock);

  for (const press of ROOM_PRESSES) {
    // Refer a shop: a shop can only be invited by one that is already open, so each is made before the next signs up.
    if (press.from) await world.shopMaker.sweep();
    await world.signup.start(press.owner, { ...(press.from ? { from: press.from } : {}), pressName: press.pressName, plan: press.plan, country: "CA", address: press.address, termsAccepted: true, termsVersion: TERMS_VERSION, sellingToday: "online", publishes: press.publishes });
  }
  await world.shopMaker.sweep();
  for (const press of ROOM_PRESSES) {
    if (!press.pays && !press.card) continue;
    await addCard(world, press.owner, press.address);
    const sub = subscriptionOf(world, press.address);
    if (press.pays && sub) await world.stripeEvent("customer.subscription.updated", world.stripe.payMonth(sub));
    if (press.from && press.pays && sub) await payReferred(world, press, sub);
  }

  // One shop past its date, for the Shops page's Delete for good: closed 100 days ago, both warnings sent.
  const pastDays = (days) => new Date(world.clock.date().getTime() - days * 86_400_000).toISOString();
  await world.registry.createShop("paper-lantern", {
    shopId: "paper-lantern", projectId: "lmb-test-shop", shared: true, pressName: "Paper Lantern Books", ownerEmail: "lantern@example.com",
    plan: "both", status: "live", createdAt: pastDays(420), freeAddress: "paper-lantern.shops.example", billing: { access: "closed" },
    closing: { stage: "closed", closedAt: pastDays(100), downloadUntil: pastDays(10), deleteAfter: pastDays(10), warned30At: pastDays(40), warned7At: pastDays(17), hooks: {}, pending: [], problem: null },
  });

  // The repair queue: two to fix, one fixed.
  await world.repairs.report({ shopId: "lantern-zines", check: "web-address", problem: "lanternzines.example stopped pointing at the shop", detail: "The address's records changed at the press's domain company on Monday. The shop still answers on its own .web.app address." });
  await world.repairs.report({ shopId: "driftwood", check: "stockroom-sync", problem: "The stockroom hasn't synced for two days", detail: "The last sync was from a phone that has been offline since the weekend fair." });
  const fixed = await world.repairs.report({ shopId: "kestrel", check: "release", problem: "The 1.4.0 release check failed at checkout" });
  await world.repairs.markFixed(fixed.id, { by: admin().email, note: "Ran the release again after the payment service came back. It passed." });

  // Support: two waiting, one answered.
  const lou = ROOM_PRESSES[1].owner;
  const kit = ROOM_PRESSES[0].owner;
  await world.support.open(lou, { shopId: "lantern-zines", subject: "My web address stopped working", body: "Since Monday lanternzines.example shows an error page. The shop's other address still works. Did I break something?" });
  await world.support.open(ROOM_PRESSES[2].owner, { shopId: "driftwood", subject: "Can I sell prints in two sizes?", body: "Most of my prints come in A4 and A3. Can one print have both sizes with their own stock?" });
  const { ticket } = await world.support.open(kit, { shopId: "kestrel", subject: "Changing the receipt wording", body: "Where do I change the thank-you line on the order email?" });
  await world.support.answer(admin(), { id: ticket.id, body: "In your admin: Settings › Email sender › Words. The preview on the right shows the change before you save." });

  // The app store (26.1): one app waiting for review and one already on the store, from made-up app makers.
  const maker = person("uid-ana", "ana@apps.example", "Ana Maker");
  const appDetails = (name, tagline, scopes) => ({ name, tagline, description: `${name} for small shops.`, category: "other", supportEmail: "help@apps.example", website: "https://apps.example", returnAddresses: ["https://apps.example/done"], scopes });
  const { app: labels } = await world.appMakers.create(maker, appDetails("Parcel Labels", "Print shipping labels for your orders", ["write_orders"]));
  await world.appMakers.submit(maker, { appId: labels.appId });
  const { app: counts } = await world.appMakers.create(maker, appDetails("Stock Counter", "Count your stock with a phone camera", ["write_inventory"]));
  await world.appMakers.submit(maker, { appId: counts.appId });
  await world.appMakers.approve(admin(), { appId: counts.appId });
  // One of Colophon's own apps, with the company's logo from the kit (picked on its review card).
  const { app: zaps } = await world.appMakers.create(admin(), { ...appDetails("Zapier link", "Send new orders to your other tools", ["read_orders"]), brand: "zapier" });
  await world.appMakers.submit(admin(), { appId: zaps.appId });
  await world.appMakers.approve(admin(), { appId: zaps.appId });
  // Stock Counter is on two shops, and its alerts address has been failing (26.4): what the App store page shows.
  const at = world.clock.date().toISOString();
  const daysAgo = (days) => new Date(world.clock.ms() - days * 86_400_000).toISOString();
  for (const shopId of ["kestrel", "driftwood"]) {
    const installId = `${shopId}~${counts.appId}`;
    await world.appInstallStores.installs.put(installId, { installId, appId: counts.appId, appName: "Stock Counter", shopId, scopes: ["write_inventory"], status: "active", installedAt: at });
  }
  for (const [n, shopId] of [[1, "kestrel"], [2, "kestrel"], [3, "driftwood"]]) {
    await world.appAlertStores.outbox.put(`walk-alert-${n}`, {
      id: `walk-alert-${n}`, installId: `${shopId}~${counts.appId}`, appId: counts.appId, shopId, topic: "inventory/changed", data: {}, createdAt: at,
      status: "failed", tries: 8, nextAt: null, lastError: "answered 502", failedAt: at,
    });
  }

  // What Stock Counter changed in Kestrel's stock (26.3b): two done, one turned down by the shop's own checks.
  const appRequest = (n, minutes, input, status, reason) => world.shopData.set("kestrel", `appRequests/walk-req-${n}`, {
    op: "inventory.adjust", appId: counts.appId, appName: "Stock Counter", input, status, ...(reason ? { reason } : {}),
    createdAt: new Date(world.clock.ms() - minutes * 60_000).toISOString(),
  });
  await appRequest(1, 300, { productId: "the-moth-book", change: 3 }, "done");
  await appRequest(2, 120, { productId: "salt-and-ink", change: -1 }, "done");
  await appRequest(3, 30, { productId: "salt-and-ink", change: -2, expected: 4 }, "refused", "The stock is now 3, not 4: someone sold one in the meantime.");

  // Chit Chats (26.11): Kestrel ships with it; one order has waited four days for tracking, one had no full address.
  const ago = (days) => new Date(world.clock.ms() - days * 86_400_000).toISOString();
  await world.chitchatsStores.connections.put("kestrel", { shopId: "kestrel", sealed: { iv: "walkthrough", data: "pretend" }, clientId: "walk-client", connectedAt: ago(20), lastProblem: null });
  await world.chitchatsStores.shipments.put("kestrel~walk-order-1", { id: "kestrel~walk-order-1", shopId: "kestrel", orderId: "walk-order-1", orderNumber: "1041", shipmentId: "CC1041", status: "open", createdAt: ago(4) });
  await world.chitchatsStores.shipments.put("kestrel~walk-order-2", { id: "kestrel~walk-order-2", shopId: "kestrel", orderId: "walk-order-2", orderNumber: "1043", shipmentId: "CC1043", status: "open", createdAt: ago(1) });
  await world.chitchatsStores.shipments.put("kestrel~walk-order-3", { id: "kestrel~walk-order-3", shopId: "kestrel", orderId: "walk-order-3", orderNumber: "1044", status: "problem", problem: "The order has no full shipping address.", createdAt: ago(2) });

  // Ready to sell (28.2/28.3): every live shop has its policies and tax set, except Lantern Zines (no returns or terms
  // policy) and Paper Wasp (no tax rates, collection on).
  const policies = { shipping: "We post within two days.", returns: "Returns within 30 days.", privacy: "We keep only what an order needs.", terms: "Prices in Canadian dollars." };
  for (const shopId of ["kestrel", "moth-press", "fieldnote", "lantern-zines", "paper-wasp"]) {
    const before = world.doc(shopId, "settings/website") ?? {};
    await world.shopData.set(shopId, "settings/website", {
      ...before,
      taxes: shopId === "paper-wasp" ? { rates: [] } : { rates: [{ country: "CA", region: "ON", rate: 13 }] },
      policies: shopId === "lantern-zines" ? { ...policies, returns: "", terms: "" } : policies,
    });
  }

  // Web addresses (#381): Lantern Zines has its free address and its own domain, which stopped opening the shop.
  await world.registry.updateShop("lantern-zines", {
    freeAddress: "lantern-zines.shops.example", mainDomain: "lanternzines.example",
    domains: [
      { name: "lantern-zines.shops.example", state: "live", free: true, addedAt: at },
      { name: "lanternzines.example", state: "waiting_dns", addedAt: at, brokeAt: at },
      { name: "www.lanternzines.example", state: "live", addedAt: at, redirectTo: "lanternzines.example" },
    ],
  });

  // Kestrel started moving its address three days ago and never finished; we wrote to it once.
  await world.registry.updateShop("kestrel", { domains: [...((await world.registry.getShop("kestrel"))?.domains ?? []),
    { name: "kestrelbooks.example", state: "waiting_dns", addedAt: daysAgo(3), connect: { seller: "GoDaddy", askedAt: daysAgo(3) }, needs: { kind: "lines", left: 2 }, reminded: { for: daysAgo(3), sent: { 1: daysAgo(2) } } }] });

  // Social channels (27.8): Kestrel posts to Facebook and Instagram; Lantern Zines' Pinterest stopped working.
  const sealed = { iv: "walkthrough", data: "pretend" };
  await world.socialConnections.set("kestrel", "meta", { sealed, accountName: "Kestrel Books", places: [{ id: "fb:1" }, { id: "ig:2" }], connectedAt: at, catalog: { feedId: "walk-feed", sentAt: at, feedUrl: "https://kestrel.example/feed.csv" } });
  await world.socialConnections.set("lantern-zines", "pinterest", { sealed, accountName: "lanternzines", places: [{ id: "board:1" }], connectedAt: at, problem: "lost", lostAt: at, lostDetail: "Pinterest said the sign-in was taken back" });
  await world.registry.recordEvent("kestrel", { id: "walk-social-failed", kind: "social.failed", network: "meta", detail: "Instagram turned down the photo: it's smaller than 320 pixels wide.", at });

  // The ads they run (services/ads): Kestrel has two, and Lantern Zines' stopped being readable with its connection.
  const day = (n) => daysAgo(n).slice(0, 10);
  const anAd = (more) => ({ products: [{ id: "p1", title: "A book", itemIds: ["p1"] }], words: "", audience: "looking", country: "CA", currency: "CAD", timeZone: "America/Halifax", daily: 10, open: true, mustPause: false, problem: null, createdAt: daysAgo(9), start: day(9), end: day(-5), figuresAt: at, ...more });
  world.adRecords.push(
    anAd({ shopId: "kestrel", adId: "walkwinterads", place: "google", name: "Winter picks", status: "on", total: 140, days: { [day(3)]: { spent: 9.8, clicks: 21, shown: 830 }, [day(2)]: { spent: 10, clicks: 24, shown: 910 } } }),
    anAd({ shopId: "kestrel", adId: "walkgiftsads", place: "pinterest", name: "Gifts under 40", status: "paused", pausedBy: "soldout", audience: "new", total: 70, days: { [day(4)]: { spent: 12.4, clicks: 9, shown: 1240 } } }),
    anAd({ shopId: "lantern-zines", adId: "walklanternads", place: "pinterest", name: "New arrivals", status: "on", problem: "lost", audience: "new", total: 56, days: { [day(5)]: { spent: 7.5, clicks: 6, shown: 700 } } }),
  );

  // What Kestrel lists on eBay (one listing eBay turned down) and on Amazon.
  await world.socialConnections.set("kestrel", "ebay", { sealed, accountName: "kestrel-books", places: [], connectedAt: at });
  const listed = (productId, title, more = {}) => ({ shopId: "kestrel", place: "ebay", productId, title, state: "on", lines: [{ variantId: "", price: 24, quantity: 6 }], ...more });
  world.marketRecords.listings.push(listed("p1", "Birdsong"), listed("p2", "Salt and Harbour"), listed("p3", "Tide tables tote bag", { state: "failed", problem: "eBay said: The item specific Colour is missing." }));
  world.marketRecords.notes.push({ shopId: "kestrel", place: "ebay", readAt: at, orderAt: daysAgo(2) });
  await world.socialConnections.set("kestrel", "amazon", { sealed, accountName: "Kestrel Books", places: [], connectedAt: at });
  world.marketRecords.listings.push({ ...listed("p1", "Birdsong"), place: "amazon" }, { ...listed("p2", "Salt and Harbour"), place: "amazon" });
  world.marketRecords.notes.push({ shopId: "kestrel", place: "amazon", readAt: at, orderAt: daysAgo(4) });

  // Two emails that couldn't go out: one is tried again by itself, the older one waits for a yes (services/email/waiting.js).
  const waiting = (id, kind, to, shopId, subject, days, more = {}) => world.waitingEmails.put(id, { id, kind, to, shopId, stream: "orders", since: daysAgo(days), tries: 2, status: "waiting", nextAt: new Date(world.clock.ms() + 900_000).toISOString(), lastError: "Google refused the email (503 UNAVAILABLE: The service is busy)", parts: { subject, text: subject, html: `<p>${subject}</p>` }, ...more });
  await waiting("billing/walk-1", "bill-paid", "kit@example.com", "kestrel", "Your receipt for $7.40", 0.1);
  await waiting("billing/walk-2", "domain-live", "lou@example.com", "lantern-zines", "lantern-zines.example is live", 5, { status: "held", tries: 9 });

  // Account recovery: one to check.
  await world.recovery.ask(person("uid-kit-new", "kit.kestrel@example.com", "Kit Kestrel"), {
    oldEmail: "kit@example.com",
    details: "I lost the password to my old email when I left my day job. My press is Kestrel Books; my last order was a box of 20 copies of Birdsong to the Toronto fair.",
  });

  // The breach register: one entry, reported and told.
  const { breach } = await world.room.recordBreach(admin(), {
    foundOn: world.clock.date().toISOString().slice(0, 10),
    what: "A shipping confirmation for one order went to the wrong customer because of a typo in the address book.",
    shops: ["kestrel"], people: "One customer; their name and the books they ordered.", reportedToCommissioner: false, peopleTold: true,
  });
  await world.room.updateBreach(admin(), { id: breach.id, note: "Low risk: no payment details or address were in the email. Not reportable." });

  // The activity log: an invite from the waitlist and a per-order fee to come.
  await world.controls.invite(admin(), { email: "chapbooks@example.com" });
  await world.room.setFee(admin(), { shopId: "lantern-zines", basisPoints: 50, refunded: true, reason: "Lantern Zines sells mostly at fairs; half a percent online." });

  // Sign-in safety: Kestrel's owner has two-step with two backup codes left; Lantern's owner hasn't turned it on.
  world.shopAccess.twoStep.set("kestrel kit@example.com", 1);
  world.shopAccess.codes.set("kestrel kit@example.com", 2);
  world.shopAccess.codes.set("lantern-zines lou@example.com", 0);

  // Brought over: Kestrel moved its past orders, customers and gift cards in, as the shop's import steps record them,
  // and a few photos are still waiting to be copied off the old shop.
  const lines = [
    { type: "orders", message: "Brought 212 past orders over from the old shop (CA$6480.25 in sales, history only)", orders: 212 },
    { type: "customers", message: "Brought 340 customers over from the old shop; 190 joined the newsletter" },
    { type: "giftCards", message: "Brought 6 gift cards over from the old shop (CA$145.00 in balances)", cards: 6, balanceMinor: 14500 },
    { type: "catalog", message: "Old shop links: 48 now lead to the imported books" },
    { type: "orders", message: "Changed the rate on past order KB-1042 from the old shop to 0.74", orders: 1 },
  ];
  for (const [i, line] of lines.entries()) await world.shopData.set("kestrel", `audit-log/brought-${i}`, { ...line, createdAt: at });
  // Two of the past orders with the file they came from, and two discount codes brought over (one switched off since).
  for (const [i, file] of ["orders-2025.csv", "orders-2024.csv"].entries()) await world.shopData.set("kestrel", `orders/past-${i}`, { source: "import", importedFile: file, paymentStatus: "paid", total: 25, createdAt: new Date(world.clock.ms() - (400 + i * 300) * 86_400_000).toISOString() });
  for (const [code, isActive] of [["FAIRFRIEND", true], ["SPRING24", false]]) await world.shopData.set("kestrel", `discounts/${code}`, { code, type: "percentage", value: 10, isActive, description: "Brought over from your old shop" });
  // Its move stopped part-way ten days ago (pages and old links still to do), so Today flags it.
  const tenDaysAgo = new Date(world.clock.ms() - 10 * 86_400_000).toISOString();
  const daysAgoIso = (days) => new Date(world.clock.ms() - days * 86_400_000).toISOString();
  await world.shopData.set("kestrel", "firstWeek/start", { bring: { from: "online" }, done: { "move-customers": tenDaysAgo, "move-giftcards": tenDaysAgo, "move-orders": tenDaysAgo } });
  // The shop's own stalled-move email went to Kit three days later (apps/shop moveReminder).
  await world.shopData.set("kestrel", "systemStatus/moveReminder", { forLastMoved: tenDaysAgo, sentAt: new Date(world.clock.ms() - 3 * 86_400_000).toISOString() });
  await world.shopData.set("kestrel", "systemStatus/photoImport", { copiedTotal: 57, pending: 3, failed: {}, lastRunAt: at });

  // Changes of type (shop types plan part 5): Driftwood started taking bookings for print workshops a week ago and kept
  // it; Lantern tried Services for a day and switched back. Shops › Shop types lists both.
  await world.shopData.set("driftwood", "firstWeek/start", { sells: "lessons", sellsProducts: true, leadSide: "products", typeChange: { at: daysAgoIso(7), from: "products", to: "both", website: "follow", before: { sells: "art", sellsProducts: false, leadSide: "services" } } });
  await world.shopData.set("lantern-zines", "firstWeek/start", { sells: "books", sellsProducts: false, typeChange: { at: daysAgoIso(3), from: "products", to: "services", website: "later", before: { sells: "books", sellsProducts: false, leadSide: "services" }, undoneAt: daysAgoIso(2) } });

  // Drifting away: Lantern sold five zines five weeks ago and none since, and Lou last signed in 40 days ago; Kestrel
  // sells every week and Kit signed in yesterday. The daily watch scores both from that and emails Lantern.
  await world.registry.updateShop("lantern-zines", { createdAt: daysAgo(74), liveAt: daysAgo(73) });
  await world.registry.updateShop("kestrel", { liveAt: daysAgo(120) });
  // The weekly look for things that can't be sold (legal protection plan part 5): one product to look at.
  // A problem fixed last week, so the status page shows its Past problems list (legal plan part 6).
  await world.platformState.set("controlIncidents", { items: [{
    id: "walk-incident-1", title: "Checkout was slow for some shops", severity: "minor", area: "Checkout", state: "resolved", tell: "trouble", told: ["kestrel"],
    openedAt: daysAgoIso(6), openedBy: "admin@example.com", resolvedAt: new Date(Date.parse(daysAgoIso(6)) + 50 * 60_000).toISOString(),
    timeline: [
      { state: "investigating", note: "Incident opened.", by: "admin@example.com", at: daysAgoIso(6) },
      { state: "resolved", note: "A card company answered slowly for 50 minutes. Every order went through, and nothing was charged twice.", by: "admin@example.com", at: new Date(Date.parse(daysAgoIso(6)) + 50 * 60_000).toISOString() },
    ],
  }] });
  await world.registry.updateShop("kestrel", { bannedScan: { at: daysAgo(1), read: 12, cleared: [], flags: [{ key: "walk-replica:replica", productId: "walk-replica", title: "Replica letterpress poster", found: [{ group: "Fakes", words: ["replica"] }] }] } });
  // Protection tile (part 7): Lantern's website doesn't give a street address or a way to reach them yet.
  await world.registry.updateShop("lantern-zines", { sellerCheck: { at: daysAgo(1), missing: ["address", "contact"] } });
  for (const [i, days] of [33, 34, 35, 36, 37].entries()) await world.shopData.set("lantern-zines", `orders/seed-${i}`, { paymentStatus: "paid", createdAt: daysAgo(days), total: 12 });
  for (const [i, days] of [2, 9, 16, 30, 40, 50].entries()) await world.shopData.set("kestrel", `orders/seed-${i}`, { paymentStatus: "paid", createdAt: daysAgo(days), total: 30 });
  world.shopAccess.lastSignIn.set("lantern-zines lou@example.com", daysAgo(40));
  world.shopAccess.lastSignIn.set("kestrel kit@example.com", daysAgo(1));
  // Newsletters, morning emails and changed orders: Kestrel sent one newsletter to 212 people and a second stopped
  // part-way; both morning emails are on with two books low; one order went out in two parts.
  await world.shopData.set("kestrel", "newsletterIssues/n1", { subject: "Autumn books are here", status: "sent", createdAt: daysAgo(20), finishedAt: daysAgo(20), sent: 212, skipped: 4, failed: 0 });
  await world.shopData.set("kestrel", "newsletterIssues/n2", { subject: "Fair weekend", status: "paused", createdAt: daysAgo(2), sent: 80, skipped: 1, failed: 26, lastError: "Too many emails bounced, so sending stopped." });
  // The newer marketing tools (control room, Features › In use): Kestrel uses four, Lantern one.
  await world.shopData.set("kestrel", "newsletterIssues/n3", { subject: "A first look, for you", to: "group", group: { id: "g1", name: "Best customers" }, status: "sent", createdAt: daysAgo(6), finishedAt: daysAgo(6), sent: 38, skipped: 0, failed: 0 });
  await world.shopData.set("kestrel", "campaignLinks/winter-market", { name: "Winter market poster", place: "poster", opens: "home", path: "/", createdAt: daysAgo(12), visits: 212, days: {} });
  await world.shopData.set("lantern-zines", "settings/notifications", { ...(world.doc("lantern-zines", "settings/notifications") ?? {}), welcome_offer: { enabled: true, offer: { kind: "percent", value: 10 } } });
  // Its website wears Marquee, picked in Choose your look, with Atlas being tried in Studio's draft.
  await world.shopData.set("kestrel", "settings/website", { ...(world.doc("kestrel", "settings/website") ?? {}), linkPage: { on: true, cards: [] }, design: { themeStyle: "marquee", themeBase: { id: "marquee", name: "Marquee", look: {}, sig: "seed" } }, designPublishedAt: daysAgo(30) });
  await world.shopData.set("kestrel", "themes/workspace", { draft: { themeBase: { id: "atlas", name: "Atlas", look: {}, sig: "seed" } }, rev: 4 });
  // A week's starter scores (control-room/starterScores.js), as Google's test would leave them; Larder under the speed bar.
  const scorePages = (speed, access) => ["home", "shop"].flatMap((page, p) => ["mobile", "desktop"].map((device, d) => ({ page, device, speed: Math.min(100, speed + d * 22 - p * 3), access: Math.min(100, access + d) })));
  const scored = { "juniper-slow-season": [71, 96], "juniper-catalogue": [78, 97], "aurel-editorial": [74, 94], "starter-gallery": [69, 95], "starter-warehouse": [66, 92], "starter-larder": [41, 93], "starter-salon": [72, 96], "starter-workshop": [70, 95], "starter-commission": [68, 91] };
  await world.platformState.set("starterScores", { at: daysAgo(2), starters: Object.fromEntries(Object.entries(scored).map(([id, [speed, access]]) => [id, starterSummary(scorePages(speed, access))])) });
  // Last night's search check (control-room/searchWatch.js): one live website Google can't see, one to improve, the rest fine.
  const live = (await world.registry.listShops()).filter((row) => row.status === "live" && row.plan !== "stockroom");
  const findings = [
    [{ key: "noindex", level: "error", words: "The home page tells Google to leave it out.", since: daysAgo(3) }, { key: "description", level: "warning", words: "The home page has no description of its own, so Google writes its own.", since: daysAgo(3) }],
    [{ key: "products-thin", level: "warning", words: "3 of 3 product pages show Google only the shop's name until they load.", since: daysAgo(9) }],
    [{ key: "first-words", level: "warning", words: "The home page still has its starting words on Google.", since: daysAgo(20) }],
    [],
    [{ key: "visits", level: "warning", words: "Google brought 64 visits in 28 days, 118 in the 28 before.", since: daysAgo(2) }],
  ];
  await world.platformState.set("searchWatch", { at: daysAgo(0.3), shops: live.map((row, i) => {
    const problems = findings[i] ?? [];
    // Connect Google set up most of them; one's sign-in ended. Google has real-visitor speed for two.
    const searchConsole = i === 2 ? { connected: false } : i === 3 ? { connected: true, site: `https://${row.shopId}.example/`, reconnect: true } : { connected: true, site: `sc-domain:${row.shopId}.example`, clicks: [3, 18, 0, 0, 64, 27, 9, 41][i % 8], shown: [210, 940, 0, 0, 3120, 1480, 620, 2210][i % 8] };
    const speed = i === 4 ? { rating: "fast", lcp: 1800, inp: 120, cls: 0.02 } : i === 5 ? { rating: "fair", lcp: 3100, inp: 180, cls: 0.06 } : { few: true };
    return { shopId: row.shopId, pressName: row.pressName, testShop: row.testShop === true, own: false, site: `https://${row.shopId}.example`, at: daysAgo(0.3), pages: 14 + i * 9, products: { checked: 3, open: 3, ready: problems.some((p) => p.key === "products-thin") ? 0 : 3 }, problems, searchConsole, speed };
  }).concat({ shopId: "colophon", pressName: "Colophon", own: true, testShop: false, site: "https://colophon.example", at: daysAgo(0.3), pages: 12, products: { checked: 0, open: 0, ready: 0 }, problems: [], searchConsole: null, speed: { rating: "fast", lcp: 1400, inp: 90, cls: 0.01 } }) });
  if (live[0]) await world.registry.updateShop(live[0].shopId, { searchHidden: { words: findings[0][0].words, since: findings[0][0].since } });
  // Lantern Zines wears the Aurel starter in its Sand style, on its first version, its banner still in the starter's sample words (Websites › Starter websites counts it).
  await world.shopData.set("lantern-zines", "settings/website", { ...(world.doc("lantern-zines", "settings/website") ?? {}), design: { themeStyle: "aurel", themeBase: { id: "aurel-editorial", name: "Aurel Pink", style: "sand", version: 1, look: {}, sig: "seed" }, sections: [{ type: "hero", sample: true }, { type: "featured" }] }, designPublishedAt: daysAgo(10) });
  // Three presses made theirs in Mix your own (Websites › What shops chose), where nothing else is seeded.
  const mixes = [{ feel: "calm", colour: "forest", opening: "photo" }, { feel: "calm", colour: "clay", opening: "beside" }, { feel: "bold", colour: "forest", opening: "photo" }];
  const plain = live.filter((row) => row.testShop !== true && !world.doc(row.shopId, "settings/website")?.design?.themeBase).slice(0, mixes.length);
  for (const [i, row] of plain.entries()) await world.shopData.set(row.shopId, "settings/website", { ...(world.doc(row.shopId, "settings/website") ?? {}), design: { themeBase: { id: "mix-your-own", name: "Mix your own", look: {}, sig: "seed", mix: mixes[i] } }, designPublishedAt: daysAgo(5 + i) });
  await world.shopData.set("kestrel", "settings/notifications", { shopAlerts: { dailyOrderDigest: true, lowStock: true }, abandoned_cart_step2: { enabled: true } });
  await world.shopData.set("kestrel", "systemStatus/lowStockAlerts", { items: { birdsong: "low", "wren-songs": "low", "old-zine": "out" } });
  // One with a real-looking number, for the find bar.
  await world.shopData.set("kestrel", "orders/7F3A19C2D4E8B60A5C91D27E", { orderId: "7F3A19C2D4E8B60A5C91D27E", paymentStatus: "paid", status: "shipped", createdAt: daysAgo(4), total: 46.5, currency: "CAD" });
  await world.shopData.set("kestrel", "orders/seed-parts", { paymentStatus: "paid", createdAt: daysAgo(8), total: 52, partShipments: [{ at: daysAgo(7) }, { at: daysAgo(3) }] });
  await world.shopData.set("kestrel", "orders/seed-added", { paymentStatus: "paid", status: "paid", source: "payment_link", createdAt: daysAgo(6), total: 18, shipsWith: "seed-parts", addedByCustomer: true });
  // Its blog: two posts showing (one taking comments, with one comment waiting and one published) and one dated ahead.
  await world.shopData.set("kestrel", "pages/post-autumn", { kind: "post", slug: "autumn-books", title: "Autumn books are here", status: "published", publishedOn: daysAgo(12).slice(0, 10), commentsOn: true });
  await world.shopData.set("kestrel", "pages/post-fair", { kind: "post", slug: "fair-weekend", title: "See us at the fair", status: "published", publishedOn: daysAgo(4).slice(0, 10) });
  await world.shopData.set("kestrel", "pages/post-winter", { kind: "post", slug: "winter-list", title: "The winter list", status: "published", publishedOn: daysAgo(-20).slice(0, 10) });
  await world.shopData.set("kestrel", "comments/c1", { pageId: "post-autumn", authorName: "Ruth", body: "Can't wait for the novel.", status: "pending", createdAt: daysAgo(1) });
  await world.shopData.set("kestrel", "comments/c2", { pageId: "post-autumn", authorName: "Sam", body: "Lovely covers.", status: "approved", createdAt: daysAgo(5) });
  // Own product details (Books › edit › More details): one for every product, one for books only, in the Details tab.
  await world.shopData.set("kestrel", "settings/bookFields", { fields: [{ key: "series", label: "Series", kind: "text", details: true }, { key: "signed", label: "Signed copies", kind: "yesno", groups: ["books"], details: true }] });
  await world.shopData.set("kestrel", "books/field-sample", { title: "Birdsong", custom: { series: "Coastal Notes", signed: "yes" }, standardKind: { id: "me-1-3", auto: true }, tags: ["fair"], maxPerOrder: 3 });
  // Products, round two: a launch ahead, two collections (one self-filling) and a save in the product table.
  await world.shopData.set("kestrel", "books/winter-novel", { title: "The Winter Novel", standardKind: { id: "me-1-3" }, comingSoon: true, launchAt: daysAgo(-9), early: { round: "seed", minutes: 1440, keep: 0, max: 0 }, relatedBookIds: ["field-sample"] });
  await world.shopData.set("kestrel", "launches/field-sample", { bookId: "field-sample", title: "Birdsong", launchedAt: daysAgo(20), waited: 145, early: { openedAt: daysAgo(21) } });
  await world.shopData.set("kestrel", "settings/website", { ...((await world.shopData.get("kestrel", "settings/website")) ?? {}), collections: [
    { id: "new-in", name: "New in", productIds: ["field-sample"] },
    { id: "on-sale", name: "On sale", rules: { match: "all", conditions: [{ field: "onSale" }] } },
  ] });
  // Products › Filters: Kestrel shows filters and arranged its own.
  const kestrelSite = await world.shopData.get("kestrel", "settings/website");
  await world.shopData.set("kestrel", "settings/website", { ...kestrelSite, design: { ...(kestrelSite.design ?? {}), showCatalogControls: true }, shopFilters: { order: ["price", "author"], shown: { format: false }, names: { author: "Writer" } } });
  await world.shopData.set("kestrel", "audit-log/table-1", { type: "table_edit", message: "Changed 2 products in the table.", createdAt: daysAgo(2) });
  // Twelve weeks of sales, oldest first, for the bars on each shop's page and "orders this week" on its card: Kestrel
  // growing, Fieldnote steady since its first sale. Moth is open with no sale yet, and Paper Wasp stopped part-way
  // through setting up, for the Getting started board.
  const weekly = async (shopId, weeks, price) => {
    for (const [w, count] of weeks.entries()) for (let i = 0; i < count; i += 1) {
      const days = (weeks.length - 1 - w) * 7 + (i % 6) + 0.5;
      await world.shopData.set(shopId, `orders/week-${w}-${i}`, { paymentStatus: "paid", createdAt: daysAgo(days), total: price + (i % 3) * 6 });
    }
  };
  await weekly("kestrel", [1, 2, 2, 3, 3, 4, 4, 5, 6, 5, 9, 15], 24);
  if (await world.registry.getShop("fieldnote")) {
    await world.registry.updateShop("kestrel", { createdAt: daysAgo(83) });
    await weekly("fieldnote", [2, 5, 4, 7, 6, 8, 11], 38);
    await world.registry.updateShop("fieldnote", { createdAt: daysAgo(56), liveAt: daysAgo(56) });
    await world.registry.updateShop("moth-press", { createdAt: daysAgo(9), liveAt: daysAgo(9) });
    await world.shopData.set("moth-press", "firstWeek/start", { ...(world.doc("moth-press", "firstWeek/start") ?? {}), welcome: { at: daysAgo(9) }, bring: { at: daysAgo(8) }, payments: { at: daysAgo(6) } });
    const site = world.doc("moth-press", "settings/website") ?? {};
    await world.shopData.set("moth-press", "settings/website", { ...site, design: { ...(site.design ?? {}), showUnderConstruction: false } });
    await world.registry.updateShop("paper-wasp", { createdAt: daysAgo(11), liveAt: daysAgo(11) });
    await world.shopData.set("paper-wasp", "firstWeek/start", { ...(world.doc("paper-wasp", "firstWeek/start") ?? {}), welcome: { at: daysAgo(10) }, bring: { at: daysAgo(6) } });
  }
  await world.driftWatch.sweep();
  // A year of months for Money › Sales (salesMonths.js): two shops that have been here a while.
  const monthly = async (shopId, from, step, price) => {
    const row = await world.registry.getShop(shopId);
    if (!row?.sales?.months) return;
    const past = Object.fromEntries(Array.from({ length: 11 }, (_, i) => { const orders = Math.max(0, Math.round(from + i * step + (i % 3) * 2)); return [monthsBefore(world.clock.date().toISOString().slice(0, 7), 11 - i), { orders, cents: orders * price }]; }));
    await world.registry.updateShop(shopId, { sales: { ...row.sales, months: { ...past, ...Object.fromEntries(Object.entries(row.sales.months).filter(([, m]) => m.orders)) }, monthsFrom: Object.keys(past)[0] } });
  };
  await monthly("kestrel", 4, 1.6, 2900);
  await monthly("fieldnote", 9, 2.1, 4300);
  // The website each shop wears, as the daily look keeps it (control-room/driftWatch.js), for its picture. One has none.
  for (const [shopId, starter, style] of [["lantern-zines", "aurel-editorial", "sand"], ["kestrel", "juniper-slow-season", "night"], ["fieldnote", "juniper-catalogue", "acid"], ["moth-press", "juniper-catalogue", "night"], ["paper-wasp", "juniper-slow-season", "ochre"], ["paper-lantern", "starter-gallery", "linen"], ["test-shop", "juniper-catalogue", "crimson"], ["test-goods", "starter-larder", "harvest"]]) {
    if (await world.registry.getShop(shopId)) await world.registry.updateShop(shopId, { website: { starter, style } });
  }
  // Live: today's card payments and the same day last week. Growth: visits to the public website since October.
  if (world.liveSales) {
    const nowAt = world.clock.date().getTime();
    const today = [["fieldnote", 3800], ["kestrel", 2400], ["kestrel", 5200], ["paper-wasp", 1900], ["fieldnote", 7600], ["kestrel", 3400], ["moth-press", 4200], ["kestrel", 1800], ["fieldnote", 2600], ["kestrel", 8800], ["paper-wasp", 3100], ["kestrel", 2400], ["fieldnote", 5400], ["kestrel", 3400]];
    const seedDay = async (list, daysBack) => { for (const [i, [shopId, cents]] of list.entries()) await world.liveSales.add({ id: `${shopId}_seed_${daysBack}_${i}`, shopId, at: new Date(nowAt - daysBack * 86_400_000 - (list.length - 1 - i) ** 1.7 * 6 * 60_000 - 90_000).toISOString(), cents, currency: "CAD" }); };
    await seedDay(today, 0);
    await seedDay(today.slice(4), 7);
    await world.liveSales.add({ id: "test-goods_seed", shopId: "test-goods", at: new Date(nowAt - 47 * 60_000).toISOString(), cents: 2900, currency: "CAD", practice: true });
    const ways = ["google", "google", "instagram", "typed", "invite", "google", "link", "typed", "instagram", "search"];
    for (let back = 80; back >= 0; back -= 1) for (let i = 0; i < 6 + (80 - back) / 6 + (back % 7 < 2 ? 5 : 0); i += 1) await world.siteVisits.add(new Date(nowAt - back * 86_400_000).toISOString().slice(0, 10), ways[(i * 3 + back) % ways.length]);
  }
  // The designs two of them had before. Their pictures are drawn from the starter: nothing here opens a real website.
  const looks = (...list) => { const [now, ...past] = list.map(([days, starter, style]) => ({ id: daysAgoIso(days).replace(/\D/g, "").slice(0, 14), at: daysAgoIso(days), website: { starter, style } })); return { ...now, sign: "", past }; };
  if (await world.registry.getShop("kestrel")) await world.registry.updateShop("kestrel", { sitePictures: looks([2, "juniper-slow-season", "night"], [23, "juniper-slow-season", "ochre"], [51, "juniper-catalogue", "acid"], [80, "aurel-editorial", "sand"]) });
  if (await world.registry.getShop("fieldnote")) await world.registry.updateShop("fieldnote", { sitePictures: looks([12, "juniper-catalogue", "acid"], [54, "starter-warehouse", "signal"]) });
  // The pictures themselves, for the emails that carry a shop's own website (control-room/letters.js).
  for (const [shopId, file] of [["kestrel", "juniper-slow-season-night"], ["fieldnote", "juniper-catalogue-acid"]]) {
    const row = await world.registry.getShop(shopId);
    const src = `data:image/webp;base64,${(await readFile(new URL(`../apps/shop/public/starters/thumbs/${file}.webp`, import.meta.url))).toString("base64")}`;
    if (row) for (const [id, picture] of [[row.sitePictures.id, { home: src }], [`${row.sitePictures.id}-small`, { src }]]) await world.registry.savePicture(shopId, id, picture);
  }

  // Selling away from the website: Kestrel sent three payment links (two paid, one still unpaid after five days) and rang up two checkouts on
  // the fair till, one by a fair helper.
  for (const [i, [days, total, paid]] of [[20, 45, true], [6, 28.5, true], [5, 60, false]].entries()) {
    await world.shopData.set("kestrel", `orders/link-${i}`, { source: "payment_link", total, createdAt: daysAgo(days), ...(paid ? { status: "paid", paymentStatus: "paid", paidAt: daysAgo(days) } : { status: "pending_payment", paymentStatus: "unpaid" }) });
  }
  const fairDay = daysAgo(12).slice(0, 10);
  await world.stockroomData.set("kestrel", "settings/catalog", { data: JSON.stringify({ birdsong: { title: "Birdsong" } }), ts: 1 });
  await world.stockroomData.set("kestrel", "books/birdsong/data/hist", { data: JSON.stringify([
    { num: "POS-101", chan: "Book Fair", qty: 2, price: 22, date: fairDay },
    { num: "FH-7", chan: "Book Fair", qty: 1, price: 22, date: fairDay },
  ]), ts: 1 });
  await world.stockroomData.set("kestrel", "fairSales/FH-7", { by: "sam@example.com", at: daysAgo(12), lines: [{ bookId: "birdsong", qty: 1 }] });

  // Costs: what each shop used so far this month (services/usage/meters.js writes these on the server).
  const thisMonth = world.clock.date().toISOString().slice(0, 7);
  for (const [shopId, reads, work, egressGb, storageGb, emails] of [["fieldnote", 1_410_000, 9_800, 6.4, 4.2, 612], ["kestrel", 902_000, 6_100, 3.1, 2.8, 344], ["lantern-zines", 604_000, 3_900, 2.2, 1.9, 96], ["moth-press", 188_000, 1_200, 0.7, 0.6, 21], ["paper-wasp", 96_000, 700, 0.3, 0.4, 8]]) {
    if (!(await world.registry.getShop(shopId))) continue;
    await world.registry.updateShop(shopId, { shared: true });
    await world.usageMeters.set(shopId, thisMonth, { invocations: Math.round(reads / 9), computeGbSeconds: work, egressGb, storageGb, emails, reads, writes: Math.round(reads / 14), deletes: 900, firestoreGb: storageGb / 20, updatedAt: daysAgo(0.3) });
  }

  // The week's emails, so Behind the scenes > Emails has something to say: Kestrel's stopped newsletter had some come back.
  for (const [shopId, sent, back, spam] of [["kestrel", 292, 12, 1], ["fieldnote", 148, 1, 0], ["lantern-zines", 23, 0, 0], ["moth-press", 6, 0, 0]]) world.shopMail.set(shopId, { sent, back, spam });

  // Behind the scenes: the last 30 days as the health checks would have written them (control-room/thirtyDays.js), and
  // the updates that went out (services/release-runner/shared.js): the newest is on the test shops, one step ahead.
  const dayOf = (days) => dayKey(new Date(world.clock.ms() - days * 86_400_000));
  const troubled = { 0: { websites: ["lantern-zines"] }, 1: { emails: ["kestrel"] }, 6: { checkout: ["kestrel"] }, 13: { websites: ["fieldnote"], addresses: ["fieldnote"] }, 19: { backups: ["driftwood"], jobs: ["nightly-backups"] }, 24: { jobs: ["search-watch"] } };
  await world.platformState.set("thirtyDays", { days: Object.fromEntries(Array.from({ length: 28 }, (_, i) => [dayOf(27 - i), { websites: [], checkout: [], emails: [], backups: [], jobs: [], addresses: [], ...troubled[27 - i] }])) });
  // Speed on phones and This morning: Kestrel's home page is slow because of three big photos, Driftwood has emails that
  // wouldn't go, and Lantern sold every day or two until nine days ago. The look itself is the job's own (morning.js).
  const photo = (title, bytes, tint) => ({ title, bytes, url: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 62"><rect width="44" height="62" fill="${tint}"/></svg>`)}` });
  const timed = { kestrel: [5.8, [photo("The Quiet Field", 8_200_000, "#e86a4f"), photo("Night Buses", 6_400_000, "#23222b"), photo("Last Tram", 5_900_000, "#d9a441")]], driftwood: [2.4], fieldnote: [2.2], "lantern-zines": [2.1], "moth-press": [3.1] };
  await world.platformState.set("phoneSpeed", { at: daysAgo(0.2), shops: Object.fromEntries(Object.entries(timed).map(([shopId, [seconds, photos = []]]) => [shopId, { site: `https://${shopId}.example`, at: daysAgo(0.2), seconds, weight: 2_100_000, photos }])) });
  for (const [i, kind] of ["orderConfirmed", "orderConfirmed", "shipped"].entries()) await world.shopData.set("driftwood", `emailOutbox/walk-stuck-${i}`, { status: i ? "failed" : "pending", kind, attempts: i ? 8 : 5, createdAt: daysAgo(0.7 - i * 0.05), lastError: "The mailbox didn't answer." });
  for (const [shopId, days] of [["lantern-zines", 9], ["kestrel", 0.02], ["moth-press", 0.3], ["fieldnote", 1], ["driftwood", 1.2]]) {
    await world.shopData.set(shopId, `orders/walk-last-${shopId}`, { paymentStatus: "paid", createdAt: daysAgo(days), total: 24 });
    await world.shopData.set(shopId, "emailLog/walk-last", { status: "sent", at: daysAgo(days) });
  }
  const lantern = await world.registry.getShop("lantern-zines");
  await world.registry.updateShop("lantern-zines", { sales: { at: daysAgo(0.5), fair: {}, firstOrderOn: null, ...lantern.sales, days: Object.fromEntries([9, 10, 12, 13, 15, 16, 18, 20].map((n) => [dayOf(n), { orders: 1, cents: 2400 }])) } });
  for (const [i, row] of (await world.registry.listShops()).entries()) {
    const at = daysAgo(0.3 - i * 0.002);
    await world.registry.updateShop(row.shopId, { health: { ...(row.health ?? {}), checks: { ...(row.health?.checks ?? {}), backup: { ok: true, memo: { shopAt: at, stockroomAt: at } } } } });
  }
  // The week: Fieldnote passes its 100th order last week and Moth Press has its first sale, for a card each. News sent before, with
  // who saw it, for Sent to shops.
  const lastWeek = Array.from({ length: 14 }, (_, n) => dayOf(n)).filter((d) => { const today = Date.parse(`${dayOf(0)}T00:00:00Z`); const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * 86_400_000; const at = Date.parse(`${d}T00:00:00Z`); return at < monday && at >= monday - 7 * 86_400_000; });
  const fieldnote = await world.registry.getShop("fieldnote");
  if (fieldnote?.sales && lastWeek.length) {
    const total = Object.entries(fieldnote.sales.days).reduce((sum, [d, { orders }]) => sum + (d < lastWeek[0] ? orders : 0), 0);
    await world.registry.updateShop("fieldnote", { sales: { ...fieldnote.sales, earlier: Math.max(0, 99 - total) } });
    const moth = await world.registry.getShop("moth-press");
    await world.registry.updateShop("moth-press", { sales: { at: daysAgo(0.3), fair: {}, earlier: 0, ...moth.sales, firstOrderOn: lastWeek[1] ?? lastWeek[0], days: { ...moth.sales?.days, [lastWeek[1] ?? lastWeek[0]]: { orders: 1, cents: 4200 } } } });
  }
  const sent = async (id, days, card, words, seen, pressed) => {
    await world.pressMessageStore.set(id, { id, words, level: "info", audience: { all: true }, startsAt: daysAgo(days), endsAt: daysAgo(days - 7), by: "admin@example.com", reason: "", createdAt: daysAgo(days), endedAt: null, emailed: {}, card: { kind: "news", ...card } });
    for (const [i, shopId] of seen.entries()) await world.shopData.set(shopId, "adminSecrets/colophonNews", { ...(world.doc(shopId, "adminSecrets/colophonNews") ?? {}), seen: { ...world.doc(shopId, "adminSecrets/colophonNews")?.seen, [id]: daysAgo(days - 1) }, pressed: { ...world.doc(shopId, "adminSecrets/colophonNews")?.pressed, ...(i < pressed ? { [id]: daysAgo(days - 1) } : {}) } });
  };
  const art = (id) => { const found = NEWS_ART.find((a) => a.id === id); return { picture: found.src, tint: found.tint }; };
  await sent("msg-walk-deposits", 9, { title: "Bookings can take a deposit", ...art("calendar"), button: { words: "Try it", tab: "bookings" } }, "Ask for part of the price when someone books. It’s in Bookings, under each service.", ["kestrel", "fieldnote", "lantern-zines", "driftwood"], 2);
  await sent("msg-walk-emails", 21, { title: "Quieter emails to shoppers", ...art("parcel") }, "Parcels that go out together now send one email, not one each.", ["kestrel", "fieldnote", "moth-press"], 0);
  await seedLetters(world, { daysAgo, dayOf });
  await seedMarketing(world, { daysAgo, dayOf });
  await seedReportsAndDisputes(world, { daysAgo });
  // What shops wish for (control-room/ideas.js), and work planned for next week (control-room/plannedWork.js).
  const asked = (days, ...ids) => ids.map((shopId, i) => ({ who: shopId, shopId, ticketId: null, at: daysAgo(days - i * 3), toldAt: null }));
  for (const [i, [title, note, state, asks]] of [
    ["Gift wrapping at checkout", "A tick box with a price, and a line for the card.", "next", asked(40, "kestrel", "fieldnote", "moth-press", "lantern-zines")],
    ["Print price tags for a fair", "", "thinking", asked(22, "moth-press", "driftwood")],
    ["Let shoppers save a wish list", "", "thinking", asked(12, "fieldnote")],
    ["Sell gift cards", "", "here", asked(70, "kestrel", "driftwood", "fieldnote")],
    ["A phone app for the stockroom", "The website already works like one on a phone.", "no", asked(55, "lantern-zines")],
  ].entries()) await world.ideaStore.create(`walk-idea-${i + 1}`, { id: `walk-idea-${i + 1}`, title, note, state, at: daysAgo(75 - i), by: "admin@example.com", stateAt: daysAgo(6), asks });
  // What owners looked for in Help, what didn't help, and one page already written (control-room/helpPages.js).
  const looked = (days, ...ids) => Object.fromEntries(ids.map((shopId, i) => [shopId, daysAgo(days + i * 2)]));
  for (const [i, [words, shops]] of [["gift wrap", looked(1, "kestrel", "fieldnote", "moth-press", "lantern-zines")], ["change my email", looked(3, "driftwood", "fieldnote")], ["afterpay", looked(9, "moth-press")]].entries())
    await world.helpStores.looks.create(`walk-look-${i + 1}`, { id: `walk-look-${i + 1}`, words, shops, lastAt: Object.values(shops)[0], doneAt: null, pageId: null });
  const votes = (days, no, yes) => Object.fromEntries([...Array(no + yes)].map((_, i) => [`walk-shop-${i}`, { helped: i >= no, at: daysAgo(days + i) }]));
  await world.helpStores.votes.create("own-address", { id: "own-address", shops: votes(2, 3, 6) });
  await world.helpStores.votes.create("page-walk-1", { id: "page-walk-1", shops: votes(1, 1, 7) });
  await world.helpStores.pages.create("walk-1", { id: "walk-1", about: null, question: "Can I print a price list for a fair?", answer: "Yes. It prints on one page, with a code people can scan to pay.\n\n1. Open Products and press More.\n2. Pick Print a price list.", questionFr: "", answerFr: "", place: "catalog",
    also: ["price list"], asked: [{ shopId: "moth-press", at: daysAgo(30), toldAt: daysAgo(20) }], on: true, at: daysAgo(21), by: "admin@example.com", changedAt: daysAgo(21) });
  // What Colophon itself costs (control-room/books.js).
  for (const [i, [what, kind, cents, days, every, until]] of [
    ["Google Workspace", "tools", 1010, 160, "month"], ["Claude", "tools", 2800, 128, "month"], ["colophon.example, the domain", "hosting", 2400, 330, "year"],
    ["Business insurance", "papers", 18500, 318, "year"], ["Registering the business name", "papers", 6000, 190, ""], ["A drawing for the home page", "people", 12000, 74, ""], ["A spare design tool", "tools", 1500, 150, "month", 60],
  ].entries()) await world.costStore.create(`walk-cost-${i + 1}`, { id: `walk-cost-${i + 1}`, what, kind, other: "", cents, on: dayOf(days), every: every || null, until: until ? dayOf(until) : null, note: "", at: daysAgo(days), by: "admin@example.com" });
  const work = new Date(Date.parse(daysAgo(-5))); work.setUTCHours(11, 0, 0, 0);
  await world.plannedWork.save(admin(), { what: "admin", startsAt: work.toISOString(), minutes: 60 });
  // Your own dates (control-room/ahead.js): one with no day, on Today's list now, and three to come.
  await world.platformState.set("own-dates", { dates: [["any", "Call the printer about the new boxes", "", null, ""], ["salestax", "File the sales tax return", "Everything it needs is in Money, Sales tax.", 5, "quarter"], ["fair", "Makers’ fair, a table for Colophon", "Bring the QR cards.", 19, ""], ["insurance", "Renew the business insurance", "", 46, "year"]]
    .map(([id, title, note, ahead, every]) => ({ id: `walk-${id}`, title, note, on: ahead === null ? "" : dayOf(-ahead), every, savedAt: daysAgo(8), by: "admin@example.com" })) });
  await world.morning.run();
  // On your phone: one phone, and two troubles that were put right (services/ownerAlerts).
  await world.platformState.set("ownerAlerts", { phones: [{ id: "walk-phone", label: "iPhone", email: "admin@example.com", addedAt: daysAgo(12), endpoint: "https://web.push.apple.com/walk", keys: {} }] });
  await world.platformState.set("ownerAlertsLog", { open: {}, past: [{ kind: "website", name: "Kestrel Books", at: daysAgo(1), minutes: 24 }, { kind: "checkout", name: "Moth Press", at: daysAgo(6), minutes: 16 }] });
  const runs = [
    [16, "1.2.118-g41b7d02e9a51", true, [["fair-mode", "Fair mode works with no signal"]]],
    [9, "1.2.131-g7c0e55b1d3f8", true, [["gift-notes", "Shoppers can add a gift note"], ["fair-mode", "Fair mode works with no signal"]]],
    [0.4, "1.2.146-g9ad3f1c02b67", false, [["home-list", "Home opens on one list of what to do"], ["ask-helper", "Ask for something in your own words"], ["faster-photos", "Product photos load faster"], ["tax-spacing", "Sales tax cards are evenly spaced"], ["gift-notes", "Shoppers can add a gift note"], ["fair-mode", "Fair mode works with no signal"]]],
  ];
  for (const [i, [days, version, toShops, notes]] of runs.entries()) await world.registry.recordRelease({
    kind: "shared-release", version, runId: `walk-run-${i}`, startedAt: daysAgo(days), finishedAt: new Date(Date.parse(daysAgo(days)) + 26 * 60_000).toISOString(), ok: true,
    notes: notes.map(([id, title], n) => ({ id, title, date: dayOf(days + n) })),
    projects: [{ projectId: "lmb-test-shop", status: "shipped", pages: { done: ["test-shop", "test-goods"], failed: [] } }, ...(toShops ? [{ projectId: "demo-shops", status: "shipped", pages: { done: ["kestrel", "fieldnote", "moth-press"], failed: [] } }] : [])],
  });

  // What went wrong lately, for the Errors page: two still open, one marked fixed, and two things in shops.
  const broke = async (list, { method, path, words, at, shopId = null, state = null, provider = null, day = 1 }) => {
    const error = Object.assign(new Error(words), { stack: `Error: ${words}\n    at ${at[0]}\n    at ${at[1]}`, ...(provider ? { fromProvider: provider } : {}) });
    let id = null;
    for (const [i, days] of [...list].sort((a, b) => b - a).entries()) id = await createErrorBook({ store: world.errorStore, now: () => new Date(daysAgo(days)) }).record({ method, path, error, shopId: Array.isArray(shopId) ? shopId[i % shopId.length] : shopId, code: `${String(day).padStart(2, "0")}${String(i).padStart(2, "0")}9a2b` });
    if (state === "fixed") await world.errorStore.update(id, (was) => ({ ...was, state: "fixed", fixedAt: daysAgo(1), fixedBy: "admin@example.com" }));
  };
  await broke([0.05, 0.1, 1.2, 1.4, 3, 4.1], { day: 1, method: "POST", path: "/api/shop-billing/invoices", words: "The bill list didn’t answer in time", at: ["recentBills (/app/services/billing/billing.js:412:11)", "run (/app/accounts/shopBillingDoor.js:131:20)"], shopId: ["kestrel", "moth-press"], provider: "stripe" });
  await broke([6], { day: 2, method: "POST", path: "/api/signup/address", words: "The address check gave no answer", at: ["checkWebAddress (/app/signup/signup.js:210:9)", "handle (/app/signup/api.js:158:22)"] });
  await broke([5, 5.2, 8], { day: 3, method: "GET", path: "/api/control/income", words: "Cannot read the month of an empty list", at: ["incomeMonths (/app/control-room/incomeHistory.js:88:14)", "read (/app/control-room/incomeHistory.js:140:5)"], state: "fixed" });
  world.shopErrors.set("kestrel", [{ app: "website", rows: [{ kind: "section", message: "The gallery section had no pictures to show", lastPath: "/", count: 7, lastSeenAt: daysAgo(0.6), section: "gallery", stack: "" }] }]);
  world.shopErrors.set("fieldnote", [{ app: "website", rows: [{ kind: "section", message: "The gallery section had no pictures to show", lastPath: "/about", count: 2, lastSeenAt: daysAgo(1.1), section: "gallery", stack: "" }] }, { app: "stockroom", rows: [{ kind: "error", message: "The label printer didn’t answer", tab: "Orders", ts: Date.parse(daysAgo(2)), stack: "" }] }]);

  // Two presses still in setup mode, through the front door's own calls, for the Setting up page.
  for (const [owner, answers] of SETUP_PRESSES) {
    const made = await world.ask(owner, "POST", "/api/press", {});
    if (made.status !== 200) throw new Error(`the walkthrough couldn't start a press in setup: ${made.body?.message}`);
    const saved = await world.ask(owner, "POST", "/api/press/setup", { pressId: made.body.press.pressId, ...answers });
    if (saved.status !== 200) throw new Error(`the walkthrough couldn't save a press's setup: ${saved.body?.message}`);
  }
  await seedAutopilot(world, { daysAgo });
  return world;
}

/** Presses that signed up and are still getting ready (front door, plan 18.4-18.6). */
export const SETUP_PRESSES = Object.freeze([
  [person("uid-wren", "wren@example.com", "Wren Ash"), { pressName: "Wren & Ash", country: "CA", plan: "both", sells: "books", look: "market-stall", adminLook: "desk", moving: "yes" }],
  [person("uid-ivy", "ivy@example.com", "Ivy Moss"), { plan: "shop", look: "index" }],
]);

/** Marketing (control-room/marketing.js): four campaigns and the shops they brought, one shop's story, and people to reach. */
async function seedMarketing(world, { daysAgo, dayOf }) {
  const { campaigns, stories, reach } = world.marketingStores;
  const by = "admin@example.com";
  const put = async (id, began, presses, row) => {
    const days = Object.fromEntries(presses.map((n, i) => [dayOf(began - i), n]));
    await campaigns.create(id, { id, line: "Pick a website, add what you sell and open. Free for 14 days, no card needed.", until: null, limitCents: 0, spent: [], perDayCents: 0, perDaySince: null, state: "running", toldAt: null, placeOther: "", createdAt: daysAgo(began), by, ...row, days });
    for (const [day, n] of Object.entries(days)) for (let i = 0; i < n; i += 1) await world.siteVisits.add(day, "campaign");
  };
  await put("potters", 18, [4, 9, 14, 11, 8, 12, 16, 10, 7, 9, 13, 11, 8, 6, 9, 12, 10, 7, 5], { title: "Potters on Instagram", place: "instagram", audience: "makers", starter: "juniper-slow-season", style: "sage", headline: "A shop for what you make, open today", limitCents: 15000, perDayCents: 500, perDaySince: dayOf(18) });
  await put("market", 26, [21, 13, 4, 2, 0, 1, 6, 9, 3], { title: "The makers’ market flyer", place: "flyer", audience: "home", starter: "starter-commission", style: "walnut", headline: "Sell between markets, too", trialDays: 60, trialLog: [{ at: daysAgo(26), days: 60 }], spent: [{ id: "flyers", cents: 3800, on: dayOf(27) }] });
  await put("newsletter", 9, [31, 12, 5, 2, 1], { title: "The Tuesday craft newsletter", place: "newsletter", audience: "art", starter: "starter-gallery", style: "linen", headline: "A shop for your prints, open today", spent: [{ id: "letter", cents: 6000, on: dayOf(9) }] });
  await put("summer-fair", 78, [8, 5, 2], { title: "Summer fair cards", place: "market", audience: "clothes", starter: "aurel-editorial", style: "sand", headline: "A shop for your clothes, open today", state: "stopped", spent: [{ id: "cards", cents: 2400, on: dayOf(78) }] });
  // Who came by them. Their sign-ups say which one, as the join page writes it.
  const go = { kestrel: { go: "market" }, "paper-wasp": { go: "market", ownerEmail: "wes@example.com", ownerName: "Wes Vesper" } };
  for (const row of await world.stores.signups.list()) if (go[row.shopId]) await world.stores.signups.set(row.shopId, { ...row, ...go[row.shopId] });
  for (const [id, story] of [
    ["kestrel", { state: "yes", askedAt: daysAgo(12), answeredAt: daysAgo(9), words: "I opened on a Sunday and sold out of the first batch by Wednesday.", person: "Kit", place: "Halifax", onSite: true }],
    ["fieldnote", { state: "asked", askedAt: daysAgo(3), answeredAt: null, words: "", person: "", place: "", onSite: false }],
  ]) if (await world.registry.getShop(id)) await stories.create(id, { id, key: id === "kestrel" ? "a".repeat(32) : "b".repeat(32), ...story });
  for (const [i, [kind, name, note, step, remind, campaign]] of [
    ["newsletter", "The Studio Letter", "Goes to 4,000 makers on Fridays. Ask what a line costs.", "write", null, null],
    ["podcast", "Kiln Talk", "They read out one small shop each week.", "write", 6, null],
    ["market", "Winter Makers’ Market", "Asked for a table and cards in the bags.", "written", 0, null],
    ["teacher", "Night school pottery class", "Sent the page, no answer yet.", "written", 4, null],
    ["creator", "A weaver with a following", "Will show how she set up her shop.", "yes", null, "potters"],
    ["market", "The makers’ market", "Has flyers by the till.", "brought", null, "market"],
  ].entries()) await reach.create(`walkreach${i}`, { id: `walkreach${i}`, kind, kindOther: "", name, note, step, remindOn: remind === null ? null : dayOf(-remind), campaign, savedAt: daysAgo(i + 1), by });
}

/** Reports about a shop (control-room/reports.js) and payments banks took back (control-room/disputes.js). */
async function seedReportsAndDisputes(world, { daysAgo }) {
  const report = { other: "", page: "", name: "", lang: "en", decision: "", decided: null, history: [] };
  for (const row of [
    { id: "walk-copied", kind: "copied", shop: "kestrelbooks.example", shopId: "kestrel", page: "https://kestrelbooks.example/books/tide-tables", words: "The cover of Tide Tables is my linocut. I made it in 2023 and nobody asked me. It's on my own website with the date.", name: "Noor Haddad", email: "noor@example.com", at: daysAgo(1), state: "asked", history: [{ at: daysAgo(0.6), by: "admin@example.com", what: "asked" }] },
    { id: "walk-order", kind: "order", shop: "moth-press.web.app", shopId: "moth-press", words: "I paid for two notebooks five weeks ago and nothing came. I wrote to them twice. Order 1042.", name: "Theo", email: "theo@example.com", at: daysAgo(48), state: "closed", decision: "fixed", decided: { at: daysAgo(44), by: "admin@example.com", words: "We spoke to Moth Press, and it has sent your notebooks again.", told: true } },
  ]) await world.reportStore.create(row.id, { ...report, ...row });
  // The product that report is about and the one the weekly look found, and two taken down before (takeDowns.js).
  await world.shopData.set("kestrel", "books/tide-tables", { title: "Tide Tables", slug: "tide-tables", status: "published", retailPrice: 24, description: "A year of tides, printed in two colours, with a linocut cover." });
  await world.shopData.set("kestrel", "books/walk-replica", { title: "Replica letterpress poster", slug: "replica-letterpress-poster", status: "published", retailPrice: 35, description: "A replica of a 1920s poster, printed on our own press from new type." });
  await world.shopData.set("kestrel", "books/walk-knife", { title: "Bookbinder’s switchblade", slug: "bookbinders-switchblade", status: "archived", retailPrice: 48 });
  const by = "admin@example.com";
  const down = { address: null, photo: null, was: "published", state: "down", by, turn: 1, ticketId: null, reportId: null, again: null, back: null };
  const [talk] = (await world.supportStore.list({ limit: 50 })).filter((ticket) => ticket.shopId === "kestrel");
  for (const row of [
    { shopId: "kestrel", productId: "walk-knife", title: "Bookbinder’s switchblade", reason: "banned", why: "Switchblades can’t be sold on Colophon. Our terms list what can’t.", at: daysAgo(2), ticketId: talk?.id ?? null, history: [{ at: daysAgo(2), by, what: "down" }] },
    { shopId: "fieldnote", productId: "walk-map", title: "Hand-drawn city map", reason: "copied", why: "Somebody told us this is their work, and that you don’t have their permission to sell it.", at: daysAgo(31), state: "back", back: { at: daysAgo(27), by, onSale: true }, history: [{ at: daysAgo(31), by, what: "down" }, { at: daysAgo(27), by, what: "back" }] },
  ]) await world.takeDownStore.create(takeDownId(row.shopId, row.productId), { id: takeDownId(row.shopId, row.productId), ...down, ...row });
  await world.shopData.set("kestrel", "platform/takenDown", { items: { "walk-knife": { at: daysAgo(2), why: "Switchblades can’t be sold on Colophon. Our terms list what can’t." } } });
  // Two people waiting for an answer about their details, and one answered (privacyDesk.js).
  const asked = (days) => { const askedOn = daysAgo(days).slice(0, 10); return { askedOn, dueOn: dueAfter(askedOn), savedAt: daysAgo(days) }; };
  for (const row of [
    { id: "walkprivacy1", email: "wes@example.com", name: "Wes Vesper", what: "copy", how: "account", note: "Could you send me everything you have on me? I’m tidying up my accounts.", ...asked(26) },
    { id: "walkprivacy2", email: "comics@example.com", name: "Marco", what: "delete", how: "email", note: "Please take me off your list and delete my details.", ...asked(9) },
    { id: "walkprivacy4", email: "ana@example.com", name: "", what: "stop", how: "email", note: "", ...asked(3) },
    { id: "walkprivacy3", email: "theo@example.com", name: "Theo", what: "shopper", how: "email", shopId: "moth-press", ...asked(70), state: "done", answer: { at: daysAgo(66), by, words: "You bought from Moth Press, and it decides what is kept about its shoppers. We’ve passed your request on to it.", told: true } },
  ]) await world.privacyStore.create(row.id, { other: "", note: "", shopId: null, state: "open", copiedAt: null, erased: null, answer: null, history: [{ at: row.savedAt, by, what: "came" }], ...row });
  const bank = (shopId, id, cents, reason, state, opened, due, closed = null) => ({ id: `${shopId}_${id}`, shopId, cents, currency: "CAD", reason, state, asking: false, openedAt: daysAgo(opened), dueAt: due === null ? null : daysAgo(-due), closedAt: closed === null ? null : daysAgo(closed), newsAt: daysAgo(closed ?? opened) });
  for (const row of [
    bank("kestrel", "dp_walk1", 6400, "product_not_received", "answer", 4, 11), bank("fieldnote", "dp_walk2", 2850, "fraudulent", "waiting", 16, null),
    bank("kestrel", "dp_walk3", 3900, "fraudulent", "lost", 61, null, 22), bank("fieldnote", "dp_walk4", 4200, "product_not_received", "won", 74, null, 30), bank("lantern-zines", "dp_walk5", 1800, "duplicate", "won", 82, null, 51),
  ]) await world.disputeStore.create(row.id, row);
}

/** Emails to shops (control-room/letters.js): one waiting, one half written, and two sent with who pressed them. */
async function seedLetters(world, { daysAgo, dayOf }) {
  await world.platformState.set("mailingAddress", { text: "PO Box 12, Practiceville", at: daysAgo(30), by: "admin@example.com" });
  const every = (await world.registry.listShops()).filter((row) => row.status === "live" && !row.testShop && row.ownerEmail).map((row) => row.shopId);
  const base = { line: "", fr: null, who: { groups: ["every"], shopIds: [] }, when: { now: true }, byEmail: true, onHome: true, list: [], usedBefore: [], to: {}, pressed: {}, by: "admin@example.com" };
  const tile = (title, art, tint) => ({ id: "top", kind: "tile", title, art, tint });
  const words = (text) => ({ id: "words", kind: "words", text });
  const go = (label, to) => ({ id: "go", kind: "button", words: label, to });
  // Three shops said yes to news, one stopped it; the rest haven't said (accounts/news.js).
  for (const [i, shopId] of every.entries()) {
    const { ownerEmail } = await world.registry.getShop(shopId);
    if (i < 3) await world.registry.updateShop(shopId, { newsAskedAt: daysAgo(20 - i * 4), newsAskedBy: ownerEmail, newsAskedHow: "account" });
    if (i === 4) await world.registry.updateShop(shopId, { newsStoppedAt: daysAgo(9) });
  }
  const put = (id, row) => world.letterStore.create(id, { id, ...base, createdAt: daysAgo(3), savedAt: daysAgo(1), ...row });
  const gone = (days, shops, pressed) => ({ list: shops, to: Object.fromEntries(shops.map((shopId, i) => [shopId, { key: `${days}${i}`.padStart(16, "0"), tries: 1, at: daysAgo(days - i * 0.0002) }])), pressed: Object.fromEntries(shops.slice(0, pressed).map((shopId, i) => [shopId, daysAgo(days - (i < pressed - 1 ? 0.02 : 1.3) - i * 0.004)])), state: "sent", approvedAt: daysAgo(days), finishedAt: daysAgo(days) });
  await put("walkgiftcard", { start: "new", subject: "Send a gift card by email, on the day", line: "New in your shop, and it takes a minute to try.", blocks: [tile("Send a gift card by email", "gift", "sky"), words("Hello {name},\n\nYour customers can now pick the day a gift card arrives. They write a note, and it lands in the inbox that morning."), go("Try it in your shop", "giftCards"), { id: "own", kind: "numbers", month: "last" }], when: { day: dayOf(-5), time: "09:00" }, list: every, state: "waiting", approvedAt: daysAgo(0.2) });
  await put("walkbusyweek", { start: "tip", subject: "Ready for a busy week?", blocks: [tile("Ready for a busy week?", "calendar", "lilac"), words("Hello {name},\n\nThree small things to do before the rush.")], state: "draft", savedAt: daysAgo(1.1) });
  await put("walkdeposits", { start: "new", subject: "Ask for part of the price when someone books", blocks: [tile("Bookings can take a deposit", "calendar", "sky"), words("Hello {name},\n\nAsk for part of the price when someone books. It’s in Bookings, under each service."), go("Try it", "discounts")], ...gone(6, every.slice(0, 5), 3) });
  await put("walkmonthago", { start: "month", subject: "Your month", month: dayOf(40).slice(0, 7), onHome: false, blocks: [{ id: "numbers", kind: "numbers", month: "last" }, words("Hello {name},\n\nTwo things are new in your shop this month."), go("See your month", "analytics")], ...gone(23, every, Math.max(1, every.length - 2)) });
  const said = (i, words = "") => ({ ask: { i, words, at: daysAgo(3.8) } });
  await put("walkquestion", { start: "new", subject: "One quick question", onHome: false, blocks: [tile("What should we build next?", "chat", "lilac"), words("Hello {name},\n\nYou know best what would help {shop}."), { id: "ask", kind: "ask", text: "What would help you most?", answers: ["Selling in person", "Better emails", "Quicker posting"] }],
    ...gone(4, every.slice(0, 6), 4), answers: Object.fromEntries(every.slice(0, 4).map((shopId, i) => [shopId, said([0, 0, 2, 0][i], ["We do four fairs a year, and the till is the hard part.", "", "Labels take me an hour every Friday.", ""][i])])) });
  await put("walkhello001", { start: "new", subject: "How are your first weeks going?", auto: { when: "opened", days: 14, since: daysAgo(30) }, onHome: false, blocks: [tile("Two weeks open", "store", "mint"), words("Hello {name},\n\n{shop} has been open for two weeks. How is it going? Press reply, it comes to me.")], ...gone(5, every.slice(2, 4), 0), state: "auto", finishedAt: null });
  await put("walkthanks01", { start: "new", subject: "Thank you for waiting", auto: { when: "waiting", days: 2 }, who: { groups: ["waiting"], shopIds: [] }, onHome: false, blocks: [tile("You’re in line", "letter", "sky"), words("Hello,\n\nThank you for asking about Colophon. We write to you the moment your place comes up.")], state: "draft" });
}

/** Two weeks of Autopilot (control-room/autopilot.js): what it did, one thing it couldn't settle, and a look at today. */
async function seedAutopilot(world, { daysAgo }) {
  await world.autopilot.run();
  const did = (n, job, title, said, more = {}) => ({ id: `${job}.${String(n).padStart(24, "0")}`, job, key: `walk-${n}`, shopId: null, name: null, title, words: "", state: "done", said, by: "autopilot", tries: 1, at: daysAgo(more.days), firstAt: daysAgo(more.days), startedAt: daysAgo(more.days), doneAt: daysAgo(more.days), ...more.row });
  const rows = [
    did(1, "jobs-again", "Nightly backups of every shop and the stockroom", "Done again, and it went well this time.", { days: 0.2 }),
    did(2, "errors-tidy", "The card company took too long to answer", "Marked fixed.", { days: 0.4 }),
    did(3, "repairs-again", "Kestrel Books", "Fixed, and it passes its checks again.", { days: 1.1, row: { shopId: "kestrel" } }),
    did(4, "questions-close", "Can I print my own labels?", "Closed.", { days: 1.3, row: { shopId: "kestrel" } }),
    did(5, "questions-close", "Where do I change my hours?", "Closed.", { days: 1.3, row: { shopId: "lantern-zines" } }),
    did(6, "runs-again", "Your test shops", "Started again.", { days: 2.2 }),
    did(7, "stuck-emails", "Kestrel Books", "2 emails on their way.", { days: 3.1, row: { shopId: "kestrel", by: "admin@example.com" } }),
    did(8, "jobs-again", "See what Google sees", "Done again, and it went well this time.", { days: 4.4 }),
    did(9, "errors-tidy", "A picture was too big to save", "Marked fixed.", { days: 6.4 }),
    did(10, "questions-close", "How do I add a second photo?", "Closed.", { days: 8.3 }),
    did(11, "repairs-again", "Lantern Zines", "Fixed, and it passes its checks again.", { days: 9.2, row: { shopId: "lantern-zines" } }),
    did(12, "jobs-again", "Time shops on a phone", "Done again, and it went well this time.", { days: 11.4 }),
    { ...did(13, "runs-again", "Colophon itself", "It was started again earlier today and stopped again, so this one is for you.", { days: 0.6 }), state: "gave-up", doneAt: null },
  ];
  for (const row of rows) await world.autopilotStore.update(row.id, () => row);
}
