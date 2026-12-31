// What shops get › Features (24 December 2026): which live shops use each feature, so turning one off can say who would
// miss it, and what those shops' customers have running ("14 members pay every month"). Settings, one record of each
// kind and a few counts only: never a customer, a name or a figure of money.
//
// Clients passed in:
//   registry       listShops()
//   shopData       get(shopId, path); find(shopId, collection, { where, limit, select })
//   stockroomData  optional: ready(shopId); get(shopId, path) (the stockroom's own database)
//   installs       optional: listByShop(shopId) (outside apps)
//   helperOn       optional: (shopId) -> whether the shop's owner switched its helper on
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { accountsSummary, channelsSummary } from "./shopFeatures.js";
import { START_DOC } from "./waysBeta.js";
import { PLANS } from "../setup/steps.js";

const SHOPS_AT_ONCE = 8;
const FRESH_MS = 10 * 60_000;
const MAX_COUNTED = 500;
const MAX_PRODUCTS_READ = 40;
const FAIR_CHANNEL = "Book Fair";
/** Features no record says anyone uses: the page asks before turning one off everywhere, without naming shops. */
export const UNSEEN = Object.freeze(["wishlist", "searchcheck", "onesearch", "searchfind", "searchsales", "searchtable", "applog", "sheet", "writeall", "insights", "starterproducts", "openingday", "trywebsites", "newmenus", "newstart", "startsite", "drawings", "firstweek", "cardsmail", "newshipping", "receiptfinder", "invoicelinks"]);

const some = (list) => Array.isArray(list) && list.length > 0;
const parse = (doc) => { try { return JSON.parse(doc?.data ?? "null"); } catch { return null; } };
const said = (v) => String(v ?? "").trim() !== "";
const LIVE_MEMBERS = ["trial", "active", "ending", "pastDue"];

/** What the stockroom holds, from its own records: stops reading products as soon as every answer is known. */
async function stockroomUse(stockroomData, shopId) {
  const used = new Set();
  if (!stockroomData || !(await stockroomData.ready(shopId))) return used;
  const [catalog, orders] = (await Promise.all(["settings/catalog", "settings/supplierOrders"].map((path) => stockroomData.get(shopId, path)))).map(parse);
  if (some(orders?.orders)) used.add("suppliers");
  // The press's own ledger ("_…") first: most costs are there.
  const ids = Object.keys(catalog ?? {}).sort((a, b) => b.startsWith("_") - a.startsWith("_")).slice(0, MAX_PRODUCTS_READ);
  const looks = [["stockists", "stores", some], ["tax", "expenses", some], ["shares", "artistPayouts", some], ["shares", "artistTransfers", some],
    ["invoices", "metadata", (meta) => some(meta?.invoices) || some(meta?.quotes)], ["till", "hist", (rows) => some(rows) && rows.some((r) => r?.chan === FAIR_CHANNEL && !r.voided)]];
  for (const id of ids) {
    const left = looks.filter(([feature]) => !used.has(feature));
    if (!left.length) break;
    const parts = await Promise.all(left.map(([, part]) => stockroomData.get(shopId, `books/${id}/data/${part}`)));
    left.forEach(([feature, , uses], i) => { if (uses(parse(parts[i]))) used.add(feature); });
  }
  return used;
}

