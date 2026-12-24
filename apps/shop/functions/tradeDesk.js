// Wholesale (Customers › Trade accounts): the shop-wide trade rules, and what the trade order page (/account/trade) asks for.
//
//   tradeRules/main       { percentOff, steps, minFirst, minNext, asks }        the owner writes it; rules in shared/tradeRules.ts
//   stockists/{email}     status "asked" { name, note, createdAt }              a shop that asked to join; never priced as one
//
// Prices are private until someone signs in as an approved shop, and the page's figures are only for show: priceOrder
// reads the rules, the account and the product's own trade price again for every order.
"use strict";

const { cleanTradeRules, countsAsTradeOrder, piecesByProduct, tradeMinimum, tradeShort, tradeUnitPrice } = require("./shared/tradeRules");
const { idOf, loadStockist, validId } = require("./stockists");
const { extraChoice } = require("./shared/extraFeatures");

const ASK_LIMITS = { name: 120, note: 500 };
const MAX_PRODUCTS = 2000;
const CHUNK = 200;
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function loadTradeRules(db) {
  const snap = await db.collection("tradeRules").doc("main").get();
  return cleanTradeRules(snap.exists ? snap.data() : null);
}

/** Whether a shop may ask for an account: the owner lets them, and Trade accounts isn't switched off (Extra features). */
async function takesAsks(db, rules) {
  return rules.asks === true && extraChoice((await db.collection("settings").doc("website").get()).data(), "trade") !== false;
}

/** Has this shop never bought here before? `except` is the order being priced. */
async function isFirstTradeOrder(db, id, except = "") {
  const found = await db.collection("orders").where("stockistId", "==", id).limit(100).get();
  return !found.docs.some((d) => d.id !== except && countsAsTradeOrder(d.data()));
}

/** The smallest order this shop may place now. Orders are only counted when the two amounts differ. */
async function minimumFor(db, id, rules, except = "") {
  return tradeMinimum(rules, rules.minFirst !== rules.minNext && await isFirstTradeOrder(db, id, except));
}

/**
 * What priceOrder needs for a trade order: `price(line)` is one line's trade price or null, and `short(items)` is how much
 * more has to be bought (0 when the order is large enough).
 */
async function tradePricer(db, stockist, order, orderId, ownPrice) {
  const rules = await loadTradeRules(db);
  const pieces = piecesByProduct(order.items);
  return {
    price: async ({ id, book, variant, basePrice }) => tradeUnitPrice({ book, variant, basePrice, own: await ownPrice(id), quantity: pieces.get(id) || 1 }, rules),
    minimum: async (goods) => {
      if (!rules.minFirst && !rules.minNext) return null;
      const minimum = await minimumFor(db, stockist.id, rules, orderId);
      const short = tradeShort(goods, minimum);
      return short > 0 ? { minimum, short } : null;
    },
  };
}

