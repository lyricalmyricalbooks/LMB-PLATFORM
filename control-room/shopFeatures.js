// What a live press uses of the shop's newer features (control room, a live shop's record; plan Phase 24): newsletters
// it sent (apps/shop functions/newsletterSend.js `newsletterIssues`), the morning emails (Settings › Notifications ›
// Shop alerts: the orders digest and Running low, with what is low now from `systemStatus/lowStockAlerts`), and orders
// shipped in parts or with items added after payment (`partShipments`, `shipsWith`). So when a press writes "my
// newsletter didn't go" or "I never got the low-stock email", the record already says what happened. Read only.
//
// The daily watch (driftWatch.js) also keeps a paused newsletter on the shop's registry row (`newsletterPaused`), so
// Today lists it without reading every shop.
//
// App blocks (phase 4.5): which blocks the shop's apps offer and how many live sections place each.
//
// The blog (plan "Studio to Shopify/Squarespace level", phase 3, 2 December 2026): how many posts are published,
// drafts or dated ahead, the newest published one, how many take comments, and comments waiting or published. So when a
// press writes "my post isn't showing" (a draft, or dated ahead) or "comments don't appear" (waiting for approval), the
// record already says why.
//
// Clients passed in:
//   registry  getShop(shopId)
//   shopData  get(shopId, path); find(shopId, collection, { where, limit }) -> [{ id, data }]
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { PLANS } from "../setup/steps.js";
import { dayKey } from "./incomeHistory.js";

export const MARKETING_TOOLS = Object.freeze(["groups", "reminders", "welcome", "links", "linkpage"]);
/** The places a shop can sell, with where each one's ad code is saved (the shop's admin/channels/placeIds.ts and lib/adPixels.ts; the test holds them together). */
export const CHANNEL_PLACES = Object.freeze([
  ["google", "Google", "googleAdsTag"], ["meta", "Facebook & Instagram", "metaPixelId"], ["pinterest", "Pinterest", "pinterestTagId"], ["tiktok", "TikTok", "tiktokPixelId"],
  ["snapchat", "Snapchat", "snapchatPixelId"], ["reddit", "Reddit", "redditPixelId"], ["microsoft", "Microsoft Bing", "microsoftAdsTag"],
]);
/** Which places the owner added by hand, and which ad companies hear about sales. Names only, never a code. */
export const channelsSummary = (website) => ({
  added: CHANNEL_PLACES.filter(([id]) => typeof website?.channelPlaces?.[id] === "string").map(([, name]) => name),
  ads: CHANNEL_PLACES.filter(([, , field]) => String(website?.analytics?.[field] ?? "").trim()).map(([, name]) => name),
});

const DAY = 86_400_000;
// Visit sources that are AI tools, compared by their letters. The same list as the shop's own Analytics
// (apps/shop/src/app/lib/aiReferrals.ts); the server never imports the shop copy.
const AI_SOURCE = /^(chatgpt(com)?|chatopenaicom|openai|perplexity(ai)?|claude(ai)?|gemini(googlecom)?|copilot(microsoftcom)?)$/;
/** Days of the shop's own visit counters read for the AI visits line. */
export const AI_DAYS = 30;

/** Visits from AI tools in the daily counters (`analytics/<date>.sources`). */
export function aiVisits(days) {
  return days.flatMap((day) => Object.entries(day?.sources ?? {}))
    .filter(([source]) => AI_SOURCE.test(source.toLowerCase().replace(/[^a-z]/g, "")))
    .reduce((sum, [, visits]) => sum + (Number(visits) || 0), 0);
}
/** Orders looked at for parts and added items: the last 90 days. */
export const ORDER_DAYS = 90;
const MAX_ISSUES = 200;
const MAX_ORDERS = 2000;
const SHOWN_ISSUES = 5;
const MAX_POSTS = 500;
const MAX_COMMENTS = 1000;

/** The newsletters, newest first: how many went, the last few with their counts, and any stopped part-way. */
export function newslettersSummary(issues) {
  if (!issues.length) return null;
  const sorted = [...issues].sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
  const pick = (i) => ({
    id: i.id, subject: String(i.subject ?? "").slice(0, 150), status: i.status ?? "?", createdAt: i.createdAt ?? null, finishedAt: i.finishedAt ?? null,
    sent: Number(i.sent) || 0, skipped: Number(i.skipped) || 0, failed: Number(i.failed) || 0, lastError: i.lastError || null,
  });
  const sent = sorted.filter((i) => i.status === "sent");
  return {
    issues: sorted.length,
    sentIssues: sent.length,
    people: sent.reduce((n, i) => n + (Number(i.sent) || 0), 0),
    lastSentAt: sent[0]?.finishedAt ?? null,
    paused: sorted.filter((i) => i.status === "paused").map(pick),
    latest: sorted.slice(0, SHOWN_ISSUES).map(pick),
  };
}

