// eBay as a place to sell (marketplaces.js has the shape every place answers). Every call and field was checked on
// 24 December 2026 against eBay's published API contracts (developer.ebay.com/develop/api): Inventory v1, Account v1,
// Fulfillment v1, Taxonomy v1 and Notification v1.
//
// How a listing is made: one inventory item for each choice (its SKU is ours), one group for a product with choices, one
// offer for each item (price, category, the shop's own eBay policies), then publish. Every step looks for what an earlier
// try left behind, so pressing twice, or a lost answer, never makes a second listing.
import { createHash } from "node:crypto";
import { MarketError } from "./errors.js";

const INVENTORY = "/sell/inventory/v1";
const ACCOUNT = "/sell/account/v1";
const ORDERS = "/sell/fulfillment/v1";
const TAXONOMY = "/commerce/taxonomy/v1";

/** The eBay website a shop lists on, by where the shop is. */
const MARKETS = Object.freeze({
  CA: Object.freeze({ id: "EBAY_CA", currency: "CAD", language: "en-CA", site: "https://www.ebay.ca" }),
  US: Object.freeze({ id: "EBAY_US", currency: "USD", language: "en-US", site: "https://www.ebay.com" }),
});
const POLICIES = Object.freeze({ payment: ["payment_policy", "paymentPolicies", "paymentPolicyId"], returns: ["return_policy", "returnPolicies", "returnPolicyId"], shipping: ["fulfillment_policy", "fulfillmentPolicies", "fulfillmentPolicyId"] });
const LOCATION = "colophon-shop";
const TITLE_MAX = 80;
const VALUE_MAX = 65;
const PHOTOS_MAX = 24;
const AT_ONCE = 25;
const ORDER_PAGES = 10;
const PAID = new Set(["PAID", "PARTIALLY_REFUNDED", "FULLY_REFUNDED"]);
const NONE = "Does not apply";

