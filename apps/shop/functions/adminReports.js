// Admin report actions of createStripeCheckoutSession: backups list, reading an old shop's address, AI writing assistant, Google Analytics,
// Search Console, BigQuery journeys and the traffic-count reset. Every one is admin-only and never touches orders,
// payments or stock. index.js passes in its own db, admin SDK and guards, so the handler tests' fakes still apply.
const { handleAiWrite } = require("./aiWriter");
const { handleGa4Report, metadataCredentials } = require("./googleAnalytics");
const { handleSearchConsole, SCOPE: SEARCH_CONSOLE_SCOPE } = require("./searchConsole");
const { foldersOn } = require("./shopScope");
const { handleBigQueryJourneys, SCOPE: BIGQUERY_SCOPE } = require("./bigQueryJourneys");
const { handleTrafficReset } = require("./trafficReset");
const { handlePastOrdersImport, handlePastOrdersRemove, handlePastOrderRate } = require("./orderImport");
const { handleExchangeRates, getBankJson } = require("./pastOrderRates");
const { shopCurrency } = require("./shopMoney");
const { handleSocialCheck } = require("./socialCheck");
const { handlePictureCopies, handleOldLinksRead, handleOldPagesRead, handleOldShopRead, handleOldDetailsRead, handleOldCollectionsRead, handleOldPostsRead, readOldDetails, readOldCollections, readOldPosts, readOldLinks, readOldPages, readOldShop, recordScan } = require("./oldShopRead");

// On the shared server one Google account reads for every shop, so a shop that typed in another shop's property
// could read its figures. There the property and the search site come only from what Connect Google set up
// (adminSecrets/googleLink, written by the platform and closed to every browser by firestore.rules).
const USE_CONNECT_GOOGLE = { connected: false, code: "use_connect_google", error: "These figures come through Connect Google. Open Settings › Google and connect there." };
/** The saved Google settings: the shop's own on its own server, Connect Google's on the shared one (null = not connected). */
const googleSettingsFrom = (readAdminSecret) => async (field) => {
  if (!foldersOn()) return readAdminSecret("googleAnalytics");
  const linked = await readAdminSecret("googleLink");
  return linked && linked[field] ? linked : null;
};
const projectOf = (admin) => process.env.GCLOUD_PROJECT || admin.app().options.projectId || "";

/** Google's own search figures, for the admin's pages and the Helper's weekly look: `(body, allow) → { status, body }`. */
function searchFigures({ admin, readAdminSecret }) {
  return async (body, allow = async () => true, wide = false) => {
    const saved = await googleSettingsFrom(readAdminSecret)("searchConsoleSite");
    if (!saved) return { status: 200, body: USE_CONNECT_GOOGLE };
    return handleSearchConsole(body, { readSettings: async () => saved, allow, credentials: () => metadataCredentials(fetch, SEARCH_CONSOLE_SCOPE), fetchImpl: fetch, wide, projectId: projectOf(admin) });
  };
}

/** One piece of writing by the AI, in the shop's own voice: `(body, allow) → { status, body }`. */
function aiWriting({ db, admin, readAdminSecret, shopHelper = null, sellsAnswer = async () => "" }) {
  return (body, allow = async () => true) => handleAiWrite(body, {
    readSettings: async () => {
      const saved = await readAdminSecret("ai");
      return { apiKey: saved.geminiKey, openrouterKey: saved.openrouterKey, openrouterModel: saved.openrouterModel, provider: saved.provider,
        // The writing voice, and what the owner asked the helper to remember about how they like things.
        voice: [saved.voice, ...await require("./shopRules").createShopRules({ db }).notes().catch(() => [])].filter(Boolean).join("\n") };
    },
    allow,
    // A shop run by Colophon needs no pasted key: the platform's helper asks, within the owner's switch and limit.
    helper: shopHelper,
    readSells: sellsAnswer,
    bucket: admin.app().options.storageBucket || `${projectOf(admin)}.firebasestorage.app`,
  });
}