/**
 * The blog: posts are custom pages with `kind: "post"`; a published post dated after today (Toronto) waits for its day.
 * Comments are `comments` records, `pending` until the owner approves them in Reviews › Blog comments.
 */
export function blogSummary(posts, comments, now) {
  if (!posts.length && !comments.length) return null;
  const today = dayKey(now);
  const day = (p) => String(p.publishedOn || p.createdAt || "").slice(0, 10);
  const published = posts.filter((p) => p.status === "published");
  const live = published.filter((p) => day(p) <= today).sort((a, b) => day(b).localeCompare(day(a)));
  const latest = live[0];
  return {
    posts: posts.length,
    live: live.length,
    scheduled: published.length - live.length,
    drafts: posts.length - published.length,
    takingComments: posts.filter((p) => p.commentsOn === true).length,
    latest: latest ? { title: String(latest.title ?? "").slice(0, 150), day: day(latest) || null } : null,
    waiting: comments.filter((c) => c.status === "pending").length,
    approved: comments.filter((c) => c.status === "approved").length,
    lastCommentAt: comments.map((c) => String(c.createdAt ?? "")).sort().pop() || null,
  };
}

/** The morning emails' switches (both on unless switched off, as the shop reads them) and what is marked low now. */
export function alertsSummary(notifications, lowMarks) {
  const alerts = notifications?.shopAlerts ?? {};
  const items = Object.values(lowMarks?.items ?? {});
  return {
    ordersDigest: alerts.dailyOrderDigest !== false,
    lowStock: alerts.lowStock !== false,
    low: items.filter((s) => s === "low").length,
    out: items.filter((s) => s === "out").length,
  };
}

/**
 * Orders of the last 90 days shipped in parts (and how many of those were refunded, where the shop keeps sent copies off
 * the shelf), or with items added after payment (their own linked order), by the owner or by the customer from the
 * order's own page (`addedByCustomer`, plan 24.6).
 */
export function ordersSummary(orders) {
  const parts = orders.filter((o) => Array.isArray(o?.partShipments) && o.partShipments.length);
  const added = orders.filter((o) => o?.shipsWith);
  const byCustomer = added.filter((o) => o.addedByCustomer === true);
  const paid = (list) => list.filter((o) => o.paymentStatus === "paid").length;
  return {
    partShipped: parts.length, parts: parts.reduce((n, o) => n + o.partShipments.length, 0),
    partRefunded: parts.filter((o) => o.paymentStatus === "refunded" || o.partiallyRefunded === true).length,
    itemsAdded: added.length, paidAdded: paid(added), byCustomer: byCustomer.length, byCustomerPaid: paid(byCustomer),
  };
}

const MAX_PRODUCTS = 2000;
const FIELD_KINDS = { text: "words", multiline: "words", number: "number", date: "date", url: "link", image: "photo", yesno: "yes or no", file: "file" };

/**
 * The shop's own product details (Books › edit › More details, settings/bookFields): each field's name and kind, whether
 * it shows in the Details tab, which kinds of product it is for, and how many products (of up to MAX_PRODUCTS read)
 * have answered it. Null when the shop has none.
 */
export function productFieldsSummary(defsDoc, products) {
  const defs = Array.isArray(defsDoc?.fields) ? defsDoc.fields.filter((f) => f && typeof f.key === "string" && typeof f.label === "string") : [];
  if (!defs.length) return null;
  return {
    fields: defs.map((f) => ({
      label: f.label,
      kind: FIELD_KINDS[f.kind] ?? "words",
      details: f.details === true,
      badge: f.badge === true,
      groups: Array.isArray(f.groups) ? f.groups.length : 0,
      answered: products.filter((p) => { const v = p?.custom?.[f.key]; return v !== undefined && v !== null && String(v).trim() !== ""; }).length,
    })),
    products: products.length,
  };
}

