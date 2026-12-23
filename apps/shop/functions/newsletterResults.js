// Marketing › Newsletter › one issue: who opened it, who clicked, who bought, and what they bought.
//
//   newsletterIssues/{id}/sent/{h}   gains openedAt, firstClickAt, clickedAt, links: [key]   (h = optOutId, never the address)
//   newsletterIssues/{id}.results    { opened, clicked, bought, sold, items, links, at, final }, worked out when the owner looks
//
// Links to the shop's own pages carry the issue, the person's hash and a signature (`nl=<hash>.<sign>.<link key>`), so
// nothing goes through a forwarding address: the page itself tells the server (`newsletterClick`), which also means the
// link checkers inside email apps don't count as people. Links to other websites are left alone and not counted.
// An open is a small picture (`newsletterOpen`, answered by downloadDigitalAsset's address). Some email apps load every
// picture, others none, so opens are a guide and nothing is decided on them.
// Bought is read from paid orders afterwards. No payment code knows about newsletters.

const crypto = require("crypto");
const { cleanAcquisition } = require("./acquisition");

const DAY = 86_400_000;
const BUY_DAYS = 7;
const CLICK_DAYS = 30; // clicks later than this after sending aren't followed up
const FRESH_MS = 10 * 60 * 1000;
const MAX_ORDERS = 5000;
const MAX_CLICKERS = 5000;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const HASH = /^[A-Za-z0-9_-]{8,128}$/;
const KEY = /^(b|p[0-2]|m\d{1,2})$/;
const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

const signOf = (secret, issue, hash) => crypto.createHmac("sha256", String(secret)).update(`newsletter:${issue}:${hash}`).digest("hex").slice(0, 32);
function signedBy(secret, issue, hash, sign) {
  if (!secret || !ID.test(issue) || !HASH.test(hash) || !/^[a-f0-9]{32}$/.test(sign)) return false;
  return crypto.timingSafeEqual(Buffer.from(signOf(secret, issue, hash)), Buffer.from(sign));
}

/** One person's links in one issue. `openLink(params)` makes the picture's address. Pure. */
function trackerFor({ secret, siteUrl, openLink }) {
  const shop = new URL(siteUrl);
  return (issue, hash) => {
    const sign = signOf(secret, issue, hash);
    return {
      url(raw, key) {
        let url;
        try { url = new URL(raw); } catch { return raw; }
        if (url.host !== shop.host) return raw;
        url.searchParams.set("utm_source", "newsletter");
        url.searchParams.set("utm_medium", "email");
        url.searchParams.set("utm_campaign", issue);
        url.searchParams.set("nl", `${hash}.${sign}.${key}`);
        return url.toString();
      },
      pixel: openLink({ open: issue, r: hash, t: sign }),
    };
  };
}

/** Writes what one person did, only for an issue that really went to them. */
async function noteReader(db, { issue, hash, key = "" }, now) {
  const ref = db.collection("newsletterIssues").doc(issue).collection("sent").doc(hash);
  const at = new Date(now).toISOString();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const had = snap.data();
    const patch = had.openedAt ? {} : { openedAt: at };
    if (key) {
      Object.assign(patch, { clickedAt: at }, had.firstClickAt ? {} : { firstClickAt: at });
      if (!(had.links || []).includes(key)) patch.links = [...(had.links || []), key].slice(0, 40);
    }
    if (Object.keys(patch).length) tx.update(ref, patch);
    return true;
  });
}

const millis = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : Date.parse(String(v || "")) || 0);
const within = (from, at) => from > 0 && at >= from && at - from <= BUY_DAYS * DAY;
const cents = (n) => Math.round(n * 100) / 100;

/** What an order's goods came to after its discount and any refund, line by line, in the shop's money. Pure. */
function goodsSold(order) {
  const lines = (Array.isArray(order.items) ? order.items : []).map((i) => ({
    id: String(i.itemId || i.bookId || i.id || ""), title: String(i.title || "Item").slice(0, 200),
    quantity: Math.max(0, Number(i.quantity) || 0), value: Math.max(0, (Number(i.price) || 0) * (Number(i.quantity) || 0)),
  }));
  const goods = lines.reduce((sum, l) => sum + l.value, 0);
  const off = goods ? Math.min(1, Math.max(0, (Number(order.discount) || 0) / goods)) : 0;
  const charged = Number(order.expectedAmountMinor) || 0;
  const back = charged ? Math.min(1, Math.max(0, (Number(order.refundedAmountMinor) || 0) / charged)) : 0;
  return lines.map((l) => ({ ...l, value: l.value * (1 - off) * (1 - back) }));
}