function tradeActions({ db, LIMITS, hitLimit, requireAdmin, orderRequestIdentity, siteLink, shopName, sendEmail, claimEmailSend, ownerEmail, emailBrand, escapeHtml, risoLayout, risoButton, now = () => new Date() }) {
  const signedIn = async (req) => {
    const who = await orderRequestIdentity(req);
    return who && who.email_verified === true && validId(idOf(who.email)) ? idOf(who.email) : "";
  };
  const guarded = (work) => async (req, res) => {
    if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
    try {
      const email = await signedIn(req);
      if (!email) return res.status(401).json({ error: "sign_in" });
      return res.status(200).json(await work(email, req.body || {}));
    } catch (err) {
      if (err?.status) return res.status(err.status).json({ error: err.message });
      console.error("Trade page failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  };

  /** Each product's own trade price: the asked ids (checkout's bag), or every product on sale (the trade order page). */
  async function ownPrices(asked) {
    const ids = asked || (await db.collection("books").where("status", "==", "published").limit(MAX_PRODUCTS).get()).docs.map((d) => d.id);
    const own = {};
    for (let i = 0; i < ids.length; i += CHUNK) {
      const part = ids.slice(i, i + CHUNK);
      const docs = await Promise.all(part.map((id) => db.collection("books").doc(id).collection("private").doc("admin").get()));
      docs.forEach((d, n) => { const price = d.exists ? Number(d.data()?.wholesalePrice) : 0; if (price > 0) own[part[n]] = price; });
    }
    return own;
  }

  // Action "tradeSheet" { ids? }: the signed-in shop's own prices, or where they stand when they aren't approved.
  const handleTradeSheet = guarded(async (email, body) => {
    const [stockist, rules] = await Promise.all([loadStockist(db, email), loadTradeRules(db)]);
    if (!stockist) {
      const status = (await db.collection("stockists").doc(email).get()).data()?.status;
      return { state: status === "asked" ? "asked" : "none", asks: await takesAsks(db, rules) };
    }
    const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((id) => typeof id === "string" && id && id.length <= 160 && !id.includes("/")))].slice(0, 60) : null;
    const [minimum, own] = await Promise.all([minimumFor(db, stockist.id, rules), ownPrices(ids)]);
    return { state: "approved", name: stockist.name, terms: stockist.terms, percentOff: rules.percentOff, steps: rules.steps, minimum, own };
  });

  // Action "tradeAsk" { name, note }: a signed-in shop asks for trade prices. Asking twice changes nothing.
  const handleTradeAsk = guarded(async (email, body) => {
    const name = text(body.name, ASK_LIMITS.name).replace(/\s+/g, " ");
    if (!name) throw Object.assign(new Error("name"), { status: 400 });
    if (!(await takesAsks(db, await loadTradeRules(db)))) throw Object.assign(new Error("closed"), { status: 409 });
    const ref = db.collection("stockists").doc(email);
    const note = text(body.note, ASK_LIMITS.note);
    const made = await db.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref, { name, note, status: "asked", terms: 0, createdAt: now().toISOString() });
      return true;
    });
    if (made) {
      // The ask is saved whether or not this email goes; the shop-wide email limit applies.
      try {
        if (await claimEmailSend(db, "ownerNotify", `trade-${email}`, { failOpen: true })) {
          await sendEmail({
            to: ownerEmail(), subject: `${name} asked for a trade account`.replace(/[\r\n]+/g, " "), queue: "trade-ask",
            html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;line-height:1.55;"><h2 style="margin:0 0 16px;">${escapeHtml(name)} would like to buy from you at trade prices</h2><p style="margin:0 0 16px;">${escapeHtml(email)}</p>${note ? `<p style="margin:0 0 16px;">${escapeHtml(note).replace(/\r?\n/g, "<br>")}</p>` : ""}<p style="margin:0;"><a href="${escapeHtml(siteLink("/admin#trade"))}">Say yes or no</a></p></div>`,
          });
        }
      } catch (err) { console.error("trade ask not emailed:", err?.message || err); }
    }
    return { state: "asked" };
  });

  // Action "tradeWelcome" { email }: after the owner says yes, tells the shop once where to order.
  async function handleTradeWelcome(req, res) {
    try { await requireAdmin(req); } catch { return res.status(403).json({ error: "Admin access required." }); }
    try {
      const id = idOf(req.body?.email);
      const stockist = await loadStockist(db, id);
      if (!stockist) return res.status(404).json({ error: "That shop isn't approved." });
      const ref = db.collection("stockists").doc(id);
      const first = await db.runTransaction(async (tx) => {
        if ((await tx.get(ref)).data()?.toldAt) return false;
        tx.set(ref, { toldAt: now().toISOString() }, { merge: true });
        return true;
      });
      if (!first) return res.status(200).json({ sent: false });
      const brand = await emailBrand();
      const shop = text(brand.shopName || shopName(), 120);
      const lines = ["Your trade prices are on. Sign in with this email address to see them and place an order.", stockist.terms ? `You can order now and pay within ${stockist.terms} days.` : "You pay by card when you order."];
      try {
        await sendEmail({
          to: id, subject: `Your trade account with ${shop} is ready`.replace(/[\r\n]+/g, " "), queue: "trade-welcome",
          html: risoLayout(`<h2 style="margin:0 0 12px;">You can now order from ${escapeHtml(shop)} at trade prices</h2>${lines.map((t) => `<p style="margin:0 0 12px;">${escapeHtml(t)}</p>`).join("")}<div style="margin:16px 0 0;">${risoButton(escapeHtml(siteLink("/account/trade")), "Start an order", brand.accent, brand.theme)}</div>`, { ...brand, shopName: shop }),
        });
      } catch (err) {
        // Not sent: the owner can press it again.
        await ref.set({ toldAt: null }, { merge: true });
        throw err;
      }
      return res.status(200).json({ sent: true });
    } catch (err) {
      console.error("trade welcome failed:", err?.message || err);
      return res.status(500).json({ error: "The email didn't go. Please try again." });
    }
  }

  return { handleTradeSheet, handleTradeAsk, handleTradeWelcome };
}

module.exports = { loadTradeRules, minimumFor, tradePricer, tradeActions };