/** One shop: the features it uses, and how many people each one has running. */
export async function shopUse(row, { shopData, stockroomData = null, installs = null, helperOn = null, adsOf = null, today }) {
  const id = row.shopId;
  const one = async (collection, where) => (await shopData.find(id, collection, { ...(where ? { where } : {}), limit: 1 })).length > 0;
  const many = async (collection, where) => (await shopData.find(id, collection, { ...(where ? { where } : {}), limit: MAX_COUNTED })).map((d) => d.data);
  const used = new Set(), counts = {};
  const count = (feature, n) => { if (n > 0) { used.add(feature); counts[feature] = n; } };
  const use = (feature, yes) => { if (yes) used.add(feature); };

  if ((PLANS[row.plan] ?? { shop: true }).shop) {
    const [website, emails, start, bookingSettings] = await Promise.all(["settings/website", "settings/notifications", START_DOC, "bookingSettings/main"].map((path) => shopData.get(id, path)));
    const [services, bookings, events, members, gifts, rentals, repeats, cards, discounts, posts, customers, launches, socials, rules, trade] = await Promise.all([
      many("bookingServices"), many("bookings", [["start", ">=", today]]), many("events"), many("memberships"), one("gifts"), many("rentals"), many("repeats"), many("giftCards"), many("discounts"),
      one("pages", [["kind", "==", "post"]]), one("customers"), one("launches"), one("socialPosts"), shopData.get(id, "ruleBook/main"), one("stockists", [["status", "==", "approved"]]),
    ]);
    const [reviews, waiting, campaign, links, readers] = await Promise.all([one("reviews"), one("stockAlerts"), one("campaignLinks"), one("paymentLinks"), one("newsletter")]);
    const ways = start?.ways ?? {};
    const comingUp = bookings.filter((b) => b.status === "confirmed").length;
    use("bookings", row.bookingsBeta === true && (bookingSettings?.live === true || some(services)));
    count("bookings", comingUp);
    use("classes", ways.classes === true || services.some((s) => Number(s?.places) > 1));
    use("events", ways.events === true || some(events));
    use("digital", ways.digital === true);
    use("giving", ways.giving === true || gifts);
    use("memberships", ways.memberships === true);
    count("memberships", members.filter((m) => m.mode !== "test" && LIVE_MEMBERS.includes(m.state)).length);
    use("rentals", ways.rentals === true);
    count("rentals", rentals.filter((r) => r.mode !== "test" && ["paid", "out"].includes(r.status)).length);
    count("repeats", repeats.filter((r) => r.state === "active").length);
    use("giftcards", some(cards));
    count("giftcards", cards.filter((c) => c.isTest !== true && c.enabled !== false && Number(c.balanceMinor) > 0).length);
    use("trade", trade);
    count("wallview", (await shopData.find(id, "books", { where: [["wallView.on", "==", true]], limit: MAX_COUNTED, select: ["wallView.on"] })).length);
    count("shopcard", (await shopData.find(id, "shopCards", { limit: MAX_COUNTED, select: ["at"] })).length);
    use("paylinks", links);
    use("collections", some(website?.collections));
    const design = { ...website?.design, ...website?.design?.storefront };
    use("filters", design.showCatalogControls ?? design.catalogLayoutStyle === "modern");
    use("launches", launches);
    use("reviews", reviews);
    use("blog", posts);
    use("accounts", customers && accountsSummary(website, [], []).open);
    use("questions", some(website?.checkoutQuestions));
    use("pickthree", discounts.some((d) => d.type === "set"));
    use("discounts", discounts.some((d) => d.type !== "set"));
    use("backinstock", waiting);
    use("nearyou", website?.shelf?.on === true);
    use("domains", some(row.domains) && row.domains.some((d) => d && !d.free));
    use("newsletter", readers);
    use("friend", website?.referrals?.on === true);
    use("bringback", ["abandoned_cart", "still_thinking", "missed_you", "first_hello"].some((key) => emails?.[key]?.enabled === true));
    use("points", bookingSettings?.loyalty?.on === true || emails?.birthday_treat?.enabled === true);
    use("countries", website?.extras?.countries === true && Object.values(website.countryPrices ?? {}).some((rule) => rule?.on === true));
    use("languages", website?.extras?.languages === true && Object.values(website.languages ?? {}).includes(true));
    use("reports", website?.extras?.reports === true);
    use("welcome", emails?.welcome_offer?.enabled === true);
    use("linkpage", website?.linkPage?.on === true);
    use("campaign", campaign);
    use("social", socials);
    const channels = channelsSummary(website);
    use("channels", some(channels.added) || some(channels.ads));
    use("rules", Object.values(rules ?? {}).some((rule) => rule?.on === true));
    use("google", said(website?.analytics?.ga4MeasurementId));
    use("texts", bookingSettings?.textReminders === true);
  }
  // An ad costs the shop money until it ends, so each one still open is counted (services/ads keeps them, not the shop).
  if (adsOf) count("ads", (await adsOf(id)).filter((ad) => ad.status !== "ended" || ad.stillRunning).length);
  use("receiptmail", row.receiptMail?.on === true);
  use("bank", row.bankFeed?.on === true);
  const [stock, apps, helper] = await Promise.all([stockroomUse(stockroomData, id), installs ? installs.listByShop(id) : [], helperOn ? helperOn(id) : false]);
  for (const feature of stock) used.add(feature);
  use("apps", apps.some((a) => !a.removedAt && a.status !== "removed"));
  use("helper", helper === true);
  return { used: [...used], counts };
}

export function createFeatureUse({ admins, registry, shopData, stockroomData = null, installs = null, helperOn = null, adsOf = null, now = () => new Date() }) {
  let kept = null;
  return {
    /** { use: { feature: [shopId] }, counts: { feature: { shopId: n } }, unread: [names], unseen }. Ten minutes old at most. */
    async all(claims) {
      const nowMs = now().getTime();
      adminOf(claims, admins, nowMs);
      if (!shopData?.find) throw new ControlError(503, "The control room can't read the shops' own records yet.");
      if (kept && nowMs - kept.atMs < FRESH_MS) return kept.view;
      const rows = (await registry.listShops()).filter((row) => row.status === "live" && row.closing?.stage !== "deleted");
      const view = { use: {}, counts: {}, unread: [], unseen: [...UNSEEN] };
      await eachInTurn(rows, SHOPS_AT_ONCE, async (row) => {
        try {
          const { used, counts } = await shopUse(row, { shopData, stockroomData, installs, helperOn, adsOf, today: new Date(nowMs).toISOString() });
          for (const feature of used) (view.use[feature] ??= []).push(row.shopId);
          for (const [feature, n] of Object.entries(counts)) (view.counts[feature] ??= {})[row.shopId] = n;
        } catch {
          view.unread.push({ shopId: row.shopId, name: row.pressName ?? row.shopId });
        }
      });
      kept = { atMs: nowMs, view };
      return view;
    },
  };
}

//   GET /api/control/features/use: which shops use each feature, for the Features page (read only)
export const featureUseRoutes = (desk) => ({ "GET /api/control/features/use": (claims) => desk.all(claims) });
