// A maker's private page (improvements plan, item 27): an author or maker opens a secret link and sees what sold this
// year, what the shop owes them and what it has paid. The owner makes each link in Bookkeeping › Shares and royalties;
// nobody has a page until then.
//
//   makerPages/{token}  { key, name, payday, createdAt }. No rule opens it: only these two actions read or write it.
//
// The page is /track?maker=<token>. Its figures are worked out on every opening from the stockroom's records of that
// maker's own books, by the stockroom's settle-up rules (makerRules.js), so it always agrees with the admin.
const crypto = require("crypto");
const { makersOf, booksOf, makerView, makerKey } = require("./makerRules");
const { shopCalendarDay } = require("./shared/shopTimeZone");

const TOKEN = /^[a-f0-9]{48}$/;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_PAGES = 1000;

function makerPageActions({ db, requireOwner, hitLimit, LIMITS, siteLink, currency, shopName, readCatalogue, readRecords, today = () => shopCalendarDay(), now = () => new Date(), randomToken = () => crypto.randomBytes(24).toString("hex") }) {
  const pages = () => db.collection("makerPages");
  const pageUrl = (token) => siteLink(`/track?maker=${token}`);

  /** Owner: every open page ("list"), open one or make its link new ("open"), its next payday ("payday"), or close it. */
  async function handleMakerPages(req, res) {
    if (!(await requireOwner(req, res))) return;
    const op = req.body?.op;
    const key = makerKey(req.body?.name);
    try {
      const docs = (await pages().limit(MAX_PAGES).get()).docs;
      if (op === "list") {
        return res.status(200).json({ pages: docs.map((d) => ({ key: d.data().key, url: pageUrl(d.id), payday: d.data().payday || "" })) });
      }
      if (!key) return res.status(400).json({ error: "Which maker is this page for?" });
      const mine = docs.filter((d) => d.data().key === key);
      if (op === "open") {
        const maker = makersOf(await readCatalogue()).find((m) => m.key === key);
        if (!maker) return res.status(404).json({ error: "Set this maker's share on one of their products first." });
        const token = randomToken();
        const payday = mine[0]?.data().payday || "";
        await pages().doc(token).create({ key, name: maker.name.slice(0, 200), payday, createdAt: now().toISOString() });
        // The old link stops working once the new one is saved.
        for (const d of mine) await d.ref.delete();
        return res.status(200).json({ page: { key, url: pageUrl(token), payday } });
      }
      if (op === "payday") {
        const payday = String(req.body?.payday || "");
        if (payday && !DAY.test(payday)) return res.status(400).json({ error: "Pick a real date." });
        for (const d of mine) await d.ref.set({ payday }, { merge: true });
        return res.status(200).json({ ok: true });
      }
      if (op === "close") {
        for (const d of mine) await d.ref.delete();
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: "Unknown action." });
    } catch (err) {
      console.error("makerPages failed:", err?.message || err);
      return res.status(502).json({ error: "That didn't save. Please try again." });
    }
  }

  /** The maker's page. A wrong or closed link says only that it isn't open. */
  async function handleMakerPageView(req, res) {
    if (!(await hitLimit(db, "status", req, LIMITS.status))) return res.status(429).json({ error: "Too many requests. Please wait a few minutes and try again." });
    const token = String(req.body?.token || "");
    const closed = () => res.status(404).json({ error: "This page isn't open.", code: "not_found" });
    if (!TOKEN.test(token)) return closed();
    try {
      const snap = await pages().doc(token).get();
      if (!snap.exists) return closed();
      const { key, name, payday } = snap.data();
      const books = booksOf(await readCatalogue(), key);
      const { states, missing } = await readRecords(books.map((b) => b.id));
      const day = today();
      return res.status(200).json({ name, shop: await shopName(), payday: payday && payday >= day ? payday : "", ...makerView(books, states, { today: day, currency: currency(), missing }) });
    } catch (err) {
      console.error("makerPageView failed:", err?.message || err);
      return res.status(502).json({ error: "This page couldn't be loaded.", code: "unreachable" });
    }
  }

  return { handleMakerPages, handleMakerPageView };
}

module.exports = { makerPageActions, TOKEN };
