// Password pages (plan "Studio to Shopify/Squarespace level", phase 5, 2 December 2026). A page Studio marks "Ask for a
// password" is saved with status "password", which no rule lets a shopper read, so it never reaches the site snapshot.
// Its password sits apart in admin-only `pagePasswords/{pageId}` (so publishing the page later can't show it). The page
// asks here: anyone learns its title (for the password box); only the right password gets its words.
//
// Guessing is slowed twice: per visitor (their address) and per page (whoever asks), and a wrong answer looks the same
// whatever was wrong.
const crypto = require("crypto");

const PUBLIC_PAGE_PASSWORD_ACTIONS = Object.freeze(["pagePassword"]);
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;
const MAX_PASSWORD = 100;
const MINUTE = 60_000;
/** Tries one visitor may make in 15 minutes, and tries one page takes from everyone in an hour. */
const VISITOR_TRIES = { max: 12, windowMs: 15 * MINUTE };
const PAGE_TRIES = { max: 200, windowMs: 60 * MINUTE };

/** Same password, in time that doesn't depend on where they differ. */
function samePassword(given, kept) {
  const a = crypto.createHash("sha256").update(String(given)).digest();
  const b = crypto.createHash("sha256").update(String(kept)).digest();
  return crypto.timingSafeEqual(a, b);
}

function pagePasswordActions({ db, hitLimit }) {
  const fail = (res, status, error, code) => res.status(status).json({ error, code });

  async function handlePublic(req, res) {
    try {
      return await answer(req, res);
    } catch (err) {
      console.error("pagePassword failed:", err?.message || err);
      return fail(res, 500, "Something went wrong. Please try again.", "failed");
    }
  }

  async function answer(req, res) {
    res.set("Cache-Control", "private, no-store");
    const slug = String(req.body?.slug || "").toLowerCase();
    if (!SLUG.test(slug)) return fail(res, 404, "There's no page here.", "not_found");
    const found = await db.collection("pages").where("slug", "==", slug).where("status", "==", "password").limit(1).get();
    const doc = found.docs[0];
    if (!doc) return fail(res, 404, "There's no page here.", "not_found");
    const p = doc.data() || {};
    const shown = { id: doc.id, slug, title: String(p.title || "") };
    const given = typeof req.body?.password === "string" ? req.body.password.slice(0, MAX_PASSWORD) : "";
    if (!given) return res.status(200).json({ locked: true, page: shown });
    if (!(await hitLimit(db, "pagePassword", req, VISITOR_TRIES))
      || !(await hitLimit(db, "pagePasswordPage", req, PAGE_TRIES, { key: `page:${doc.id}` }))) {
      return fail(res, 429, "Too many tries. Please wait a few minutes and try again.", "too_many");
    }
    const kept = (await db.collection("pagePasswords").doc(doc.id).get()).data()?.password;
    if (typeof kept !== "string" || !kept || !samePassword(given, kept)) return res.status(200).json({ locked: true, wrong: true, page: shown });
    return res.status(200).json({ locked: false, page: { ...shown, body: String(p.body || ""), seoTitle: p.seoTitle || "", metaDescription: p.metaDescription || "", updatedAt: p.updatedAt || "" } });
  }

  return { handlePublic };
}

module.exports = { pagePasswordActions, PUBLIC_PAGE_PASSWORD_ACTIONS, samePassword, MAX_PASSWORD };