/**
 * Sizes and colours (plan https://claude.ai/artifact/AQxUnErQQEjgKx7nvu4Kcj, step 6): how many products have choices,
 * their combinations (and how many are switched off as "Not made"), which carry their own sale price or weight, which
 * products show a photo per colour or have their own colour dots, the biggest product, and how the website shows the
 * choices (Style › Product page). So "my red one shows the wrong photo" or "the sale doesn't show on M" reads at once.
 * Null when no product has choices.
 */
export function choicesSummary(products, website) {
  const withChoices = products.filter((p) => Array.isArray(p?.options) && p.options.some((o) => o && Array.isArray(o.values) && o.values.length) && Array.isArray(p.variants) && p.variants.length);
  if (!withChoices.length) return null;
  const variants = withChoices.flatMap((p) => p.variants.filter(Boolean));
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
  const biggest = withChoices.reduce((a, b) => (b.variants.length > a.variants.length ? b : a));
  const style = website?.design?.pdpSwatchStyle;
  return {
    products: withChoices.length,
    combinations: variants.length,
    notMade: variants.filter((v) => v.notMade === true).length,
    ownSalePrice: variants.filter((v) => has(v.salePrice)).length,
    ownWeight: variants.filter((v) => has(v.weight)).length,
    photoPerColour: withChoices.filter((p) => (p.photos || []).some((ph) => ph && has(ph.choice))).length,
    ownDots: withChoices.filter((p) => p.swatches && typeof p.swatches === "object" && Object.values(p.swatches).some((m) => m && Object.keys(m).length)).length,
    biggest: { title: String(biggest.title ?? "").slice(0, 150), combinations: biggest.variants.length },
    shownAs: style === "dropdown" ? "drop-down lists" : style === "swatches" ? "colour dots, buttons for the rest" : "buttons",
  };
}

