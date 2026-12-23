// A stockist's own page (improvements plan, item 31): a shop that carries the owner's work opens a secret link, counts
// what is left on its shelf, and pays what it owes by card or sends the count and pays later. It can ask for more too.
// Off for every stockist until the owner gives them a page (Stockroom › Stockists › Their pages).
//
//   stockistPages/{token}  { key, name, bookIds, createdAt, countedAt,
//                            count: null | { id, at, copies, lines, totals, unpriced, pay, taken },
//                            more:  null | { at, lines: [{ bookId, title, qty }] } }
//   No rule opens it: only these two actions read or write it.
//
// The page is /track?stockist=<token>. Every figure is worked out here from the stockroom's records by the stockroom's
// own consignment rules (stockistShelf.ts, bundled in makerRules.js); the browser only says how many copies are left.
// Nothing here changes the stockroom: a count waits until the owner adds it. A card payment is an invoice pay link
// (invoicePay.js) on the shop's own account, so the card company says whether it was paid, never the page.
const crypto = require("crypto");
const { shelfOf, countShelf, stockistKey } = require("./makerRules");

const TOKEN = /^[a-f0-9]{48}$/;
const MAX_PAGES = 1000;
const MAX_BOOKS = 1000;
const MAX_MORE = 999;
const cleanIds = (ids) => [...new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === "string" && id && id.length <= 200 && !id.includes("/")))].slice(0, MAX_BOOKS);
const sameIds = (a, b) => a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n");

