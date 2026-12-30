// Selling on marketplaces (ads and channels plan, stage 4): the shop's side of the platform's marketplaces service
// (LMB-PLATFORM services/marketplaces, PLATFORM_MARKETPLACES_URL). The owner lists products from Channels › eBay and Amazon; what
// sells there arrives in Orders like any other order, the copies leave the same stock the website sells from, and the
// tracking goes back. The sale, the payment and every refund happen at the marketplace.
//
//   body { action: "marketplaces", step, ... } (admin only)
//     status                               the places on offer, their listings, the uplift and what went wrong
//     ready { place }                      what is still missing there, in plain words
//     prepare { place, productId, categoryId?, words? }  categories, the details it asks for (filled in), price and copies
//                                          at Amazon instead the pages there each choice could go on ({ byPage, choices });
//                                          with variantId, only that choice
//     list { place, productId, condition, pages: { variantId: page } }  at Amazon
//     list { place, productId, condition, categoryId, categoryName, details, policies? }
//     end { place, productIds }
//     markup { place, percent }            what is added to every price there; listed products follow at once
//
// Kept in `marketplaces/<place>` (server only): { listed: { productId: [ids of the products inside a set] }, markup,
// since, mark, syncAt, checkedAt, problem, erased: [buyer], untold: { orderId: true } }. A shop that never listed anything has no document, and
// the regular look (`look`, inside socialPostSweep) stops there.
//
// **An order from a marketplace** is `orders/EBAY-<their number>` with `source: "ebay"` and
// `marketplace: { place, orderId, fee, collectedTax, buyer, lines }`. The id is made from their number, so reading the
// same sale twice can never make two orders or take the stock twice. It has no email address: these places write to their
// own buyers and allow no marketing to them. Amazon also wants a buyer's name and address gone 30 days after delivery
// (`forgetSent`). `fee` is null while the place hasn't said what it kept (Amazon says a day or two later).
const { readBooks, writeStock } = require("./inventory");
const { leftTheShop } = require("./refundRestock");
const { addressKey } = require("./fulfillmentGuard");
const { addressMissing } = require("./shared/addressRules");
const { shopCountry, shopCurrency } = require("./shopMoney");
const { MAX_MARKUP, whyNot, linesOf, listingOf, filledIn, partsOf } = require("./marketplaceCatalog");

const PLACE_NAMES = Object.freeze({ ebay: "eBay", amazon: "Amazon" });
/** Places with one shared page for each product: the owner picks the page, and no words or photos are sent. */
const BY_PAGE = new Set(["amazon"]);
/** Places that want a buyer's name and address gone, this long after the parcel left (30 days after delivery is their limit). */
const FORGET_AFTER_MS = Object.freeze({ amazon: 30 * 24 * 60 * 60 * 1000 });
const nameOf = place => PLACE_NAMES[place] || place;
const orderIdOf = (place, id) => `${place.toUpperCase()}-${String(id).replace(/[^A-Za-z0-9_-]/g, "-")}`.slice(0, 80);
/** Every listed product is compared with the marketplace at least this often; a change to one goes out at once. */
const FULL_SYNC_MS = 60 * 60 * 1000;
const FIRST_LOOK_MS = 60 * 60 * 1000;
const DOC_ID = /^[A-Za-z0-9_-]{1,64}$/;
const cents = n => Math.round((Number(n) || 0) * 100) / 100;
const minor = n => Math.round((Number(n) || 0) * 100);
/** "Canada", as checkout saves it, from the two letters a marketplace sends. */
const countryName = code => { try { return /^[A-Z]{2}$/.test(code) ? new Intl.DisplayNames("en", { type: "region" }).of(code) : ""; } catch { return code; } };
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

class StepError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const bad = message => new StepError(400, "bad_request", message);