// Ready for Google (sizes and colours plan step 16), the same rules as the shop admin's checks (apps/shop
// src/app/lib/bookSeo.ts sentenceCount, features/site/photoAlt.ts looksLikeFileName, admin/needsAttention.ts).
const plainText = (html) => String(html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const sentences = (text) => (plainText(text).match(/[^.!?]{12,}[.!?]+/g) || []).length;
function fileNameLike(text) {
  const core = String(text ?? "").trim().replace(/\s*\(\d+\)/g, "").trim();
  if (!core) return true;
  if (/\.(jpe?g|png|webp|gif|heic|tiff?|avif)$/i.test(core)) return true;
  if (/\s/.test(core)) return false;
  return /[\d_]/.test(core) || core.length <= 3 || /^(img|dsc|image|photo|foto|libro|scan|preview|copertina|cover)$/i.test(core);
}

/**
 * Live products and how many are ready for Google: a photo, every photo described, and search words (a search summary,
 * or a description of at least two sentences). Gift cards and products kept off Google are left out. Null when the shop
 * has no live product.
 */
export function googleReadySummary(products) {
  const live = products.filter((p) => p && (!p.status || p.status === "published") && p.productType !== "giftCard");
  if (!live.length) return null;
  const out = { live: 0, ready: 0, noPhoto: 0, photosNotDescribed: 0, missingWords: 0, keptOff: 0 };
  for (const p of live) {
    if (p.seoNoindex === true) { out.keptOff += 1; continue; }
    out.live += 1;
    const photos = (Array.isArray(p.photos) ? p.photos : []).filter((ph) => ph && ph.url && !ph.videoUrl);
    const noPhoto = !photos.length && !p.photoUrl;
    const undescribed = photos.some((ph) => fileNameLike(ph.altText));
    const noWords = !String(p.metaDescription ?? "").trim() && sentences(p.description) < 2;
    if (noPhoto) out.noPhoto += 1;
    if (undescribed) out.photosNotDescribed += 1;
    if (noWords) out.missingWords += 1;
    if (!noPhoto && !undescribed && !noWords) out.ready += 1;
  }
  return out;
}

/**
 * The website blocks its apps offer (Settings > Apps, plan phase 4.5; kept in settings/website.appBlocks by the platform)
 * and how many sections of the live design place each. So "my reviews don't show" reads as removed or never placed.
 */
export function appBlocksSummary(website) {
  const blocks = Array.isArray(website?.appBlocks) ? website.appBlocks.filter((b) => b && typeof b.appId === "string") : [];
  const text = JSON.stringify(website?.design ?? {});
  return blocks.map((b) => ({ name: String(b.name ?? ""), appName: String(b.appName ?? ""), placed: text.split(`"appId":${JSON.stringify(b.appId)}`).length - 1 }));
}

const MAX_MESSAGES = 500;

/** Every section of a design, wherever it sits (pages, templates, header and footer groups). */
function sectionsIn(node, out = []) {
  if (Array.isArray(node)) node.forEach((n) => sectionsIn(n, out));
  else if (node && typeof node === "object") {
    if (typeof node.type === "string" && node.settings && typeof node.settings === "object") out.push(node);
    Object.values(node).forEach((v) => sectionsIn(v, out));
  }
  return out;
}

/** The coming-soon page as the published design has it (Style › Show or hide whole features). */
export function comingSoonSummary(website) {
  const d = website?.design ?? {};
  return { on: d.showUnderConstruction === true, look: d.underConstructionLook === "shop" ? "shop" : "poster", date: String(d.underConstructionDate ?? "").trim(), signup: d.underConstructionSignup === true };
}

/**
 * Forms built in Studio (plan phase 5): each Form section on the live website with its name and question count, and how
 * many answers each form has had in the newest messages. So "nobody fills in my form" reads as unplaced or unanswered.
 */
export function formsSummary(website, messages) {
  const forms = sectionsIn(website?.design ?? {}).filter((s) => s.type === "FormSection").map((s) => {
    const name = String(s.settings.formName || s.settings.title || "Form").trim().slice(0, 80);
    const questions = (Array.isArray(s.settings.items) ? s.settings.items : []).filter((b) => b && !b.hidden && String(b.label || "").trim()).length;
    return { name, questions, answers: 0 };
  });
  let elsewhere = 0;
  for (const m of messages ?? []) {
    if (typeof m?.form !== "string" || !m.form) continue;
    const form = forms.find((f) => f.name === m.form);
    if (form) form.answers += 1; else elsewhere += 1;
  }
  return { forms, elsewhere };
}

/**
 * Products › Launches (24 December 2026): how many launches still ahead let people buy early, how many products have
 * launched, how many of those had early access, and the most people who waited for one. Counts only, never a name or an
 * email. `records` are the shop's `launches/{product}` lines (apps/shop/functions/launches.js).
 */
export function launchHistory(products, records) {
  const done = (records ?? []).filter((r) => r?.launchedAt);
  return {
    earlyAhead: (products ?? []).filter((p) => p?.comingSoon === true && p.launchAt && p.early?.round && Number(p.early.minutes) > 0).length,
    launched: done.length,
    launchedEarly: done.filter((r) => r.early?.openedAt).length,
    mostWaited: done.reduce((most, r) => Math.max(most, Number(r.waited) || 0), 0),
  };
}

/**
 * Products, round two (plan https://claude.ai/artifact/RY6a8Hz6V1qy5XpqrEQU8d, step 18): how many products have a
 * product kind (and how many the owner picked rather than the editor's suggestion), the shop's collections (hand-picked
 * or self-filling, shown or hidden), tags, hand-picked "Goes well with", launches still ahead, limits per order, own
 * running-low points, and saves made in the product table or the list's quick changes (History lines `table_edit`,
 * `quick_edit`). So "my collection is empty" or "the launch didn't happen" reads at once. Null with no products.
 */
export function productsRound2Summary(products, website, history, now, records = []) {
  const list = (products ?? []).filter(Boolean);
  const collections = Array.isArray(website?.collections) ? website.collections.filter((c) => c && typeof c.id === "string") : [];
  if (!list.length && !collections.length) return null;
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
  const nowMs = now.getTime();
  const launches = list.filter((p) => p.comingSoon === true && has(p.launchAt)).map((p) => ({ title: String(p.title ?? "").slice(0, 150), at: String(p.launchAt) }));
  const ahead = launches.filter((l) => Date.parse(l.at) > nowMs).sort((a, b) => a.at.localeCompare(b.at));
  const saves = (type) => (history ?? []).filter((h) => h?.type === type);
  const lastOf = (type) => saves(type).map((h) => String(h.createdAt ?? "")).sort().pop() || null;
  return {
    products: list.length,
    withKind: list.filter((p) => p.standardKind && has(p.standardKind.id)).length,
    kindPicked: list.filter((p) => p.standardKind && has(p.standardKind.id) && p.standardKind.auto !== true).length,
    collections: collections.length,
    selfFilling: collections.filter((c) => c.rules && Array.isArray(c.rules.conditions) && c.rules.conditions.length).length,
    hiddenCollections: collections.filter((c) => c.hidden === true).length,
    emptyCollections: collections.filter((c) => !(c.rules && Array.isArray(c.rules.conditions) && c.rules.conditions.length) && !(Array.isArray(c.productIds) && c.productIds.length)).length,
    tagged: list.filter((p) => Array.isArray(p.tags) && p.tags.some(has)).length,
    tags: new Set(list.flatMap((p) => (Array.isArray(p.tags) ? p.tags : [])).filter(has).map((t) => String(t).trim().toLowerCase())).size,
    goesWellWithPicked: list.filter((p) => Array.isArray(p.relatedBookIds) && p.relatedBookIds.length).length,
    launchesAhead: ahead.length,
    nextLaunch: ahead[0] ?? null,
    launchesPassed: launches.length - ahead.length,
    ...launchHistory(list, records),
    limited: list.filter((p) => has(p.maxPerOrder) || (Array.isArray(p.variants) && p.variants.some((v) => v && has(v.maxPerOrder)))).length,
    ownLowPoint: list.filter((p) => has(p.lowStockAt)).length,
    tableSaves: saves("table_edit").length,
    quickSaves: saves("quick_edit").length,
    lastTableSave: lastOf("table_edit"),
  };
}

const MAX_HISTORY = 500;
const MAX_ACCOUNTS = 5000;
const MAX_LOG = 5000;
/** Days of the shop's sent-email log read for sign-in codes. */
export const CODE_DAYS = 30;
const CHOICE_WORDS = { changeAddress: "change the address", addItems: "add something", askCancel: "ask to cancel", savedProducts: "saved products", giftCards: "gift cards and points", askReview: "ask for a review" };

/**
 * Customer accounts (Settings › Customer accounts in the shop admin): open or closed, how many customers have one, what the
 * owner switched off, and the sign-in codes of the last 30 days. So "my customer never got the code" reads at once: codes
 * that failed to send, or accounts closed. Counts only, never an email address.
 */
export function accountsSummary(website, customers, codes) {
  const design = website?.design ?? {};
  const choices = website?.accountChoices ?? {};
  return {
    open: (design.storefront?.customerAccounts ?? design.customerAccounts) !== false,
    people: customers.length,
    off: Object.keys(CHOICE_WORDS).filter((key) => choices[key] === false).map((key) => CHOICE_WORDS[key]),
    codesSent: codes.filter((c) => c.status === "sent").length,
    codesFailed: codes.filter((c) => c.status === "failed").length,
  };
}

/**
 * Products › Filters (24 December 2026): whether shoppers can filter the shop page, and what the owner changed. Filters fill
 * themselves from the products, so "on" with nothing changed is a shop that uses them as they come.
 */
export function filtersSummary(website) {
  const design = { ...website?.design, ...website?.design?.storefront };
  const own = website?.shopFilters ?? {};
  const count = (v) => (v && typeof v === "object" ? Object.keys(v).length : 0);
  return {
    // The same rule the shop page uses (apps/shop MainSite.tsx showCatalogControls).
    on: design.showCatalogControls ?? design.catalogLayoutStyle === "modern",
    changed: count(own.order) + count(own.names) + count(own.shown) + count(own.colours) > 0,
    off: Object.values(own.shown ?? {}).filter((v) => v === false).length,
    renamed: count(own.names),
    colours: count(own.colours),
  };
}

// ads: () => the ads service, or null where there is none (it is made after this desk).
export function createShopFeatures({ admins, registry, shopData, ads = null, now = () => new Date() }) {
  return {
    async forShop(claims, { shopId } = {}) {
      const nowMs = now().getTime();
      adminOf(claims, admins, nowMs);
      const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
      if (!row) throw new ControlError(404, "There's no shop with that id.");
      if (row.status !== "live") return { shopId, features: null, words: "Not live yet." };
      if (!(PLANS[row.plan] ?? { shop: true }).shop) return { shopId, features: null, words: "This plan has no website, so no newsletters or shop emails." };
      if (!shopData?.find) throw new ControlError(503, "The control room can't read the shop's own records yet.");
      try {
        const issues = (await shopData.find(shopId, "newsletterIssues", { limit: MAX_ISSUES })).map((d) => ({ id: d.id, ...d.data }));
        const since = new Date(nowMs - ORDER_DAYS * DAY).toISOString();
        const orders = (await shopData.find(shopId, "orders", { where: [["createdAt", ">=", since]], limit: MAX_ORDERS })).map((d) => d.data);
        const posts = (await shopData.find(shopId, "pages", { where: [["kind", "==", "post"]], limit: MAX_POSTS })).map((d) => d.data);
        const comments = (await shopData.find(shopId, "comments", { limit: MAX_COMMENTS })).map((d) => d.data);
        const fieldDefs = await shopData.get(shopId, "settings/bookFields");
        const messages = (await shopData.find(shopId, "contactMessages", { limit: MAX_MESSAGES })).map((d) => d.data);
        const website = await shopData.get(shopId, "settings/website");
        const products = (await shopData.find(shopId, "books", { limit: MAX_PRODUCTS })).map((d) => d.data);
        const history = [];
        for (const type of ["table_edit", "quick_edit"]) history.push(...(await shopData.find(shopId, "audit-log", { where: [["type", "==", type]], limit: MAX_HISTORY })).map((d) => d.data));
        const sinceCodes = new Date(nowMs - CODE_DAYS * DAY).toISOString();
        const codes = (await shopData.find(shopId, "emailLog", { where: [["at", ">=", sinceCodes]], limit: MAX_LOG, select: ["at", "kind", "status"] })).map((d) => d.data).filter((d) => d?.kind === "signInCode");
        const launches = (await shopData.find(shopId, "launches", { limit: MAX_PRODUCTS })).map((d) => d.data);
        const counters = (await shopData.find(shopId, "analytics", { where: [["date", ">=", dayKey(new Date(nowMs - AI_DAYS * DAY))]], limit: AI_DAYS + 1 })).map((d) => d.data);
        return {
          shopId,
          features: {
            newsletters: newslettersSummary(issues),
            alerts: alertsSummary(await shopData.get(shopId, "settings/notifications"), await shopData.get(shopId, "systemStatus/lowStockAlerts")),
            orders: ordersSummary(orders),
            blog: blogSummary(posts, comments, new Date(nowMs)),
            productFields: productFieldsSummary(fieldDefs, products),
            choices: choicesSummary(products, website),
            google: googleReadySummary(products),
            // Marketing › Search (search helpers plan, 3 December 2026): false when the shop asked AI tools not to read it.
            aiCrawlers: website?.aiCrawlers !== false,
            aiVisits: aiVisits(counters),
            // When the page refresh last told IndexNow about changed pages (services/release-runner/run-page-refresh.js).
            indexNowAt: row.indexNowAt ?? null,
            filters: filtersSummary(website),
            appBlocks: appBlocksSummary(website),
            forms: formsSummary(website, messages),
            // Password pages (plan phase 5): how many pages ask for a password, from the public list of their addresses.
            passwordPages: Object.keys(website?.passwordPages ?? {}).length,
            // Coming-soon page (plan phase 5): whether the wall is up, its look, and the opening date and email box.
            comingSoon: comingSoonSummary(website),
            // Products, round two (step 18): kinds, collections, tags, launches, limits and table saves.
            productsRound2: productsRound2Summary(products, website, history, new Date(nowMs), launches),
            channels: channelsSummary(website),
            accounts: accountsSummary(website, await shopData.find(shopId, "customers", { limit: MAX_ACCOUNTS, select: ["uid"] }), codes),
          },
        };
      } catch (failure) {
        if (failure.status === 503) throw new ControlError(503, failure.message);
        throw new ControlError(502, `Couldn't read the shop's records: ${failure.message}`);
      }
    },

    /** Products ready for Google across every live shop with a website; a shop that can't be read is named, not fatal. */
    async productsForGoogle(claims) {
      adminOf(claims, admins, now().getTime());
      if (!shopData?.find) throw new ControlError(503, "The control room can't read the shops' own records yet.");
      const rows = (await registry.listShops()).filter((row) => row.status === "live" && (PLANS[row.plan] ?? { shop: true }).shop);
      const totals = { shops: 0, live: 0, ready: 0, noPhoto: 0, photosNotDescribed: 0, missingWords: 0, keptOff: 0, aiAway: 0 };
      const unread = [];
      await eachInTurn(rows, 4, async (row) => {
        try {
          const summary = googleReadySummary((await shopData.find(row.shopId, "books", { limit: MAX_PRODUCTS })).map((d) => d.data));
          totals.shops += 1;
          if (summary) for (const key of Object.keys(summary)) totals[key] += summary[key];
          // Marketing › Search's switch: shops that asked AI tools not to read them.
          if ((await shopData.get(row.shopId, "settings/website"))?.aiCrawlers === false) totals.aiAway += 1;
        } catch (failure) {
          unread.push({ shopId: row.shopId, pressName: row.pressName ?? row.shopId, error: failure.message });
        }
      });
      return { totals, unread };
    },

    /**
     * Products, round two across every live shop with a website (step 18): how many products have a kind, and how many
     * shops use collections, launches, early access, limits and the product table. A shop that can't be read is named, not fatal.
     */
    async productFeatures(claims) {
      const nowMs = now().getTime();
      adminOf(claims, admins, nowMs);
      if (!shopData?.find) throw new ControlError(503, "The control room can't read the shops' own records yet.");
      const rows = (await registry.listShops()).filter((row) => row.status === "live" && (PLANS[row.plan] ?? { shop: true }).shop);
      const totals = { shops: 0, products: 0, withKind: 0, collections: 0, launches: 0, early: 0, limits: 0, table: 0, tags: 0, accounts: 0, repeats: 0, questions: 0, trade: 0, points: 0, countries: 0, languages: 0, reports: 0, birthday: 0, till: 0, rules: 0, banks: 0, filters: 0, filtersChanged: 0 };
      const filterShops = [];
      const unread = [];
      await eachInTurn(rows, 4, async (row) => {
        try {
          const products = (await shopData.find(row.shopId, "books", { limit: MAX_PRODUCTS })).map((d) => d.data);
          const website = await shopData.get(row.shopId, "settings/website");
          const history = (await shopData.find(row.shopId, "audit-log", { where: [["type", "==", "table_edit"]], limit: 1 })).map((d) => d.data);
          const launches = (await shopData.find(row.shopId, "launches", { limit: MAX_PRODUCTS })).map((d) => d.data);
          const s = productsRound2Summary(products, website, history, new Date(nowMs), launches);
          totals.shops += 1;
          const filters = filtersSummary(website);
          if (filters.on) { totals.filters += 1; filterShops.push(row.pressName ?? row.shopId); }
          if (filters.on && filters.changed) totals.filtersChanged += 1;
          if ((await shopData.find(row.shopId, "customers", { limit: 1, select: ["uid"] })).length) totals.accounts += 1;
          // Repeat deliveries (apps/shop/functions/repeatOrders.js): somebody has one, whoever they are.
          if ((await shopData.find(row.shopId, "repeats", { limit: 1, select: ["state"] })).length) totals.repeats += 1;
          if (Array.isArray(website?.checkoutQuestions) && website.checkoutQuestions.length) totals.questions += 1;
          // Trade accounts (apps/shop/functions/tradeDesk.js): somebody resells what this shop makes.
          if ((await shopData.find(row.shopId, "stockists", { where: [["status", "==", "approved"]], limit: 1, select: ["status"] })).length) totals.trade += 1;
          // Points for customers who come back (apps/shop/functions/pointsDesk.js), and the birthday email beside them.
          if ((await shopData.get(row.shopId, "bookingSettings/main"))?.loyalty?.on === true) totals.points += 1;
          if ((await shopData.get(row.shopId, "settings/notifications"))?.birthday_treat?.enabled === true) totals.birthday += 1;
          // Prices by country (apps/shop/src/shared/countryPrices.ts): switched on, with at least one country set.
          if (website?.extras?.countries === true && Object.values(website.countryPrices ?? {}).some((rule) => rule?.on === true)) totals.countries += 1;
          if (website?.extras?.languages === true && Object.values(website.languages ?? {}).includes(true)) totals.languages += 1;
          if (website?.extras?.reports === true) totals.reports += 1;
          // A sale at the till with the customer on it (apps/shop/functions/tillTabs.js).
          if ((await shopData.find(row.shopId, "tillTabs", { where: [["state", "==", "sold"]], limit: 1, select: ["state"] })).length) totals.till += 1;
          // Rules (apps/shop/functions/ruleDesk.js) with at least one on, and a customer's bank answered from an order (disputes.js).
          if (Object.values((await shopData.get(row.shopId, "ruleBook/main")) ?? {}).some((rule) => rule?.on === true)) totals.rules += 1;
          if ((await shopData.find(row.shopId, "orders", { where: [["disputeAnswer.sentAt", ">", ""]], limit: 1, select: ["disputeStatus"] })).length) totals.banks += 1;
          if (!s) return;
          totals.products += s.products;
          totals.withKind += s.withKind;
          if (s.collections) totals.collections += 1;
          if (s.launchesAhead) totals.launches += 1;
          if (s.earlyAhead || s.launchedEarly) totals.early += 1;
          if (s.limited) totals.limits += 1;
          if (s.tableSaves) totals.table += 1;
          if (s.tags) totals.tags += 1;
        } catch (failure) {
          unread.push({ shopId: row.shopId, pressName: row.pressName ?? row.shopId, error: failure.message });
        }
      });
      return { totals, unread, filterShops: filterShops.sort((a, b) => a.localeCompare(b)) };
    },

    /**
     * The marketing tools of 24 December 2026 across every live shop with a website: which shops send newsletters to a
     * group, send more than one cart reminder, give a welcome offer, have a campaign link and use the link page, and the places
     * their owners added by hand on Channels (the ones connected in one tap are on each shop's own page). Settings and one record of
     * each kind only: never a customer, a name on a link or a figure.
     */
    async marketingFeatures(claims) {
      adminOf(claims, admins, now().getTime());
      if (!shopData?.find) throw new ControlError(503, "The control room can't read the shops' own records yet.");
      const rows = (await registry.listShops()).filter((row) => row.status === "live" && (PLANS[row.plan] ?? { shop: true }).shop);
      const tools = Object.fromEntries(MARKETING_TOOLS.map((id) => [id, []]));
      const channels = CHANNEL_PLACES.map(([, name]) => ({ name, added: [], ads: 0 }));
      const unread = [];
      let shops = 0;
      await eachInTurn(rows, 4, async (row) => {
        const pressName = row.pressName ?? row.shopId;
        try {
          const [emails, groups, links, website] = await Promise.all([
            shopData.get(row.shopId, "settings/notifications"),
            shopData.find(row.shopId, "newsletterIssues", { where: [["to", "==", "group"]], limit: 1 }),
            shopData.find(row.shopId, "campaignLinks", { limit: 1 }),
            shopData.get(row.shopId, "settings/website"),
          ]);
          shops += 1;
          const uses = {
            groups: groups.length > 0,
            reminders: emails?.abandoned_cart_step2?.enabled === true || emails?.abandoned_cart_step3?.enabled === true,
            welcome: emails?.welcome_offer?.enabled === true,
            links: links.length > 0,
            linkpage: website?.linkPage?.on === true,
          };
          for (const id of MARKETING_TOOLS) if (uses[id]) tools[id].push(pressName);
          const sells = channelsSummary(website);
          for (const place of channels) {
            if (sells.added.includes(place.name)) place.added.push(pressName);
            if (sells.ads.includes(place.name)) place.ads += 1;
          }
        } catch (failure) {
          unread.push({ shopId: row.shopId, pressName, error: failure.message });
        }
      });
      for (const names of [...Object.values(tools), ...channels.map((c) => c.added)]) names.sort((a, b) => a.localeCompare(b));
      // Every ad still being looked after (services/ads), the ones with something wrong first.
      const open = ads?.() ? await ads().controlRoom() : [];
      const nameOf = new Map(rows.map((row) => [row.shopId, row.pressName ?? row.shopId]));
      const running = open.filter((ad) => nameOf.has(ad.shopId) && ["on", "paused"].includes(ad.status))
        .map((ad) => ({ ...ad, pressName: nameOf.get(ad.shopId) }))
        .sort((a, b) => Number(Boolean(b.problem)) - Number(Boolean(a.problem)) || (a.createdAt < b.createdAt ? 1 : -1));
      return { shops, tools, channels, unread, ads: running };
    },
  };
}

//   POST /api/control/shop-features  { shopId }: newsletters, the morning emails, changed orders and the blog (read only)
export function shopFeaturesRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "POST /api/control/shop-features": (claims, request) => desk.forShop(claims, body(request)),
    //   GET /api/control/products-for-google: live products ready for Google across every shop (read only)
    "GET /api/control/products-for-google": (claims) => desk.productsForGoogle(claims),
    //   GET /api/control/product-features: product kinds, collections, launches, limits and table saves across shops (read only)
    "GET /api/control/product-features": (claims) => desk.productFeatures(claims),
    //   GET /api/control/marketing-features: which shops use each of the newer marketing tools (read only)
    "GET /api/control/marketing-features": (claims) => desk.marketingFeatures(claims),
  };
}