function stockistPageActions({ db, requireAdmin, hitLimit, LIMITS, siteLink, currency, shopName, readCatalogue, readRecords, cardLinks, tellOwner = async () => {}, now = () => new Date(), randomToken = () => crypto.randomBytes(24).toString("hex") }) {
  const pages = () => db.collection("stockistPages");
  const pageUrl = (token) => siteLink(`/track?stockist=${token}`);
  const paidFor = async (count) => (count?.taken ? count.taken.paid === true : count?.pay ? !!(await cardLinks.read(count.pay))?.paidAt : false);

  /** Changes the page as it stands now, or answers false when `when` says it has moved on. */
  const change = (ref, when, patch) => db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !when(snap.data())) return false;
    tx.set(ref, patch, { merge: true });
    return true;
  });

  /** Owner: "list" (keeping each page's titles up to date), "open", "close", and what they did with a count or an ask. */
  async function handleStockistPages(req, res) {
    if (!(await requireAdmin(req, res))) return;
    const op = req.body?.op;
    const key = stockistKey(req.body?.name);
    const say = (status, error, code) => res.status(status).json({ error, ...(code ? { code } : {}) });
    try {
      const docs = (await pages().limit(MAX_PAGES).get()).docs;
      if (op === "list") {
        const shops = new Map((Array.isArray(req.body?.shops) ? req.body.shops : []).map((s) => [stockistKey(s?.name), cleanIds(s?.bookIds)]));
        const out = await Promise.all(docs.map(async (d) => {
          const page = d.data();
          const ids = shops.get(page.key);
          if (ids && !sameIds(ids, page.bookIds || [])) await d.ref.set({ bookIds: ids }, { merge: true });
          const { pay, taken, ...count } = page.count || {};
          return { key: page.key, url: pageUrl(d.id), countedAt: page.countedAt || "", count: page.count ? { ...count, paid: await paidFor(page.count), payLink: pay || "" } : null, more: page.more || null };
        }));
        return res.status(200).json({ pages: out });
      }
      if (!key) return say(400, "Which stockist is this page for?");
      const mine = docs.filter((d) => d.data().key === key);
      if (op === "open") {
        const token = randomToken();
        const before = mine[0]?.data() || {};
        await pages().doc(token).create({ key, name: String(req.body.name).trim().slice(0, 200), bookIds: cleanIds(req.body?.bookIds), createdAt: now().toISOString(), countedAt: before.countedAt || "", count: before.count || null, more: before.more || null });
        // The old link stops working once the new one is saved.
        for (const d of mine) await d.ref.delete();
        return res.status(200).json({ page: { key, url: pageUrl(token) } });
      }
      const page = mine[0];
      if (!page) return say(404, "This stockist has no page any more.");
      const { count } = page.data();
      if (op === "close") {
        if (count && (await paidFor(count))) return say(409, "They paid for a count that isn't added yet. Add it first.");
        if (count?.pay) await cardLinks.close(count.pay);
        for (const d of mine) await d.ref.delete();
        return res.status(200).json({ ok: true });
      }
      if (op === "moreDone") {
        await change(page.ref, (p) => !!p.more && p.more.at === req.body?.at, { more: null });
        return res.status(200).json({ ok: true });
      }
      if (op !== "take" && op !== "done" && op !== "clear") return say(400, "Unknown action.");
      if (!count || count.id !== req.body?.id) return say(409, "They sent a newer count. Have a look at that one.", "changed");
      if (op === "take") {
        // From here the count can't change or be paid: what the owner files is exactly this.
        if (count.taken) return res.status(200).json({ paid: count.taken.paid === true });
        const link = count.pay ? await cardLinks.close(count.pay) : null;
        const taken = { at: now().toISOString(), paid: !!link?.paidAt };
        if (!(await change(page.ref, (p) => p.count?.id === count.id && !p.count.taken, { count: { ...count, taken } }))) return say(409, "This count changed a moment ago. Have a look again.", "changed");
        return res.status(200).json({ paid: taken.paid });
      }
      if (op === "clear") {
        const link = count.pay ? await cardLinks.close(count.pay) : null;
        if (link?.paidAt || count.taken?.paid) return say(409, "They paid for this count, so it has to be added.");
      }
      await change(page.ref, (p) => p.count?.id === count.id, { count: null });
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error("stockistPages failed:", err?.message || err);
      return say(502, "That didn't save. Please try again.");
    }
  }

  /** The stockist's page: "view", "count" (with or without paying), "pay" a count already sent, or ask for "more". */
  async function handleStockistPage(req, res) {
    if (!(await hitLimit(db, "status", req, LIMITS.status))) return res.status(429).json({ error: "Too many requests. Please wait a few minutes and try again." });
    const token = String(req.body?.token || "");
    const op = req.body?.op || "view";
    const say = (status, code) => res.status(status).json({ error: code === "not_found" ? "This page isn't open." : "That didn't go through.", code });
    if (!TOKEN.test(token)) return say(404, "not_found");
    try {
      const ref = pages().doc(token);
      const snap = await ref.get();
      if (!snap.exists) return say(404, "not_found");
      const page = snap.data();
      if (op === "pay") {
        if (!page.count || page.count.taken || page.count.id !== req.body?.id) return say(409, "changed");
        const url = await payFor(ref, token, page, page.count);
        return url ? res.status(200).json({ url }) : say(409, "cant_pay");
      }
      const wanted = new Set(page.bookIds || []);
      const books = (await readCatalogue()).filter((b) => wanted.has(b.id));
      const { states, missing } = await readRecords(books.map((b) => b.id));
      // Records that didn't load would read as "nothing on your shelf", and a count of that would be wrong.
      if (missing.length) return say(502, "unreachable");
      const shelf = shelfOf(books, states, page.key, currency());
      if (op === "count") return await takeCount(req, res, say, { ref, token, page, shelf });
      if (op === "more") {
        const asked = req.body?.want && typeof req.body.want === "object" ? req.body.want : {};
        const lines = shelf.map((t) => ({ bookId: t.bookId, title: t.title, qty: Object.hasOwn(asked, t.bookId) ? Math.floor(Number(asked[t.bookId])) : 0 })).filter((l) => l.qty > 0 && l.qty <= MAX_MORE);
        if (!lines.length) return say(400, "none");
        const more = { at: now().toISOString(), lines };
        await ref.set({ more }, { merge: true });
        await tellOwner({ key: page.key, name: page.name, more });
        return res.status(200).json({ more: publicMore(more) });
      }
      if (op !== "view") return say(400, "unknown");
      return res.status(200).json({ name: page.name, shop: await shopName(), titles: shelf, canPay: await cardLinks.ready().catch(() => false), count: await publicCount(page.count), more: publicMore(page.more) });
    } catch (err) {
      console.error("stockistPage failed:", err?.message || err);
      return say(502, "unreachable");
    }
  }

  const publicMore = (more) => (more ? { at: more.at, lines: more.lines.map(({ title, qty }) => ({ title, qty })) } : null);
  const publicCount = async (count) => (count ? { id: count.id, at: count.at, copies: count.copies, totals: count.totals, lines: count.lines.map(({ title, sold }) => ({ title, sold })), paid: await paidFor(count), added: !!count.taken, payable: payable(count) } : null);
  /** One currency, every price known, and something to pay. */
  const payable = (count) => !count.unpriced && count.totals.length === 1 && count.totals[0].due >= 0.5;

  /** The card page for a count, or "" when a card can't take it now. The count stays sent either way. */
  async function payFor(ref, token, page, count) {
    if (!payable(count)) return "";
    let pay = count.pay;
    if (!pay) {
      const [total] = count.totals;
      const label = count.copies === 1 ? "1 sold" : `${count.copies} sold`;
      const made = await cardLinks.make({ ref: `stockist:${token.slice(0, 16)}:${count.id}`, label: `${page.name}: ${label}`, amount: total.due, currency: total.currency }, "stockist page", { returnPath: `/track?stockist=${token}` });
      if (made.problem) return "";
      pay = made.token;
      if (!(await change(ref, (p) => p.count?.id === count.id && !p.count.taken && !p.count.pay, { count: { ...count, pay } }))) {
        await cardLinks.close(pay);
        return "";
      }
    }
    return (await cardLinks.open(pay)) || "";
  }

  async function takeCount(req, res, say, { ref, token, page, shelf }) {
    const had = req.body?.had && typeof req.body.had === "object" ? req.body.had : {};
    // The page they counted on must still be true: the same titles, copies and amount.
    if (Object.keys(had).length !== shelf.length || shelf.some((t) => had[t.bookId] !== t.had)) return say(409, "changed");
    const count = countShelf(shelf, req.body?.left && typeof req.body.left === "object" ? req.body.left : {});
    if (!count) return say(400, "numbers");
    const said = Array.isArray(req.body?.due) ? req.body.due : [];
    if (count.totals.length !== said.length || count.totals.some((t) => !said.some((s) => s?.currency === t.currency && Math.round(Number(s.due) * 100) === Math.round(t.due * 100)))) return say(409, "changed");
    const old = page.count || null;
    if ((old?.id || null) !== (req.body?.replaces || null) || old?.taken) return say(409, "changed");
    // A count they send again replaces the one waiting, unless that one has been paid.
    if (old?.pay && (await cardLinks.close(old.pay))?.paidAt) return say(409, "changed");
    const at = now();
    // The id becomes the ledger entry's own number in the stockroom, so adding the same count twice files it once.
    const next = count.copies ? { id: Math.max(at.getTime(), (old?.id || 0) + 1), at: at.toISOString(), ...count, pay: "", taken: null } : null;
    if (!(await change(ref, (p) => (p.count?.id || null) === (old?.id || null) && !p.count?.taken, { count: next, countedAt: at.toISOString() }))) return say(409, "changed");
    if (next) await tellOwner({ key: page.key, name: page.name, count: next });
    const url = next && req.body?.pay === true ? await payFor(ref, token, page, next).catch((err) => { console.error("stockist card page:", err?.message || err); return ""; }) : "";
    return res.status(200).json({ count: await publicCount(next), url, ...(req.body?.pay === true && next && !url ? { code: "cant_pay" } : {}) });
  }

  return { handleStockistPages, handleStockistPage };
}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** The owner's email about a count or an ask for more. */
function stockistNews({ name, count, more }, { link, money }) {
  const lines = count ? count.lines.map((l) => `${l.sold} × ${l.title}`) : more.lines.map((l) => `${l.qty} × ${l.title}`);
  const owed = count && !count.unpriced ? count.totals.map((t) => money(t.due, t.currency)).join(" + ") : "";
  const subject = (count ? `${name} counted its shelf: ${count.copies} sold` : `${name} would like more`).replace(/[\r\n]+/g, " ").slice(0, 180);
  const html = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;line-height:1.55;">
    <h2 style="margin:0 0 16px;">${esc(subject)}</h2>
    <ul style="margin:0 0 16px;padding-left:20px;">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
    ${owed ? `<p style="margin:0 0 16px;">For you: <strong>${esc(owed)}</strong>. Stockists shows whether they've paid.</p>` : ""}
    <p style="margin:0;"><a href="${esc(link)}">${count ? "Look at it in Stockists" : "Send them from Stockists"}</a></p></div>`;
  return { subject, html };
}

module.exports = { stockistPageActions, stockistNews, TOKEN };