function marketplaceActions({ url, shopId, serviceKey, requireAdmin, db, siteUrl, shopFrom, shopName = async () => "", weightOf = () => null, formatOf = book => book?.format || "", rates = async () => ({}), fetch = globalThis.fetch, now = () => Date.now(), timeoutMs = 60000 }) {
  const iso = (ms = now()) => new Date(ms).toISOString();
  const address = () => (typeof url === "function" ? url() : url);
  const site = () => (typeof siteUrl === "function" ? siteUrl() : siteUrl).replace(/\/+$/, "");
  const placeRef = place => db.collection("marketplaces").doc(place);
  const read = async place => { const snap = await placeRef(place).get(); return snap.exists ? snap.data() || {} : null; };
  const patch = (place, make) => db.runTransaction(async tx => {
    const snap = await tx.get(placeRef(place));
    const change = make(snap.exists ? snap.data() || {} : {});
    if (change) tx.set(placeRef(place), { ...(snap.exists ? snap.data() : {}), ...change, updatedAt: iso() });
  });

  async function platform(op, args) {
    const key = serviceKey();
    if (!address()) throw new StepError(409, "off", "Selling on marketplaces isn't available for this shop yet.");
    if (!key) throw new StepError(503, "not_connected", "This shop isn't connected to the platform yet.");
    let response;
    try {
      response = await fetch(`${address()}/shop`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shop-Id": shopId(), Authorization: `Bearer ${key}` },
        body: JSON.stringify({ op, args }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      console.error("Marketplaces service unreachable:", err?.message || err);
      throw new StepError(502, "unreachable", "That didn't get an answer. Try again in a minute.");
    }
    const answer = await response.json().catch(() => null);
    if (!response.ok) throw new StepError(response.status >= 400 && response.status < 500 ? response.status : 502, answer?.error?.code || "platform_error", answer?.error?.message || "That didn't work just now. Try again in a minute.");
    return answer ?? {};
  }

  /** Books by id, with the parts of any set among them. */
  async function booksOf(ids) {
    const books = new Map();
    const load = async some => {
      for (let i = 0; i < some.length; i += 50) {
        await Promise.all(some.slice(i, i + 50).map(async id => { const snap = await db.collection("books").doc(id).get(); if (snap.exists) books.set(id, { ...snap.data(), id }); }));
      }
    };
    await load([...new Set(ids)]);
    await load([...new Set([...books.values()].flatMap(partsOf))].filter(id => !books.has(id)));
    return books;
  }
  const takenDownNow = async () => (await db.collection("platform").doc("takenDown").get()).data?.() || {};
  const approvalsNow = async () => (await db.collection("platform").doc("approvals").get()).data?.() || {};

  /**
   * What the marketplace should show for these products now. One the shop stopped selling has nothing left there.
   * `again` after a sale there: the marketplace's own count moved too, so the numbers go out even when they read the same.
   */
  async function sync(place, ids, markup, again = false) {
    const [books, approvals, takenDown] = await Promise.all([booksOf(ids), approvalsNow(), takenDownNow()]);
    const getBook = id => books.get(id);
    const products = ids.map(id => {
      const book = books.get(id);
      return { productId: id, ...(again ? { again: true } : {}), lines: whyNot(book, { getBook, approvals, takenDown, nowISO: iso() }) ? [] : linesOf(book, { getBook, markup }).map(({ variantId, price, quantity }) => ({ variantId, price, quantity })) };
    });
    let updated = 0;
    let waiting = products;
    // A slow place answers with what it had no time for. What is left after a few rounds goes with the next look.
    for (let round = 0; waiting.length && round < 4 + products.length / 200; round += 1) {
      const answer = await platform("market.sync", { place, products: waiting.slice(0, 200) });
      updated += answer.updated || 0;
      const left = new Set(answer.left || []);
      waiting = [...waiting.slice(200), ...waiting.slice(0, 200).filter(p => left.has(p.productId))];
    }
    if (waiting.length) throw new StepError(409, "more", `${nameOf(place)} is still taking your changes. The rest go by themselves in a few minutes.`);
    return updated;
  }

  /* ── The admin's steps ─────────────────────────────────────────────── */

  const placeOf = body => { const place = text(body.place, 20); if (!Object.hasOwn(PLACE_NAMES, place)) throw bad("Unknown marketplace."); return place; };
  async function productOf(body) {
    const id = body.productId;
    if (typeof id !== "string" || !DOC_ID.test(id)) throw bad("Choose a product.");
    const [books, approvals, takenDown] = await Promise.all([booksOf([id]), approvalsNow(), takenDownNow()]);
    const getBook = x => books.get(x);
    const why = whyNot(books.get(id), { getBook, approvals, takenDown, nowISO: iso() });
    if (why) throw new StepError(409, "not_sellable", `${why}.`);
    return { id, book: books.get(id), getBook };
  }
  const markupOf = saved => Math.min(MAX_MARKUP, Math.max(0, Number(saved?.markup) || 0));

  /** Which page there each choice could go on, one the owner picked before first. */
  async function pagesFor(place, book, getBook, markup, body) {
    const kept = body.pages && typeof body.pages === "object" ? body.pages : {};
    const one = typeof body.variantId === "string";
    const lines = linesOf(book, { getBook, markup }).filter(l => !one || l.variantId === body.variantId);
    const found = await platform("market.suggest", {
      place, country: shopCountry(), title: text(book.title, 200), words: text(body.words, 200), condition: body.condition === "used" ? "used" : "new",
      lines: lines.map(({ variantId, name, gtin }) => ({ variantId, name, gtin, page: text(kept[variantId], 20) })),
    });
    const pages = new Map((found.lines || []).map(l => [l.variantId, l]));
    return {
      byPage: true, title: text(book.title, 200), addLink: found.addLink || "", closed: found.closed || {},
      choices: lines.map(({ variantId, name, price, quantity }) => ({ variantId, name, price, quantity, page: pages.get(variantId)?.page || "", sure: pages.get(variantId)?.sure === true, pages: pages.get(variantId)?.pages || [] })),
    };
  }

  const steps = {
    async status() {
      const answer = await platform("market.status", {});
      const places = await Promise.all((answer.places || []).map(async p => {
        const saved = await read(p.place);
        return { ...p, markup: markupOf(saved), problem: saved?.problem || null, checkedAt: saved?.checkedAt || null, untold: Object.keys(saved?.untold || {}).length };
      }));
      return { enabled: answer.enabled === true, places, listings: answer.listings || [] };
    },
    ready: body => platform("market.ready", { place: placeOf(body), country: shopCountry() }),
    async prepare(body) {
      const place = placeOf(body);
      const { book, getBook } = await productOf(body);
      const markup = markupOf(await read(place));
      if (BY_PAGE.has(place)) return pagesFor(place, book, getBook, markup, body);
      const listing = listingOf(book, { site: site(), getBook, markup });
      const words = text(body.words, 200) || [listing.title, listing.book ? "book" : ""].filter(Boolean).join(" ");
      const found = await platform("market.suggest", { place, country: shopCountry(), words, categoryId: text(body.categoryId, 20) });
      return {
        categories: found.categories || [], categoryId: found.categoryId || "", asks: filledIn(found.asks, book, { shopName: await shopName(), getBook }),
        title: listing.title, photos: listing.photos.length, lines: listing.lines.map(({ variantId, name, price, quantity }) => ({ variantId, name, price, quantity })),
      };
    },
    async list(body) {
      const place = placeOf(body);
      const { id, book, getBook } = await productOf(body);
      const markup = markupOf(await read(place));
      const from = await shopFrom();
      const pages = body.pages && typeof body.pages === "object" ? body.pages : {};
      const args = BY_PAGE.has(place) ? {
        place, productId: id, title: text(book.title, 200), condition: body.condition === "used" ? "used" : "new", country: shopCountry(),
        lines: linesOf(book, { getBook, markup }).map(({ variantId, name, price, quantity }) => ({ variantId, name, price, quantity, page: text(pages[variantId], 20) })),
      } : {
        place, productId: id, ...listingOf(book, { site: site(), getBook, markup }), condition: body.condition === "used" ? "used" : "new",
        categoryId: text(body.categoryId, 20), categoryName: text(body.categoryName, 200), details: body.details && typeof body.details === "object" ? body.details : {},
        country: shopCountry(), from: { postalCode: from.zip || "", city: from.city || "", region: from.state || "" }, ...(body.policies && typeof body.policies === "object" ? { policies: body.policies } : {}),
      };
      // Noted before it is listed: if the answer never comes back, its copies are still kept in step.
      await patch(place, saved => ({ listed: { ...(saved.listed || {}), [id]: partsOf(book) }, since: saved.since || iso(now() - FIRST_LOOK_MS), markup }));
      return platform("market.list", args);
    },
    async end(body) {
      const place = placeOf(body);
      const ids = (Array.isArray(body.productIds) ? body.productIds : []).filter(id => typeof id === "string" && DOC_ID.test(id)).slice(0, 100);
      if (!ids.length) throw bad("Choose a product.");
      return platform("market.end", { place, productIds: ids });
    },
    async markup(body) {
      const place = placeOf(body);
      const percent = Number(body.percent);
      if (!Number.isFinite(percent) || percent < 0 || percent > MAX_MARKUP) throw bad(`Choose between 0 and ${MAX_MARKUP} percent.`);
      const markup = Math.round(percent * 10) / 10;
      await patch(place, () => ({ markup, syncAt: null }));
      const listed = Object.keys((await read(place)).listed || {});
      let updated = 0;
      try {
        updated = listed.length ? await sync(place, listed, markup) : 0;
        if (listed.length) await patch(place, () => ({ syncAt: iso() }));
      } catch (err) { if (err.code !== "more") throw err; } // saved, and the regular look sends the rest
      return { markup, updated };
    },
  };

  async function handleMarketplaces(req, res) {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (!Object.hasOwn(steps, body.step)) { res.status(400).json({ error: "Unknown step.", code: "bad_request" }); return; }
    if (body.step === "status" && !address()) { res.json({ enabled: false, places: [], listings: [] }); return; }
    try {
      res.json(await steps[body.step](body));
    } catch (err) {
      if (err instanceof StepError) { res.status(err.status).json({ error: err.message, code: err.code }); return; }
      console.error("Marketplaces step failed:", err);
      res.status(500).json({ error: "Something went wrong. Try again in a minute.", code: "failed" });
    }
  }

  /* ── Sales arriving ────────────────────────────────────────────────── */

  /** The sale as an order document. Money is in the shop's currency, as on every order. */
  function orderFrom(place, sale, books, { rate = 1, opsKey } = {}) {
    const at = iso();
    const inShop = n => cents((Number(n) || 0) / rate);
    const items = sale.lines.map(line => {
      const book = line.productId ? books.get(line.productId) : null;
      const variant = book && line.variantId ? (book.variants || []).find(v => v && v.id === line.variantId) || null : null;
      const parts = book ? listParts(book, books) : [];
      return {
        id: line.productId || `${place}-${line.lineId}`, variantId: line.variantId || null, title: book?.title || line.title, variantName: variant?.name || null,
        quantity: Math.max(1, Math.floor(Number(line.quantity) || 1)), price: inShop(line.price), format: book ? formatOf(book, variant) : "", digital: false, isDigital: false,
        shippingProfileId: book?.shippingProfileId || null, weightGrams: book ? weightOf(book, variant) ?? null : null, preorder: false, releaseDate: null,
        photoUrl: variant?.photoUrl || book?.photos?.[0]?.url || book?.photoUrl || "",
        ...(parts.length ? { bundle: true, components: parts } : {}),
      };
    });
    const to = sale.shipTo || {};
    const foreign = rate !== 1 || sale.currency !== shopCurrency();
    return {
      orderId: opsKey, source: place, referralSource: place, paymentMethod: nameOf(place), paymentStatus: "paid", status: "open", fulfillmentStatus: "paid",
      createdAt: sale.createdAt || at, paidAt: sale.paidAt || sale.createdAt || at, updatedAt: at,
      customer: { name: to.name || `${nameOf(place)} buyer`, email: "", phone: to.phone || "", address: { street: to.line1 || "", unit: to.line2 || "", city: to.city || "", state: to.region || "", zip: to.postalCode || "", country: countryName(to.country) } },
      items, subtotal: inShop(sale.subtotal), discount: inShop(sale.discount), shipping: inShop(sale.shipping), tax: inShop(sale.tax), tip: 0, total: inShop(sale.total),
      shippingMethod: `Chosen on ${nameOf(place)}`, fulfillment: { method: "shipping" }, isTest: false,
      checkoutCurrency: sale.currency || shopCurrency(), exchangeRate: rate, ...(foreign ? { expectedAmountMinor: minor(sale.total), expectedCurrency: sale.currency } : {}),
      fee: sale.fee == null ? null : minor(sale.fee), refundedAmountMinor: 0,
      marketplace: { place, orderId: sale.id, fee: sale.fee == null ? null : cents(sale.fee), collectedTax: cents(sale.collectedTax), currency: sale.currency, buyer: sale.buyer || null, ...(FORGET_AFTER_MS[place] ? { namesUntil: iso(now() + FORGET_AFTER_MS[place]) } : {}), shipBy: sale.shipBy || null, lines: sale.lines.map(l => ({ lineId: l.lineId, quantity: l.quantity })) },
      activity: [{ type: "event", message: `Sold and paid on ${nameOf(place)}.`, createdAt: at }],
    };
  }
  const listParts = (book, books) => (Array.isArray(book.bundleItems) ? require("./shared/promotions").bundleComponents(book) : []).map(part => {
    const inside = books.get(part.id);
    const variant = part.variantId ? (inside?.variants || []).find(v => v && v.id === part.variantId) : null;
    return { id: part.id, variantId: part.variantId, quantity: part.quantity, title: inside?.title || "", ...(variant?.name ? { variantName: variant.name } : {}) };
  });

  /** One sale: a new order, or what changed on one already here. Safe to run any number of times. */
  async function keepSale(place, sale) {
    const id = orderIdOf(place, sale.id);
    const ref = db.collection("orders").doc(id);
    const opsRef = db.collection("order-operations").doc(id);
    const ours = await booksOf(sale.lines.map(l => l.productId).filter(Boolean));
    const foreign = sale.currency && sale.currency !== shopCurrency();
    // How much one unit of the shop's money is in the sale's currency, as checkout saves it.
    const rate = foreign ? Number((await rates())[String(sale.currency).toLowerCase()] || (await rates())[sale.currency]) || 0 : 1;
    if (foreign && !(rate > 0)) throw new Error(`No exchange rate for ${sale.currency}`);
    return db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const at = iso();
      if (!snap.exists) {
        // Cancelled or refunded before the shop ever saw it: nothing to pack, and no copies were taken.
        if (sale.status !== "paid") return "skipped";
        const order = orderFrom(place, sale, ours, { rate, opsKey: id });
        const books = await readBooks(tx, db, order.items);
        const oversold = writeStock(tx, db, order.items, books, -1, at);
        const sent = sale.sent ? { status: "completed", fulfillmentStatus: "shipped", shippedAt: at } : {};
        tx.set(ref, { ...order, ...sent, marketplace: { ...order.marketplace, ...(sale.sent ? { toldAt: at } : {}) }, inventoryDecrementedAt: at, ...(oversold ? { oversold: true } : {}), ...(sale.refunded > 0 ? { refundedAmountMinor: minor(sale.refunded), partiallyRefunded: true } : {}) });
        // The marketplace already checked the address, and the parcel has to go exactly there to be covered.
        if (!addressMissing(order.customer.address).length) tx.set(opsRef, { addressReviewed: addressKey(order), updatedAt: at, activity: [{ type: "event", message: `The address was checked by ${nameOf(place)}.`, createdAt: at }] }, { merge: true });
        return "new";
      }
      const order = snap.data();
      const change = {};
      const said = [];
      const over = sale.status === "cancelled" || sale.status === "refunded";
      // A place can empty a cancelled order: then all of what the order came to went back.
      const back = Math.max(minor(sale.refunded), over ? minor(sale.total) || Number(order.expectedAmountMinor) || minor(order.total) : 0);
      const restock = sale.status === "cancelled" && order.inventoryRestockedAt == null && order.inventoryDecrementedAt != null && !leftTheShop(order);
      const books = restock && order.paymentStatus === "paid" ? await readBooks(tx, db, order.items || []) : null;
      if (order.paymentStatus === "paid" && over) {
        if (books) { writeStock(tx, db, order.items || [], books, 1, at); change.inventoryRestockedAt = at; }
        Object.assign(change, {
          paymentStatus: "refunded", status: "cancelled", refundedAmountMinor: back, partiallyRefunded: false,
          refund: { id: null, provider: place, amount: back / 100, currency: sale.currency, reason: "", status: "succeeded", createdAt: at },
        });
        said.push(sale.status === "cancelled" ? `Cancelled on ${nameOf(place)} and refunded there.${books ? " The copies are back in stock." : ""}` : `Refunded in full on ${nameOf(place)}.`);
      } else if (order.paymentStatus === "paid" && back > (Number(order.refundedAmountMinor) || 0)) {
        Object.assign(change, { refundedAmountMinor: back, partiallyRefunded: true });
        said.push(`${(back / 100).toFixed(2)} ${sale.currency} refunded on ${nameOf(place)}.`);
      }
      if (sale.sent && !over && !leftTheShop(order) && order.status !== "cancelled") {
        Object.assign(change, { status: "completed", fulfillmentStatus: "shipped", shippedAt: at, marketplace: { ...order.marketplace, toldAt: at } });
        said.push(`Marked as sent on ${nameOf(place)}.`);
      }
      const fee = minor(sale.fee);
      if (sale.fee != null && (fee !== (Number(order.fee) || 0) || order.marketplace?.fee == null)) Object.assign(change, { fee, marketplace: { ...(change.marketplace || order.marketplace), fee: cents(sale.fee) } });
      if (!Object.keys(change).length) return "same";
      tx.update(ref, { ...change, updatedAt: at, activity: [...(order.activity || []), ...said.map(message => ({ type: "event", message, createdAt: at }))] });
      return "changed";
    });
  }

  /** `change(order)` looks at the newest copy: null leaves it alone. */
  const forget = (ref, change = () => ({})) => db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const order = snap.data();
    const more = change(order);
    if (more && "wait" in more) { tx.update(ref, { marketplace: { ...order.marketplace, namesUntil: more.wait } }); return; }
    const { state = "", country = "" } = order.customer?.address || {};
    tx.update(ref, {
      customer: { name: `${order.paymentMethod} buyer`, email: "", phone: "", address: { street: "", unit: "", city: "", state, zip: "", country } }, customerErasedAt: iso(), updatedAt: iso(),
      marketplace: { ...order.marketplace, namesUntil: null },
    });
  });
  /** Amazon's rule: a buyer's name and address go a month after the parcel left, or after the order was called off. The sale stays. */
  async function forgetSent() {
    const snap = await db.collection("orders").where("marketplace.namesUntil", "<=", iso()).limit(100).get();
    for (const doc of snap.docs) {
      await forget(doc.ref, order => {
        const over = order.paymentStatus !== "paid" || order.status === "cancelled";
        const left = Date.parse(over ? order.refund?.createdAt || order.updatedAt : order.shippedAt);
        const keep = FORGET_AFTER_MS[order.marketplace.place];
        // Still to pack: asked again in a week.
        if (!over && !leftTheShop(order) && order.status !== "completed") return { wait: iso(now() + 7 * 24 * 60 * 60 * 1000) };
        return left > now() - keep ? { wait: iso(left + keep) } : {};
      });
    }
  }

  /** The buyer closed their account there: their name and address go, the sale stays. One with a parcel still to send waits. */
  async function forgetBuyer(buyer) {
    const snap = await db.collection("orders").where("marketplace.buyer", "==", buyer).get();
    let waiting = false;
    for (const doc of snap.docs) {
      const order = doc.data();
      if (order.paymentStatus === "paid" && !leftTheShop(order) && order.status !== "completed") { waiting = true; continue; }
      await forget(doc.ref);
    }
    return !waiting;
  }

  /** The regular look: new sales in, refunds and cancellations followed, tracking that didn't get through sent again, and once an hour every listed product compared. */
  async function look() {
    if (!address()) return { orders: 0 };
    const all = await db.collection("marketplaces").get();
    let orders = 0;
    for (const doc of all.docs) {
      const place = doc.id;
      const saved = doc.data() || {};
      if (!Object.hasOwn(PLACE_NAMES, place)) continue;
      const due = !(Date.parse(saved.syncAt) > now() - FULL_SYNC_MS);
      // First, and on its own: buyers' details go on time even when the place is disconnected or not answering.
      if (due && FORGET_AFTER_MS[place]) await forgetSent().catch(err => console.error(`${place} buyers' details couldn't be removed:`, err));
      if (!saved.since) continue;
      try {
        const answer = await platform("market.orders", { place, since: saved.since, erased: saved.erased || [], ...(saved.mark ? { mark: saved.mark } : {}) });
        let failed = null;
        const moving = new Set();
        for (const sale of answer.orders || []) {
          try {
            const did = await keepSale(place, sale);
            if (did === "new") orders += 1;
            if (did === "new" || did === "changed") for (const l of sale.lines) if (l.productId) moving.add(l.productId);
          } catch (err) { failed = err; console.error(`${place} order ${sale.id} couldn't be saved:`, err); }
        }
        const erased = [];
        for (const buyer of answer.erase || []) if (await forgetBuyer(buyer)) erased.push(buyer);
        for (const id of Object.keys(saved.untold || {})) await tellShipped(id);
        const listed = (answer.listed || []).map(l => l.productId);
        if (moving.size) await sync(place, [...moving].filter(id => listed.includes(id)), markupOf(saved), true);
        if (due && listed.length) await sync(place, listed, markupOf(saved));
        const before = saved.listed || {};
        const parts = due ? await booksOf(listed) : null;
        // A look that found nothing new writes nothing but its place in time, and that only now and then.
        const moved = Date.parse(answer.until) - Date.parse(saved.since) > 15 * 60_000 || (answer.orders || []).length > 0 || JSON.stringify(answer.mark || null) !== JSON.stringify(saved.mark || null);
        if (due || moved || failed || saved.problem || erased.length || (saved.erased || []).length) {
          await patch(place, fresh => ({
            ...(failed ? {} : { since: answer.until || fresh.since, ...(answer.mark ? { mark: answer.mark } : {}) }), problem: failed ? `One of your ${nameOf(place)} orders couldn't be brought over. We keep trying.` : null, checkedAt: iso(), erased,
            // A product being listed right now is not in their answer yet: it is only let go at the hourly look.
            ...(due ? { syncAt: iso(), listed: Object.fromEntries([...new Set([...listed, ...Object.keys(fresh.listed || {}).filter(id => !Object.hasOwn(before, id))])].map(id => [id, parts.has(id) ? partsOf(parts.get(id)) : fresh.listed?.[id] || []])) } : {}),
          }));
        }
      } catch (err) {
        const problem = err instanceof StepError ? err.message : `${nameOf(place)} couldn't be checked just now.`;
        if (!(err instanceof StepError)) console.error(`${place} look failed:`, err);
        if (saved.problem !== problem) await patch(place, () => ({ problem }));
      }
    }
    return { orders };
  }

  /* ── Stock and tracking going out ──────────────────────────────────── */

  const watched = book => JSON.stringify(book ? [book.stockLevel, book.trackInventory, book.allowBackorder, book.retailPrice, book.isOnSale, book.salePrice, book.saleStartsAt, book.saleEndsAt, book.status, book.comingSoon, book.preorder, book.scheduleDate, book.bundleItems,
    (book.variants || []).map(v => v && [v.id, v.stock, v.stockLevel, v.price, v.salePrice, v.notMade])] : null);
  /** A product changed (books trigger): when it is for sale on a marketplace, alone or inside a set, the new copies and price go out at once. */
  async function bookChanged(bookId, before, after) {
    if (!address() || watched(before) === watched(after)) return 0;
    let sent = 0;
    for (const doc of (await db.collection("marketplaces").get()).docs) {
      const saved = doc.data() || {};
      const ids = Object.entries(saved.listed || {}).filter(([id, parts]) => id === bookId || (parts || []).includes(bookId)).map(([id]) => id);
      if (!ids.length) continue;
      try { sent += await sync(doc.id, ids, markupOf(saved)); } catch (err) {
        console.warn(`${doc.id}: the new stock of ${bookId} didn't get through; the next look sends it.`, err.message);
        await patch(doc.id, () => ({ syncAt: null }));
      }
    }
    return sent;
  }

  /** Which copies of a marketplace order have left and not been told: [{ lines, carrier, tracking, shippedAt, key }], one for each parcel. */
  function parcelsToTell(order) {
    const lines = order.marketplace.lines || [];
    const told = new Set(order.marketplace.told || []);
    const left = lines.map(l => l.quantity);
    const out = [];
    for (const part of Array.isArray(order.partShipments) ? order.partShipments : []) {
      const some = (part.lines || []).flatMap(l => { const n = Math.min(left[l.line] || 0, Math.floor(Number(l.quantity) || 0)); if (!(n > 0)) return []; left[l.line] -= n; return [{ lineId: lines[l.line].lineId, quantity: n }]; });
      if (some.length && !told.has(part.id)) out.push({ key: part.id, lines: some, carrier: part.trackingCarrier || "", tracking: part.trackingNumber || "", shippedAt: part.shippedAt });
    }
    const rest = lines.map((l, i) => ({ lineId: l.lineId, quantity: left[i] })).filter(l => l.quantity > 0);
    if (["shipped", "delivered"].includes(order.fulfillmentStatus) && rest.length) out.push({ key: "rest", lines: rest, carrier: order.trackingCarrier || "", tracking: order.trackingNumber || "", shippedAt: order.shippedAt });
    return out;
  }
  /** Tells the marketplace a parcel left. One that doesn't get through is noted and tried again at the next look. */
  async function tellShipped(id) {
    const ref = db.collection("orders").doc(id);
    const snap = await ref.get();
    const order = snap.exists ? snap.data() : null;
    const place = order?.marketplace?.place;
    if (!place) return false;
    const done = [];
    let problem = null;
    if (!order.marketplace.toldAt && order.status !== "cancelled") {
      for (const { key, ...parcel } of parcelsToTell(order)) {
        try { await platform("market.ship", { place, orderId: order.marketplace.orderId, country: shopCountry(), ...parcel }); done.push(key); } catch (err) { problem = err.message; break; }
      }
    }
    const waiting = (await read(place))?.untold?.[id];
    if (done.length || problem !== (order.marketplace.tellProblem || null)) {
      await db.runTransaction(async tx => {
        const fresh = (await tx.get(ref)).data();
        tx.update(ref, {
          marketplace: { ...fresh.marketplace, told: [...new Set([...(fresh.marketplace.told || []), ...done])], tellProblem: problem, ...(done.includes("rest") ? { toldAt: iso() } : {}) },
          ...(done.length ? { activity: [...(fresh.activity || []), { type: "event", message: `${nameOf(place)} was told the parcel is on its way.`, createdAt: iso() }] } : {}),
        });
      });
    }
    // Refused for good (cancelled there, say): the order shows why, and it isn't asked again for ever.
    if (Boolean(problem) !== Boolean(waiting)) await patch(place, saved => { const untold = { ...(saved.untold || {}) }; if (problem) untold[id] = iso(); else delete untold[id]; return { untold }; });
    else if (problem && Date.parse(waiting) < now() - 3 * 24 * 60 * 60 * 1000) await patch(place, saved => { const untold = { ...(saved.untold || {}) }; delete untold[id]; return { untold }; });
    return !problem;
  }
  /** Orders trigger: something about sending changed on a marketplace order. */
  async function orderChanged(id, before, after) {
    const parts = o => (Array.isArray(o?.partShipments) ? o.partShipments.length : 0);
    const shipped = o => ["shipped", "delivered"].includes(o?.fulfillmentStatus);
    if ((shipped(after) && !shipped(before)) || parts(after) > parts(before)) await tellShipped(id);
  }

  return { handleMarketplaces, look, bookChanged, orderChanged, keepSale };
}

module.exports = { marketplaceActions, orderIdOf, PLACE_NAMES };