const hash = (text) => createHash("sha256").update(text).digest("hex");
/** Our own name for one choice of one product: letters and digits only, the same every time. */
export const skuOf = (shopId, productId, variantId = "") => `C${hash(`${shopId}|${productId}|${variantId || ""}`).slice(0, 31).toUpperCase()}`;
const groupKeyOf = (shopId, productId) => `G${hash(`${shopId}|${productId}`).slice(0, 31).toUpperCase()}`;
const html = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]).replace(/\r?\n/g, "<br>");
const num = (amount) => { const n = Number(amount?.value); return Number.isFinite(n) ? n : 0; };
const cents = (n) => Math.round(n * 100) / 100;
const cut = (text, max) => { const t = String(text ?? "").trim(); return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`; };
const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** eBay's carrier names; a carrier it doesn't list goes as "Other", with its tracking number. */
const CARRIERS = [[/usps|united states postal/i, "USPS"], [/fed\s*ex/i, "FedEx"], [/\bups\b/i, "UPS"], [/dhl/i, "DHL"]];
const carrierOf = (name) => CARRIERS.find(([match]) => match.test(String(name ?? "")))?.[1] ?? "Other";

/** @param {{ withPlace: Function }} deps `withPlace(row, job)`: runs `job({ call, conn })` as the shop (connection.js) */
export function createEbay({ withPlace, now = () => Date.now() }) {
  const trees = new Map(); // market id -> its category tree, which hardly ever changes

  const marketOf = (country) => {
    const market = MARKETS[country];
    if (!market) throw new MarketError(409, "country");
    return market;
  };
  /** eBay's "there is none", as an empty answer. */
  const orNone = async (job) => { try { return await job; } catch (err) { if (err.status === 404) return null; throw err; } };

  async function policiesOf(call, market) {
    const read = async ([path, list, id]) => {
      const answer = await orNone(call(`${ACCOUNT}/${path}`, { query: { marketplace_id: market.id } }));
      return (answer?.[list] ?? []).filter((p) => p?.[id]).map((p) => ({ id: String(p[id]), name: p.name || "No name" }));
    };
    const [payment, returns, shipping] = await Promise.all([read(POLICIES.payment), read(POLICIES.returns), read(POLICIES.shipping)]);
    return { payment, returns, shipping };
  }

  async function ready(row, { country }) {
    const market = marketOf(country);
    return withPlace(row, async ({ call, conn }) => {
      const link = `${market.site}/bp/manage`;
      let policies;
      try { policies = await policiesOf(call, market); } catch (err) {
        // An account that never used eBay's saved policies is refused outright: asking to join costs nothing.
        if (err.status >= 500 || err.lost) throw err;
        await call(`${ACCOUNT}/program/opt_in`, { method: "POST", json: { programType: "SELLING_POLICY_MANAGEMENT" } }).catch(() => {});
        policies = { payment: [], returns: [], shipping: [] };
      }
      const missing = Object.keys(policies).filter((k) => !policies[k].length);
      return { state: missing.length ? "policies" : "ready", missing, policies, currency: market.currency, link, accountName: conn.accountName ?? null };
    });
  }

  async function treeOf(call, market) {
    if (!trees.has(market.id)) trees.set(market.id, String((await call(`${TAXONOMY}/get_default_category_tree_id`, { query: { marketplace_id: market.id } })).categoryTreeId));
    return trees.get(market.id);
  }

  /** The categories eBay would put these words in, best first, and what the chosen one insists on knowing. */
  async function suggest(row, { country, words, categoryId = "" }) {
    const market = marketOf(country);
    return withPlace(row, async ({ call }) => {
      const tree = await treeOf(call, market);
      const language = market.language;
      const found = words ? await orNone(call(`${TAXONOMY}/category_tree/${tree}/get_category_suggestions`, { query: { q: words.slice(0, 300) }, language })) : null;
      const categories = (found?.categorySuggestions ?? []).slice(0, 5).map((s) => ({
        id: String(s.category.categoryId), name: s.category.categoryName,
        path: [...(s.categoryTreeNodeAncestors ?? [])].sort((a, b) => a.categoryTreeNodeLevel - b.categoryTreeNodeLevel).map((a) => a.categoryName).join(" › "),
      }));
      const chosen = categoryId || categories[0]?.id || "";
      if (!chosen) return { categories, categoryId: "", asks: [] };
      const details = await orNone(call(`${TAXONOMY}/category_tree/${tree}/get_item_aspects_for_category`, { query: { category_id: chosen }, language }));
      const asks = (details?.aspects ?? []).filter((a) => a.aspectConstraint?.aspectRequired).map((a) => ({
        name: a.localizedAspectName, own: a.aspectConstraint.aspectMode !== "SELECTION_ONLY",
        values: (a.aspectValues ?? []).slice(0, 200).map((v) => v.localizedValue).filter(Boolean),
      }));
      return { categories, categoryId: chosen, asks };
    });
  }

  async function shipsFrom(call, from) {
    const known = await orNone(call(`${INVENTORY}/location/${LOCATION}`));
    if (known) return;
    const address = from.postalCode ? { country: from.country, postalCode: from.postalCode } : { country: from.country, city: from.city, stateOrProvince: from.region };
    await call(`${INVENTORY}/location/${LOCATION}`, { method: "POST", json: { location: { address }, name: "My shop", merchantLocationStatus: "ENABLED", locationTypes: ["WAREHOUSE"] } });
  }

  /** What each choice is called on eBay: its own options, or one "Style" when it has only a name. */
  const optionsOf = (line) => {
    const own = Object.entries(line.options ?? {}).filter(([k, v]) => k && v).map(([k, v]) => [cut(k, 40), cut(v, VALUE_MAX)]);
    return Object.fromEntries(own.length ? own : [["Style", cut(line.name || "Standard", VALUE_MAX)]]);
  };
  const codesOf = (gtin, book) => {
    if (book) return { isbn: [gtin || NONE] };
    if (gtin?.length === 12) return { upc: [gtin] };
    if (gtin?.length === 13) return { ean: [gtin] };
    return { upc: [NONE] };
  };

  /**
   * Lists a product, or brings its listing up to date. `keep(part)` saves each id the moment it is known.
   * Answers { lines: [{ variantId, sku, offerId, price, quantity }], remote: { listingId, url, group } }.
   */
  async function list(row, product, { have = {}, keep }) {
    const market = marketOf(product.country);
    const { language } = market;
    return withPlace(row, async ({ call }) => {
      const policies = await policiesOf(call, market);
      const pick = (kind) => (policies[kind].find((p) => p.id === product.policies?.[kind]) ?? policies[kind][0])?.id;
      if (!pick("payment") || !pick("returns") || !pick("shipping")) throw new MarketError(409, "policies");
      await shipsFrom(call, { ...product.from, country: product.country });
      // A listing that sells out stays up, waiting for more copies, instead of ending. Asking again changes nothing.
      if (!have.listingId) await call(`${ACCOUNT}/program/opt_in`, { method: "POST", json: { programType: "OUT_OF_STOCK_CONTROL" } }).catch(() => {});

      const choices = product.lines.length > 1 || Boolean(product.lines[0].variantId);
      const group = choices ? groupKeyOf(row.shopId, product.productId) : null;
      // The product gained or lost its choices since it was listed: eBay can't turn one kind of listing into the other.
      if (have.listingId && (have.group ?? null) !== group) { await take(call, have, market); have = {}; await keep({ listingId: null, url: null, group, offers: [] }); }

      const title = cut(product.title, TITLE_MAX);
      const description = product.description || product.title;
      const shared = Object.fromEntries(Object.entries(product.details ?? {}).map(([k, v]) => [cut(k, 40), v.map((x) => cut(x, VALUE_MAX))]));
      const lines = [];
      for (const line of product.lines) {
        const sku = skuOf(row.shopId, product.productId, line.variantId);
        const own = choices ? Object.fromEntries(Object.entries(optionsOf(line)).map(([k, v]) => [k, [v]])) : {};
        const photos = [...new Set([line.photo, ...product.photos].filter(Boolean))].slice(0, PHOTOS_MAX);
        await call(`${INVENTORY}/inventory_item/${sku}`, {
          method: "PUT", language,
          json: {
            availability: { shipToLocationAvailability: { quantity: line.quantity } }, condition: product.condition === "used" ? (product.book ? "USED_GOOD" : "USED_EXCELLENT") : "NEW",
            product: { title, description: cut(html(description), 4000), aspects: { ...shared, ...own }, imageUrls: photos, ...codesOf(line.gtin, product.book) },
          },
        });
        lines.push({ variantId: line.variantId || "", sku, price: line.price, quantity: line.quantity });
      }
      if (choices) {
        const names = [...new Set(product.lines.flatMap((l) => Object.keys(optionsOf(l))))];
        await call(`${INVENTORY}/inventory_item_group/${group}`, {
          method: "PUT", language,
          json: {
            title, description: html(description), aspects: shared, imageUrls: product.photos.slice(0, PHOTOS_MAX), variantSKUs: lines.map((l) => l.sku),
            variesBy: { specifications: names.map((name) => ({ name, values: [...new Set(product.lines.map((l) => optionsOf(l)[name]).filter(Boolean))] })) },
          },
        });
      }
      let published = null;
      let waiting = false;
      for (const line of lines) {
        const offer = {
          sku: line.sku, marketplaceId: market.id, format: "FIXED_PRICE", listingDuration: "GTC", availableQuantity: line.quantity, categoryId: product.categoryId,
          listingDescription: html(description), merchantLocationKey: LOCATION,
          listingPolicies: { paymentPolicyId: pick("payment"), returnPolicyId: pick("returns"), fulfillmentPolicyId: pick("shipping") },
          pricingSummary: { price: { value: line.price.toFixed(2), currency: market.currency } },
        };
        const known = (await orNone(call(`${INVENTORY}/offer`, { query: { sku: line.sku, marketplace_id: market.id } })))?.offers?.[0];
        if (known) await call(`${INVENTORY}/offer/${known.offerId}`, { method: "PUT", language, json: offer });
        line.offerId = String(known?.offerId ?? (await call(`${INVENTORY}/offer`, { method: "POST", language, json: offer })).offerId);
        if (known?.status === "PUBLISHED") published = known.listing?.listingId ?? published; else waiting = true;
      }
      const offers = lines.map((l) => l.offerId);
      await keep({ group, offers, ...(published ? { listingId: String(published) } : {}) });
      if (waiting || !published) {
        const done = choices
          ? await call(`${INVENTORY}/offer/publish_by_inventory_item_group`, { method: "POST", json: { inventoryItemGroupKey: group, marketplaceId: market.id } })
          : await call(`${INVENTORY}/offer/${lines[0].offerId}/publish`, { method: "POST" });
        published = done.listingId ?? published;
      }
      return { lines, remote: { group, offers, listingId: String(published), url: `${market.site}/itm/${published}`, market: market.id } };
    });
  }

  /** Takes a listing down. One already gone is done. */
  async function take(call, remote, market) {
    if (remote.group) return orNone(call(`${INVENTORY}/offer/withdraw_by_inventory_item_group`, { method: "POST", json: { inventoryItemGroupKey: remote.group, marketplaceId: remote.market ?? market.id } }));
    for (const offerId of remote.offers ?? []) await orNone(call(`${INVENTORY}/offer/${offerId}/withdraw`, { method: "POST" }));
    return null;
  }
  const end = (row, listing) => withPlace(row, async ({ call }) => {
    const remote = { ...listing.remote, offers: listing.lines.map((l) => l.offerId).filter(Boolean) };
    try { await take(call, remote, marketOf(listing.country)); } catch (err) {
      if (err.status >= 500 || err.lost) throw err;
      // The owner may have ended it on eBay already: gone is gone, anything still up is a real refusal.
      const [first] = remote.offers;
      const offer = first ? await orNone(call(`${INVENTORY}/offer/${first}`)) : null;
      if (offer?.status === "PUBLISHED") throw err;
    }
  });

  /** New numbers for listed choices: [{ sku, offerId, price, quantity }]. Answers the SKUs that took, and eBay's words for the rest. */
  const update = (row, listing, changes) => withPlace(row, async ({ call }) => {
    const market = marketOf(listing.country);
    const done = [];
    const refused = [];
    for (const some of chunks(changes, AT_ONCE)) {
      const answer = await call(`${INVENTORY}/bulk_update_price_quantity`, {
        method: "POST",
        json: { requests: some.map((c) => ({ sku: c.sku, shipToLocationAvailability: { quantity: c.quantity }, offers: [{ offerId: c.offerId, availableQuantity: c.quantity, price: { value: c.price.toFixed(2), currency: market.currency } }] })) },
      });
      for (const c of some) {
        const mine = (answer.responses ?? []).filter((r) => r.sku === c.sku || r.offerId === c.offerId);
        const no = mine.find((r) => Number(r.statusCode) >= 300);
        if (no || !mine.length) refused.push(no?.errors?.[0]?.message || "eBay gave no answer for it."); else done.push(c.sku);
      }
    }
    return { done, refused };
  });

  const status = (o) => (o.cancelStatus?.cancelState === "CANCELED" ? "cancelled" : o.orderPaymentStatus === "FULLY_REFUNDED" ? "refunded" : "paid");
  /**
   * One order in the shop's own terms. The buyer's email is left behind on purpose: eBay writes to its buyers itself and
   * lets nobody else market to them. Tax eBay collects and pays itself is never the shop's money, so it stands apart.
   */
  function readOrder(o) {
    const sum = o.pricingSummary ?? {};
    const to = (o.fulfillmentStartInstructions ?? []).map((i) => i.shippingStep).find((s) => s?.shipTo) ?? {};
    const address = to.shipTo?.contactAddress ?? {};
    const lines = (o.lineItems ?? []).map((l) => ({ lineId: String(l.lineItemId), sku: l.sku ?? "", title: cut(l.title, 200), quantity: Number(l.quantity) || 1, price: cents(num(l.lineItemCost) / (Number(l.quantity) || 1)) }));
    const refunds = [...(o.paymentSummary?.refunds ?? []), ...(o.lineItems ?? []).flatMap((l) => l.refunds ?? [])].filter((r) => r.refundStatus !== "FAILED" && r.refundStatus !== "PENDING");
    const seen = new Set();
    const refunded = refunds.reduce((n, r) => { const id = r.refundId ?? r.refundReferenceId; if (id && seen.has(id)) return n; if (id) seen.add(id); return n + num(r.amount); }, 0);
    const subtotal = cents(num(sum.priceSubtotal) + num(sum.adjustment));
    const discount = cents(Math.abs(num(sum.priceDiscount)));
    const shipping = cents(Math.max(0, num(sum.deliveryCost) + num(sum.deliveryDiscount)));
    const collected = (o.lineItems ?? []).flatMap((l) => l.ebayCollectAndRemitTaxes ?? []).reduce((n, t) => n + num(t.amount), 0);
    // eBay's total leaves out the tax it pays itself (unless asked for it), so what is left over is the shop's own tax.
    const own = Math.max(0, cents(num(sum.total) - (subtotal - discount + shipping)));
    const buyer = o.buyer?.username ? hash(`ebay:${String(o.buyer.username).toLowerCase()}`) : null;
    return {
      id: String(o.orderId), status: status(o), createdAt: o.creationDate, changedAt: o.lastModifiedDate,
      paidAt: o.paymentSummary?.payments?.find((p) => p.paymentDate)?.paymentDate ?? o.creationDate,
      shipBy: o.lineItems?.[0]?.lineItemFulfillmentInstructions?.shipByDate ?? null, sent: o.orderFulfillmentStatus === "FULFILLED",
      currency: sum.total?.currency ?? "", subtotal, discount, shipping, tax: cents(own), collectedTax: cents(collected), total: cents(subtotal - discount + shipping + own),
      fee: cents(num(o.totalMarketplaceFee)), refunded: cents(refunded), lines, buyer,
      shipTo: {
        name: cut(to.shipTo?.fullName, 100), phone: cut(to.shipTo?.primaryPhone?.phoneNumber, 40), line1: cut(address.addressLine1, 200),
        line2: cut([address.addressLine2, to.shipToReferenceId ? `Reference ${to.shipToReferenceId}` : ""].filter(Boolean).join(", "), 200),
        city: cut(address.city, 100), region: cut(address.stateOrProvince, 60), postalCode: cut(address.postalCode, 20), country: cut(address.countryCode, 2),
      },
    };
  }

  /** Every paid order changed since then. `until` is where the next look starts: a little before now, so none slips between. */
  const orders = (row, { since }) => withPlace(row, async ({ call }) => {
    const until = new Date(now() - 5 * 60_000).toISOString();
    const found = [];
    for (let page = 0; page < ORDER_PAGES; page += 1) {
      const answer = await call(`${ORDERS}/order`, { query: { filter: `lastmodifieddate:[${since}..]`, limit: 200, offset: page * 200 } });
      const some = answer.orders ?? [];
      found.push(...some.filter((o) => PAID.has(o.orderPaymentStatus)));
      if (some.length < 200) return { orders: found.map(readOrder), until: until > since ? until : since };
    }
    throw new MarketError(502, "too_many");
  });

  const ship = (row, { orderId, lines, carrier, tracking, shippedAt }) => withPlace(row, async ({ call }) => {
    const number = String(tracking ?? "").replace(/[^A-Za-z0-9]/g, "");
    await call(`${ORDERS}/order/${encodeURIComponent(orderId)}/shipping_fulfillment`, {
      method: "POST",
      json: { lineItems: lines.map((l) => ({ lineItemId: l.lineId, quantity: l.quantity })), shippedDate: shippedAt, ...(number ? { shippingCarrierCode: carrierOf(carrier), trackingNumber: number } : {}) },
    });
  });

  return { place: "ebay", maxLines: 100, ready, suggest, list, end, update, orders, ship };
}