/** The order counts for a click made at most 7 days before it (the person's first click or their latest). */
const boughtAfter = (reader, at) => within(millis(reader?.firstClickAt), at) || within(millis(reader?.clickedAt), at);

/**
 * Which orders this issue sold. `readers` is hash -> their record; `laterClick(hash, from, at)` says whether a newer
 * issue was clicked in between: the last newsletter clicked gets the sale, so one sale is never counted twice.
 */
async function salesOf({ issueId, orders, readers, optOutId, laterClick }) {
  const items = new Map();
  const people = new Set();
  let sold = 0;
  for (const order of orders) {
    if (!order || order.isTest || order.sandboxPayment || order.practiceOrder) continue;
    if (!["paid", "partially_refunded"].includes(order.paymentStatus)) continue;
    const at = millis(order.paidAt) || millis(order.createdAt);
    const email = String(order.customer?.email || "").trim().toLowerCase();
    const hash = email ? optOutId(email) : "";
    const from = cleanAcquisition(order.acquisition);
    const tagged = from?.source === "newsletter" ? from.campaign : "";
    if (tagged && tagged !== issueId) continue;
    const byPerson = !!hash && boughtAfter(readers.get(hash), at);
    if (!byPerson && !(tagged === issueId && within(millis(from.firstSeenAt), at))) continue;
    if (!tagged && await laterClick(hash, at)) continue;
    people.add(email || order.id);
    for (const line of goodsSold(order)) {
      sold += line.value;
      const row = items.get(line.id || line.title) || { id: line.id, title: line.title, quantity: 0, amount: 0 };
      row.quantity += line.quantity;
      row.amount += line.value;
      items.set(line.id || line.title, row);
    }
  }
  return {
    bought: people.size, sold: cents(sold),
    items: [...items.values()].map((r) => ({ ...r, amount: cents(r.amount) })).sort((a, b) => b.amount - a.amount).slice(0, 10),
  };
}

/** What each counted link is called on the page. Pure. */
function linkLabel(issue, key) {
  if (key === "b") return `“${issue.buttonText || "Read more"}”`;
  if (key.startsWith("p")) return (issue.items || [])[Number(key.slice(1))]?.title || "A product";
  const url = linksIn(issue.body)[Number(key.slice(1))];
  try { const u = new URL(url); const words = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() || "").replace(/[-_]+/g, " "); return words ? words[0].toUpperCase() + words.slice(1) : "Your home page"; } catch { return "A link in the message"; }
}

/** Web addresses typed in the message, in order. A full stop or bracket after one isn't part of it. Pure. */
const LINK = /https:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]]/g;
const linksIn = (text) => String(text || "").match(LINK) || [];

