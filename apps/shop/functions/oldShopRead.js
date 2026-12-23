// Books › Import › "From your old shop's address" (plan 23.11): the admin types the old shop's web address and this
// reads the products it shows the public, answering them as a product file the browser previews like a chosen one.
// Nothing is saved here. The reader is moving/oldShop.mjs, a copy of the platform's services/moving/oldShop.js (the
// same one setup uses), with its careful fetch: public https names only, pinned to the checked address, redirects
// checked hop by hop, 15 seconds and 5 MB at most. Admin only, and a few reads per ten minutes.
"use strict";
const { publicHttps } = require("./photoImport");

/** How many product reads `systemStatus/oldShopScans` keeps, newest first. */
const KEPT_SCANS = 20;

/**
 * One product read as the platform's control room shows it (a live shop's record, Brought over): the old shop's address,
 * whether it read, how many products, and whether the old shop stopped answering part way. Never the products themselves.
 */
function scanEntry(address, answer, at) {
  const host = String(answer?.host || address).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").slice(0, 200);
  if (!answer?.ok) return { at, host, ok: false, message: String(answer?.message ?? "").slice(0, 300) };
  const notes = Array.isArray(answer.notes) ? answer.notes : [];
  return {
    at, host, ok: true, products: Number(answer.products) || 0,
    ...(typeof answer.forSale === "number" ? { forSale: answer.forSale } : {}),
    stockShown: answer.stockShown === true,
    partial: notes.some((n) => /stopped answering/.test(String(n))),
  };
}

/** Keeps the scan in `systemStatus/oldShopScans` (the newest KEPT_SCANS). A failure here never fails the read. */
async function recordScan(db, entry) {
  const ref = db.doc("systemStatus/oldShopScans");
  await db.runTransaction(async (tx) => {
    const kept = (await tx.get(ref)).data()?.scans;
    tx.set(ref, { scans: [entry, ...(Array.isArray(kept) ? kept : [])].slice(0, KEPT_SCANS), at: entry.at });
  });
}

/** { status, body } for one read: the address checked, the rate limit, then `read(address)` and the answer's `fields`. */
async function oneRead(body, { allow, read, record = null, now = () => new Date() }, fields, fallback) {
  const address = typeof body?.address === "string" ? body.address.trim() : "";
  if (!address) return { status: 400, body: { error: "Type your old shop's web address, like yourshop.com." } };
  if (!(await allow())) return { status: 429, body: { error: "That's a lot of reads in a short time. Wait a few minutes and try again." } };
  const answer = await read(address, body);
  if (record) await Promise.resolve().then(() => record(scanEntry(address, answer, now().toISOString()))).catch((err) => console.error("oldShopScans not kept:", err?.message || err));
  if (!answer?.ok) return { status: 400, body: { error: answer?.message || fallback } };
  return { status: 200, body: Object.fromEntries(fields.map((f) => [f, answer[f]])) };
}

/**
 * Books › Import: `read(address)` is the copied readOldShop; `allow()` the rate limit. The bring-over page asks in parts
 * (`parts`, then `cursor` with the last answer's `next`), and only its first part is kept for the control room.
 */
const handleOldShopRead = (body, deps) => oneRead(body, body?.cursor ? { ...deps, record: null } : deps, ["host", "csv", "products", "forSale", "stockShown", "notes", "groups", "next", "currency", "of"], "We couldn't read the products at that address.");

/** The bring-over page (23 December 2026): the shop's own details, its collections and its posts. Shares the rate limit. */
const handleOldDetailsRead = (body, deps) => oneRead(body, deps, ["host", "name", "about", "logo", "email", "phone", "social", "feeds", "services"], "We couldn't read that shop's details.");
const handleOldCollectionsRead = (body, deps) => oneRead(body, deps, ["host", "collections", "more"], "We couldn't read that shop's collections.");
const handleOldPostsRead = (body, deps) => oneRead(body, deps, ["host", "posts"], "We couldn't read that shop's posts.");

/**
 * Settings › General › Check your old links (plan 23.8): the old shop's page addresses from its public site map
 * (moving/oldLinks.mjs, a copy of services/moving/oldLinks.js). Shares the old-shop rate limit.
 */
const handleOldLinksRead = (body, deps) => oneRead(body, deps, ["host", "paths", "notes"], "We couldn't read your old shop's pages.");

/**
 * Settings › General › URL redirects › Bring pages over (plan 23.6): the old shop's own pages at `paths` (from the
 * old-link check), each rebuilt with an allow-list (moving/oldPages.mjs, a copy of services/moving/oldPages.js) for the
 * admin to save as drafts. Shares the old-shop rate limit.
 */
const handleOldPagesRead = (body, deps) => {
  if (!Array.isArray(body?.paths) || !body.paths.length || body.paths.length > 50 || !body.paths.every((p) => typeof p === "string" && p.length <= 500)) {
    return Promise.resolve({ status: 400, body: { error: "Choose which old pages to bring over." } });
  }
  return oneRead(body, deps, ["host", "pages", "shelves", "skipped"], "We couldn't read your old shop's pages.");
};

/** How many pictures one ask copies. */
const MAX_PICTURES = 20;

/**
 * The bring-over page: the old shop's logo and collection photos into this shop's own files, with the photo importer's
 * rules (functions/photoImport.js: public https addresses only, pictures only, under 20 MB). `copy(url)` answers the new
 * address; one that can't be read is left out, so nothing here ever shows a picture that goes when the old shop does.
 */
async function handlePictureCopies(body, { allow, copy }) {
  const urls = [...new Set(Array.isArray(body?.urls) ? body.urls : [])];
  if (!urls.length || urls.length > MAX_PICTURES || !urls.every((u) => typeof u === "string" && u.length <= 2000 && publicHttps(u))) {
    return { status: 400, body: { error: "Those pictures can't be copied." } };
  }
  if (!(await allow())) return { status: 429, body: { error: "That's a lot of reads in a short time. Wait a few minutes and try again." } };
  const copies = {};
  await Promise.all(urls.map(async (url) => {
    try { copies[url] = await copy(url); } catch (err) { console.warn("old picture left out:", err?.message || err); }
  }));
  return { status: 200, body: { copies } };
}

/** The copied readers, loaded on first use (the server is CommonJS; the copies are ES modules). */
const readOldShop = async (address, body) => (await import("./moving/oldShop.mjs")).readOldShop(address, body?.parts ? { parts: true, cursor: String(body.cursor ?? "") } : {});
const readOldDetails = async (address) => (await import("./moving/oldDetails.mjs")).readOldDetails(address);
const readOldCollections = async (address) => (await import("./moving/oldCollections.mjs")).readOldCollections(address);
const readOldPosts = async (address, body) => (await import("./moving/oldPosts.mjs")).readOldPosts(address, { blogs: body?.blogs, feeds: body?.feeds });
const readOldLinks = async (address) => (await import("./moving/oldLinks.mjs")).readOldLinks(address);
const readOldPages = async (address, body) => (await import("./moving/oldPages.mjs")).readOldPages(address, body?.paths, body?.shelves === true ? { shelves: true } : {});

module.exports = { handlePictureCopies, scanEntry, recordScan, KEPT_SCANS, handleOldShopRead, handleOldLinksRead, handleOldPagesRead, handleOldDetailsRead, handleOldCollectionsRead, handleOldPostsRead, readOldDetails, readOldCollections, readOldPosts, readOldShop, readOldLinks, readOldPages };