function adminReportActions({ db, admin, requireAdmin, requireOwner = requireAdmin, readAdminSecret, hitLimit, LIMITS, shopHelper = null, sellsAnswer = async () => "" }) {
  const write = aiWriting({ db, admin, readAdminSecret, shopHelper, sellsAnswer });
  const figures = searchFigures({ admin, readAdminSecret });
  const searchFixes = () => require("./searchFixes").createSearchFixes({ db, look: require("./searchLook").createSearchLook({ db, figures }) });
  /** Settings › General › Backups & export › the daily list (op "list") and Download (op "download", body.day). */
  async function handleBackups(req, res) {
    // Bringing data back writes over the shop's records: the owner only, never staff or a support visit.
    const adminUser = await (req.body?.op === "restore" && req.body?.apply === true ? requireOwner : requireAdmin)(req, res);
    if (!adminUser) return;
    try {
      const { listBackups, backupDownloadUrl } = require("./backupAdmin");
      const projectId = process.env.GCLOUD_PROJECT || admin.app().options.projectId;
      const bucket = admin.storage().bucket(admin.app().options.storageBucket || `${projectId}.firebasestorage.app`);
      if (req.body?.op === "download") {
        const { status, body } = await backupDownloadUrl({ bucket, day: req.body.day });
        return res.status(status).json(body);
      }
      // Bring back products, customers or orders from one day's backup (backupRestore.js): a preview first, then apply.
      if (req.body?.op === "restore") {
        const { restoreFromBackup } = require("./backupRestore");
        const types = { Timestamp: admin.firestore.Timestamp, GeoPoint: admin.firestore.GeoPoint, ref: (path) => db.doc(path) };
        const { status, body } = await restoreFromBackup({ db, bucket, types, day: req.body.day, part: req.body.part, mode: req.body.mode, apply: req.body.apply === true, by: adminUser.email || adminUser.uid || null });
        return res.status(status).json(body);
      }
      res.status(200).json({ backups: await listBackups({ bucket }) });
    } catch (err) {
      console.error("backups admin failed:", err);
      res.status(500).json({ error: "Couldn't read the backups. Try again in a minute." });
    }
  }

  // Admin AI writing assistant (Products › edit, Studio, Newsletter): Google Gemini or OpenRouter, keys in adminSecrets/ai.
  async function handleAiWriteRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      // Plan 13.4: past its budget the shop gets fewer AI answers an hour, and far past it none. Checking a saved key is free.
      if ((req.body || {}).op !== "check") {
        const spend = await require("./spendingGate").allowOne(db, "ai-writing");
        if (!spend.allowed) return res.status(429).json({ error: spend.words });
      }
      const { status, body } = await write(req.body || {}, () => hitLimit(db, "ai-write", req, LIMITS.aiWrite));
      res.status(status).json(body);
    } catch (err) {
      console.error("aiWrite failed:", err?.message || err);
      res.status(500).json({ error: "The AI assistant couldn't answer just now. Try again in a minute." });
    }
  }

  function sharedGoogleOff(res) {
    if (!foldersOn()) return false;
    res.status(200).json(USE_CONNECT_GOOGLE);
    return true;
  }
  const googleSettings = googleSettingsFrom(readAdminSecret);

  // Overview › Google Analytics figures (admin): the GA4 Data API read with this function's own service account.
  async function handleGa4ReportRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const saved = await googleSettings("propertyId");
      if (!saved) return void res.status(200).json(USE_CONNECT_GOOGLE);
      const { status, body } = await handleGa4Report(req.body || {}, {
        readSettings: async () => saved,
        allow: () => hitLimit(db, "ga4-report", req, LIMITS.ga4),
        credentials: () => metadataCredentials(fetch),
        fetchImpl: fetch,
        projectId: process.env.GCLOUD_PROJECT || admin.app().options.projectId || "",
      });
      res.status(status).json(body);
    } catch (err) {
      console.error("ga4Report failed:", err?.message || err);
      res.status(500).json({ error: "Google Analytics couldn't be read just now. Try again in a minute." });
    }
  }

  // Overview › Found on Google (admin): the Search Console API read with this function's own service account.
  async function handleSearchConsoleRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      // Which pages' Google words were changed, and what each change brought (searchFixes.js).
      if (["noteFixes", "fixes"].includes(req.body?.op)) {
        const limit = await hitLimit(db, "search-fixes", req, LIMITS.ga4);
        if (!limit) return void res.status(429).json({ error: "Too many requests. Wait a few minutes." });
        // The page that shows them is off: days are still noted, and Google isn't asked.
        if (req.body.op === "fixes" && !await require("./featureGate").shopHas(db, "onesearch")) return void res.status(200).json({ pages: [] });
        const fixes = searchFixes();
        return void res.status(200).json(await (req.body.op === "fixes" ? fixes.results() : fixes.note(req.body.pages)));
      }
      // Which pages Google lists, and which addresses lead nowhere (searchFinding.js).
      if (req.body?.op === "finding") {
        if (!await hitLimit(db, "search-finding", req, LIMITS.ga4)) return void res.status(429).json({ error: "Too many requests. Wait a few minutes." });
        return void res.status(200).json(await require("./searchFinding").createSearchFinding({ db, figures, site: require("./shopConfig").shopConfig.siteUrl }).answer());
      }
      // "Is it working?" sorts every search by whether it has the shop's name in it, so it asks for more of them.
      const wide = req.body?.detail === true && await require("./featureGate").shopHas(db, "searchsales");
      const { status, body } = await figures(req.body || {}, () => hitLimit(db, "search-console", req, LIMITS.ga4), wide);
      res.status(status).json(body);
    } catch (err) {
      console.error("searchConsole failed:", err?.message || err);
      res.status(500).json({ error: "Search Console couldn't be read just now. Try again in a minute." });
    }
  }

  // Overview › Visitor journeys / Last page before leaving (admin): one read-only query over the GA4 BigQuery export,
  // run with this function's own service account (functions/bigQueryJourneys.js).
  async function handleBigQueryJourneysRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    if (sharedGoogleOff(res)) return;
    try {
      const { status, body } = await handleBigQueryJourneys(req.body || {}, {
        readSettings: () => readAdminSecret("googleAnalytics"),
        allow: () => hitLimit(db, "bigquery-journeys", req, LIMITS.ga4),
        credentials: () => metadataCredentials(fetch, BIGQUERY_SCOPE),
        fetchImpl: fetch,
        projectId: process.env.GCLOUD_PROJECT || admin.app().options.projectId || "",
      });
      res.status(status).json(body);
    } catch (err) {
      console.error("bigQueryJourneys failed:", err?.message || err);
      res.status(500).json({ error: "BigQuery couldn't be read just now. Try again in a minute." });
    }
  }

  // Overview › Start traffic counts again (admin): deletes the shop's own daily traffic counters, never orders.
  async function handleResetTrafficRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleTrafficReset(req.body || {}, { db, by: adminUser.email });
      res.status(status).json(body);
    } catch (err) {
      console.error("resetTraffic failed:", err?.message || err);
      res.status(500).json({ error: "The traffic counts couldn't be reset. Try again in a minute." });
    }
  }

  // Books › Import › "From your old shop's address" (plan 23.11): reads the old shop's public product list.
  async function handleOldShopRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      // Each product read is kept for the platform's control room (systemStatus/oldShopScans), never the products.
      const { status, body } = await handleOldShopRead(req.body || {}, { allow: () => hitLimit(db, "old-shop", req, LIMITS.oldShop), read: readOldShop, record: (entry) => recordScan(db, entry) });
      res.status(status).json(body);
    } catch (err) {
      console.error("readOldShop failed:", err?.message || err);
      res.status(500).json({ error: "We couldn't read that shop just now. Try again in a minute, or choose its product file." });
    }
  }

  // The bring-over page (23 December 2026): one more public read of the old shop (its details, collections or posts).
  const oldShopRead = (name, handle, read) => async (req, res) => {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handle(req.body || {}, { allow: () => hitLimit(db, "old-shop", req, LIMITS.oldShop), read });
      res.status(status).json(body);
    } catch (err) {
      console.error(`${name} failed:`, err?.message || err);
      res.status(500).json({ error: "We couldn't read that part of your old shop just now. Try again in a minute." });
    }
  };

  // The bring-over page: the old shop's logo and collection photos, copied into this shop's own files.
  async function handleOldPictures(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { copyPhoto, pinnedFetch } = require("./photoImport");
      const bucketName = admin.app().options.storageBucket || `${process.env.GCLOUD_PROJECT || admin.app().options.projectId}.firebasestorage.app`;
      const bucket = admin.storage().bucket(bucketName);
      const { status, body } = await handlePictureCopies(req.body || {}, {
        allow: () => hitLimit(db, "old-shop", req, LIMITS.oldShop),
        copy: (url) => copyPhoto({ bucket, bucketName: bucket.name || bucketName, url, fetch: pinnedFetch }),
      });
      res.status(status).json(body);
    } catch (err) {
      console.error("copyOldPictures failed:", err?.message || err);
      res.status(500).json({ error: "Those pictures couldn't be copied just now." });
    }
  }

  // Settings › General › Check your old links (plan 23.8): the old shop's page addresses, from its site map.
  async function handleOldLinksRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleOldLinksRead(req.body || {}, { allow: () => hitLimit(db, "old-shop", req, LIMITS.oldShop), read: readOldLinks });
      res.status(status).json(body);
    } catch (err) {
      console.error("readOldLinks failed:", err?.message || err);
      res.status(500).json({ error: "We couldn't read your old shop's pages just now. Try again in a minute." });
    }
  }

  // Settings › General › Social media › Check my links: whether each saved account still has a page.
  async function handleSocialCheckRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleSocialCheck(req.body || {}, { allow: () => hitLimit(db, "old-shop", req, LIMITS.oldShop) });
      res.status(status).json(body);
    } catch (err) {
      console.error("checkSocialLinks failed:", err?.message || err);
      res.status(500).json({ error: "We couldn't check your links just now. Try again in a minute." });
    }
  }

  // Settings › General › URL redirects › Bring pages over (plan 23.6): the old shop's own pages, rebuilt safely.
  async function handleOldPagesRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleOldPagesRead(req.body || {}, { allow: () => hitLimit(db, "old-shop", req, LIMITS.oldShop), read: readOldPages });
      res.status(status).json(body);
    } catch (err) {
      console.error("readOldPages failed:", err?.message || err);
      res.status(500).json({ error: "We couldn't read your old shop's pages just now. Try again in a minute." });
    }
  }

  // Orders › Bring past orders over (plan 23.7): past orders as history only (functions/orderImport.js).
  async function handlePastOrdersRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handlePastOrdersImport(req.body || {}, { db, actor: adminUser.email || "admin", now: new Date() });
      res.status(status).json(body);
    } catch (err) {
      console.error("importPastOrders failed:", err?.message || err);
      res.status(500).json({ error: "We couldn't bring those orders over just now. Bring the same file again: orders already here are skipped." });
    }
  }

  // Orders › Bring past orders over (plan 23.14): the Bank of Canada's average rate for the file's dates, as a suggestion.
  async function handleExchangeRatesRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handleExchangeRates(req.body || {}, { allow: () => hitLimit(db, "old-shop", req, LIMITS.oldShop), getJson: getBankJson, base: shopCurrency() });
      res.status(status).json(body);
    } catch (err) {
      console.error("exchangeRates failed:", err?.message || err);
      res.status(500).json({ error: "We couldn't look the rates up just now. Type your own rate instead." });
    }
  }

  // Orders › a brought-over order › Remove this import (plan 23.15): takes one run of Bring past orders over back.
  async function handlePastOrdersRemoveRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handlePastOrdersRemove(req.body || {}, { db, actor: adminUser.email || "admin", now: new Date() });
      res.status(status).json(body);
    } catch (err) {
      console.error("removePastOrders failed:", err?.message || err);
      res.status(500).json({ error: "We couldn't remove those orders just now. Try again in a minute." });
    }
  }

  // Orders › a brought-over order › Change the rate (plan 23.34): one order sold in another currency takes a new rate.
  async function handlePastOrderRateRequest(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    try {
      const { status, body } = await handlePastOrderRate(req.body || {}, { db, actor: adminUser.email || "admin", now: new Date() });
      res.status(status).json(body);
    } catch (err) {
      console.error("ratePastOrder failed:", err?.message || err);
      res.status(500).json({ error: "We couldn't change the rate just now. Try again in a minute." });
    }
  }

  return {
    exchangeRates: handleExchangeRatesRequest,
    ratePastOrder: handlePastOrderRateRequest,
    removePastOrders: handlePastOrdersRemoveRequest,
    importPastOrders: handlePastOrdersRequest,
    readOldShop: handleOldShopRequest,
    readOldDetails: oldShopRead("readOldDetails", handleOldDetailsRead, readOldDetails),
    readOldCollections: oldShopRead("readOldCollections", handleOldCollectionsRead, readOldCollections),
    readOldPosts: oldShopRead("readOldPosts", handleOldPostsRead, readOldPosts),
    copyOldPictures: handleOldPictures,
    readOldLinks: handleOldLinksRequest,
    readOldPages: handleOldPagesRequest,
    checkSocialLinks: handleSocialCheckRequest,
    backups: handleBackups,
    aiWrite: handleAiWriteRequest,
    ga4Report: handleGa4ReportRequest,
    searchConsole: handleSearchConsoleRequest,
    bigQueryJourneys: handleBigQueryJourneysRequest,
    resetTraffic: handleResetTrafficRequest,
  };
}

module.exports = { adminReportActions, searchFigures, aiWriting };