/** Works out one issue's results and keeps them on it. `issues` are the newer ones that may have taken a sale. */
async function issueResults({ db, id, issue, issues, optOutId, now }) {
  const ref = db.collection("newsletterIssues").doc(id);
  const sentTo = ref.collection("sent");
  const [openedSnap, clickedSnap] = await Promise.all([
    sentTo.where("openedAt", ">", "").count().get(), sentTo.where("clickedAt", ">", "").limit(MAX_CLICKERS).get(),
  ]);
  const readers = new Map(clickedSnap.docs.map((d) => [d.id, d.data()]));
  const links = new Map();
  for (const r of readers.values()) for (const key of r.links || []) links.set(key, (links.get(key) || 0) + 1);

  const start = millis(issue.startedAt) || millis(issue.createdAt);
  const end = (millis(issue.finishedAt) || now) + (CLICK_DAYS + BUY_DAYS) * DAY;
  let sales = { bought: 0, sold: 0, items: [] };
  if (readers.size) {
    const orders = await db.collection("orders").where("createdAt", ">=", new Date(start).toISOString()).where("createdAt", "<=", new Date(end).toISOString())
      .select("items", "customer", "discount", "paymentStatus", "paidAt", "createdAt", "isTest", "sandboxPayment", "practiceOrder", "expectedAmountMinor", "refundedAmountMinor", "acquisition")
      .limit(MAX_ORDERS).get();
    const newer = issues.filter((i) => i.id !== id && i.tracked && millis(i.startedAt) > start);
    const laterClick = async (hash, at) => {
      if (!hash) return false;
      for (const other of newer) {
        if (millis(other.startedAt) > at) continue;
        const snap = await db.collection("newsletterIssues").doc(other.id).collection("sent").doc(hash).get();
        if (snap.exists && boughtAfter(snap.data(), at)) return true;
      }
      return false;
    };
    sales = await salesOf({ issueId: id, orders: orders.docs.map((d) => ({ id: d.id, ...d.data() })), readers, optOutId, laterClick });
  }
  const results = {
    opened: openedSnap.data().count, clicked: readers.size, ...sales,
    links: [...links].map(([key, count]) => ({ label: linkLabel(issue, key), count })).sort((a, b) => b.count - a.count).slice(0, 8),
    at: new Date(now).toISOString(), final: now > end,
  };
  await ref.update({ results });
  return results;
}

/** Brings the figures up to date for one issue, or for the newest few. An issue sent before counting began has none. */
async function refreshResults({ db, id = "", optOutId, now = Date.now(), max = 5 }) {
  const snap = await db.collection("newsletterIssues").orderBy("createdAt", "desc").limit(30).get();
  const issues = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (id && !issues.some((i) => i.id === id)) {
    const one = await db.collection("newsletterIssues").doc(id).get();
    if (one.exists) issues.push({ id, ...one.data() });
  }
  const due = issues.filter((i) => i.tracked && i.startedAt && (id ? i.id === id : true)).slice(0, max);
  const out = {};
  for (const issue of due) {
    const kept = issue.results;
    out[issue.id] = kept && (kept.final || now - millis(kept.at) < FRESH_MS) ? kept : await issueResults({ db, id: issue.id, issue, issues, optOutId, now });
  }
  return out;
}

/** The two public doors: a page opened from a newsletter, and the picture inside it. Neither ever says more than yes. */
function newsletterReaderActions({ db, hitLimit, LIMITS, secret, now = Date.now }) {
  return {
    async newsletterClick(req, res) {
      if (!(await hitLimit(db, "newsletter-click", req, LIMITS.newsletterClick))) return res.status(429).json({ error: "too_many" });
      const [hash = "", sign = "", key = ""] = String(req.body?.reader || "").slice(0, 200).split(".");
      const issue = String(req.body?.issue || "");
      try {
        if (KEY.test(key) && signedBy(await secret(), issue, hash, sign)) await noteReader(db, { issue, hash, key }, now());
      } catch (err) { console.warn("newsletterClick failed:", err.message); }
      return res.status(200).json({ ok: true });
    },
    async newsletterOpen(req, res) {
      const issue = String(req.query.open || ""), hash = String(req.query.r || "");
      try {
        if (signedBy(await secret(), issue, hash, String(req.query.t || ""))) await noteReader(db, { issue, hash }, now());
      } catch (err) { console.warn("newsletterOpen failed:", err.message); }
      res.set("Content-Type", "image/gif");
      res.set("Cache-Control", "no-store");
      return res.status(200).send(PIXEL);
    },
  };
}

/** Privacy: what one person did with each newsletter, for their copy and for removing it. */
async function readerHistory(db, hash) {
  const issues = await db.collection("newsletterIssues").select("subject").limit(500).get();
  if (!issues.docs.length) return [];
  const found = await db.getAll(...issues.docs.map((d) => db.collection("newsletterIssues").doc(d.id).collection("sent").doc(hash)));
  return found.map((d, i) => ({ snap: d, subject: issues.docs[i].data().subject || "" })).filter((r) => r.snap.exists);
}

module.exports = { trackerFor, signedBy, noteReader, goodsSold, salesOf, linkLabel, linksIn, LINK, refreshResults, newsletterReaderActions, readerHistory };
