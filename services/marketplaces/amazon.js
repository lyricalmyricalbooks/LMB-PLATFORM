// Amazon as a place to sell (marketplaces.js has the shape every place answers). Every call and field was checked on
// 24 December 2026 against Amazon's published models (github.com/amzn/selling-partner-api-models) and guides
// (developer-docs.amazon.com/sp-api): Listings Items and Listings Restrictions 2021-08-01, Catalog Items 2022-04-01,
// Orders 2026-01-01 (Orders v0 to say a parcel left), Finances 2024-06-19 and Sellers v1.
//
// How a listing is made: Amazon keeps one page for each product, shared by everyone who sells it. The owner picks that
// page for each choice (`byPage`), and the shop adds its own price, condition and copies to it. A product with no page yet
// needs one made at Amazon first: what a new page must say differs for thousands of kinds of product.
import { createHash } from "node:crypto";
import { MarketError } from "./errors.js";

const LISTINGS = "/listings/2021-08-01/items";
const CATALOG = "/catalog/2022-04-01/items";
const ORDERS = "/orders/2026-01-01/orders";
const MONEY = "/finances/2024-06-19/transactions";

/** The Amazon website a shop lists on, by where the shop is. */
const MARKETS = Object.freeze({
  CA: Object.freeze({ id: "A2EUQ1WTGCTBG2", currency: "CAD", site: "https://www.amazon.ca", central: "https://sellercentral.amazon.ca" }),
  US: Object.freeze({ id: "ATVPDKIKX0DER", currency: "USD", site: "https://www.amazon.com", central: "https://sellercentral.amazon.com" }),
});
const PAGE = /^[A-Z0-9]{10}$/;
const PAGES_SHOWN = 6;
const ORDER_PAGES = 5;
const HOUR = 60 * 60_000;
/** Fees and refunds are posted apart from the order, up to two days late: each look at them goes this far back. */
const MONEY_BACK_MS = 3 * 24 * HOUR;
const MONEY_AT_ONCE = 20;
const SEEN_MAX = 1500;

const hash = (text) => createHash("sha256").update(text).digest("hex");
/** Our own name for one choice on one page: the same every time, so listing twice changes one listing. Another page is another listing. */
export const amazonSku = (shopId, productId, variantId, page) => `C${hash(`${shopId}|${productId}|${variantId || ""}|${page}`).slice(0, 31).toUpperCase()}`;
const cents = (n) => Math.round(n * 100) / 100;
const num = (money) => { const n = Number(money?.amount ?? money?.currencyAmount); return Number.isFinite(n) ? n : 0; };
const cut = (text, max) => String(text ?? "").trim().slice(0, max);
/** An Amazon page's number out of what the owner typed: the number itself, or a link to the page. */
export const pageIn = (text) => /\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?=[/?#]|$)/i.exec(String(text ?? ""))?.[1]?.toUpperCase() ?? (/^B0[A-Z0-9]{8}$/i.test(String(text ?? "").trim()) ? String(text).trim().toUpperCase() : "");

/** Carriers Amazon knows by a code of its own; any other goes by its name. */
const CARRIERS = [[/usps|united states postal/i, "USPS"], [/fed\s*ex/i, "FedEx"], [/\bups\b/i, "UPS"], [/dhl/i, "DHL"]];

/** Every fee in a money entry, wherever Amazon put it. What Amazon keeps is negative. */
function feesIn(breakdowns) {
  return (breakdowns ?? []).reduce((n, b) => n + (/fee|commission/i.test(b?.breakdownType ?? "") ? num(b.breakdownAmount) : feesIn(b?.breakdowns)), 0);
}
const named = (entry, name) => (entry.relatedIdentifiers ?? []).find((r) => r.relatedIdentifierName === name)?.relatedIdentifierValue ?? "";
/** What Amazon kept and what went back to the buyer, from every money entry of one order. */
export function moneyOf(entries) {
  const ids = new Set(entries.map((e) => e.transactionId).filter(Boolean));
  const seen = new Set();
  let fee = 0;
  let refunded = 0;
  for (const e of entries) {
    // Money held back shows up again when it is let go: the same sale, counted once.
    if (ids.has(named(e, "DEFERRED_TRANSACTION_ID")) || (e.transactionId && seen.has(e.transactionId))) continue;
    seen.add(e.transactionId);
    const kept = feesIn(e.breakdowns);
    fee -= kept;
    if (!/shipment/i.test(e.transactionType ?? "")) refunded += Math.max(0, kept - num(e.totalAmount));
  }
  return { fee: Math.max(0, cents(fee)), refunded: cents(refunded) };
}

/** @param {{ withPlace: Function }} deps `withPlace(row, job)`: runs `job({ call, conn })` as the shop (connection.js) */
export function createAmazon({ withPlace, now = () => Date.now(), wait = (ms) => new Promise((done) => setTimeout(done, ms)) }) {
  const marketOf = (country) => {
    const market = MARKETS[country];
    if (!market) throw new MarketError(409, "country");
    return market;
  };
  const orNone = async (job) => { try { return await job; } catch (err) { if (err.status === 404) return null; throw err; } };
  /** The seller's own number, from their sign-in: Amazon wants it in the address of every listing. */
  const as = (row, job) => withPlace(row, ({ call: once, conn }) => {
    // Amazon counts calls by the second: asked to slow down, wait a moment. The order search refills in minutes, so that one waits for the next look.
    const call = async (path, options) => {
      for (let tries = 0; ; tries += 1) {
        try { return await once(path, options); } catch (err) {
          if (err.status !== 429 || path === ORDERS || tries >= 3) throw err;
          await wait(1000 * (tries + 1));
        }
      }
    };
    const seller = String(conn.places?.[0]?.id ?? "").split(":")[1];
    if (!seller) throw new MarketError(409, "connect");
    return job({ call, conn, seller, item: (sku) => `${LISTINGS}/${encodeURIComponent(seller)}/${encodeURIComponent(sku)}` });
  });

  async function ready(row, { country }) {
    const market = marketOf(country);
    return as(row, async ({ call, conn }) => {
      const mine = ((await call("/sellers/v1/marketplaceParticipations")).payload ?? []).find((p) => p?.marketplace?.id === market.id);
      const state = !mine?.participation?.isParticipating ? "account" : mine.participation.hasSuspendedListings ? "paused" : "ready";
      return { state, currency: market.currency, link: state === "ready" ? `${market.central}/inventory` : market.central, addLink: `${market.central}/product-search`, accountName: conn.accountName ?? null };
    });
  }

  const pageOf = (market) => (item) => {
    const said = (item.summaries ?? []).find((s) => s.marketplaceId === market.id) ?? item.summaries?.[0] ?? {};
    const pictures = ((item.images ?? []).find((s) => s.marketplaceId === market.id) ?? item.images?.[0])?.images ?? [];
    const picture = pictures.filter((i) => i.variant === "MAIN" && /^https:\/\//.test(i.link ?? "")).sort((a, b) => Math.abs((a.width ?? 0) - 160) - Math.abs((b.width ?? 0) - 160))[0];
    const facts = [said.brand, said.contributors?.find((c) => c?.value)?.value, said.size, said.color].map((x) => cut(x, 60)).filter(Boolean);
    return { page: item.asin, title: cut(said.itemName || "No name", 200), by: [...new Set(facts)].slice(0, 3).join(", "), photo: picture?.link ?? "", link: `${market.site}/dp/${item.asin}` };
  };
  const conditionOf = (condition) => (condition === "used" ? "used_good" : "new_new");
  /** Why this seller can't sell on a page, or null. */
  async function closedTo(call, seller, market, page, condition) {
    const { restrictions = [] } = await call("/listings/2021-08-01/restrictions", { query: { asin: page, sellerId: seller, marketplaceIds: market.id, conditionType: conditionOf(condition) } });
    const why = restrictions.flatMap((r) => r.reasons ?? [])[0];
    if (!why) return null;
    const link = (why.links ?? []).map((l) => l.resource).find((l) => /^https:\/\/[a-z.]+\.amazon\.(ca|com)\//.test(l ?? "")) ?? "";
    return { ask: why.reasonCode === "APPROVAL_REQUIRED", said: cut(why.message, 240), link };
  }

  /**
   * The pages each choice could go on, best first. `words` is what the owner typed ("" = work it out from the product):
   * a link or a page's number finds that one page, a barcode the pages that carry it, anything else a search.
   */
  async function suggest(row, { country, words, title, lines, condition }) {
    const market = marketOf(country);
    return as(row, async ({ call, seller }) => {
      const shown = { marketplaceIds: market.id, includedData: "summaries,images", pageSize: PAGES_SHOWN };
      const search = async (query) => ((await orNone(call(CATALOG, { query: { ...shown, ...query } })))?.items ?? []).map(pageOf(market));
      const linkTo = (page) => `${market.site}/dp/${page}`;
      const byWords = new Map();
      const found = async (text) => {
        const key = cut(text, 200);
        if (!key) return [];
        if (!byWords.has(key)) {
          const digits = key.replace(/[\s-]/g, "");
          const page = pageIn(key);
          byWords.set(key, page ? search({ identifiers: page, identifiersType: "ASIN" })
            : /^(\d{12,14}|\d{8}|\d{9}[\dX])$/.test(digits) ? search({ identifiers: digits, identifiersType: digits.length === 12 ? "UPC" : digits.length === 10 || /^97[89]/.test(digits) ? "ISBN" : digits.length === 14 ? "GTIN" : "EAN" })
            : search({ keywords: key.replace(/,/g, " ") }));
        }
        return byWords.get(key);
      };
      const answer = [];
      for (const line of lines) {
        // The page it is on already comes first, then the ones that carry its barcode.
        const kept = !words && line.page ? await found(linkTo(line.page)) : [];
        const exact = words ? [] : kept.length ? kept : await found(line.gtin);
        const pages = words ? await found(words) : exact.length ? exact : await found([title, line.name].filter(Boolean).join(" "));
        // Only a barcode proves it is the same product. One found by its words waits for the owner to say so.
        answer.push({ variantId: line.variantId, pages: pages.slice(0, PAGES_SHOWN), page: exact[0]?.page ?? "", sure: exact.length > 0 });
      }
      const sure = [...new Set(answer.map((a) => a.page).filter(Boolean))].slice(0, 5);
      const closed = {};
      for (const page of sure) { const why = await closedTo(call, seller, market, page, condition); if (why) closed[page] = why; }
      return { lines: answer, closed, addLink: `${market.central}/product-search` };
    });
  }

  const offerOf = (market, line, condition) => ({
    condition_type: [{ value: conditionOf(condition), marketplace_id: market.id }],
    merchant_suggested_asin: [{ value: line.page, marketplace_id: market.id }],
    fulfillment_availability: [{ fulfillment_channel_code: "DEFAULT", quantity: line.quantity }],
    purchasable_offer: [{ marketplace_id: market.id, currency: market.currency, audience: "ALL", our_price: [{ schedule: [{ value_with_tax: line.price }] }] }],
  });
  const wrongIn = (answer) => (answer?.issues ?? []).find((i) => i.severity === "ERROR");
  const accepted = (answer) => {
    const wrong = wrongIn(answer);
    if (answer?.status === "INVALID" || wrong) throw new MarketError(422, null, wrong?.message || "It didn't accept this listing.");
    return answer;
  };

  /** Lists every choice on its page, or brings them up to date. All are tried first, so half a product is never left up. */
  async function list(row, product, { have = {}, keep }) {
    const market = marketOf(product.country);
    return as(row, async ({ call, seller, item }) => {
      const lines = product.lines.map((l) => ({ variantId: l.variantId || "", sku: amazonSku(row.shopId, product.productId, l.variantId, l.page), offerId: l.page, page: l.page, price: l.price, quantity: l.quantity }));
      for (const page of new Set(lines.map((l) => l.page))) {
        const why = await closedTo(call, seller, market, page, product.condition);
        if (why) throw new MarketError(422, null, why.ask ? `You need Amazon's approval to sell on this page. ${why.said}` : why.said);
      }
      const put = (line, mode) => call(item(line.sku), {
        method: "PUT", query: { marketplaceIds: market.id, ...(mode ? { mode } : {}) },
        json: { productType: "PRODUCT", requirements: "LISTING_OFFER_ONLY", attributes: offerOf(market, line, product.condition) },
      });
      for (const line of lines) accepted(await put(line, "VALIDATION_PREVIEW"));
      const before = new Set(have.listingId ? have.skus ?? [] : []);
      const skus = lines.map((l) => l.sku);
      const remove = (sku) => orNone(call(item(sku), { method: "DELETE", query: { marketplaceIds: market.id } }));
      const remote = { listingId: `amazon-${product.productId}`, skus, url: `${market.site}/dp/${lines[0].page}` };
      const made = [];
      // Written down first: a try that dies here can still be taken down.
      await keep({ ...remote, skus: [...new Set([...before, ...skus])] });
      try {
        for (const line of lines) { made.push(line.sku); accepted(await put(line)); }
      } catch (err) {
        let left = false;
        for (const sku of made.filter((s) => !before.has(s))) await remove(sku).catch(() => { left = true; });
        if (!left) await keep(before.size ? { ...have, skus: [...before] } : { listingId: null, skus: [], url: null });
        throw err;
      }
      // Choices that left the product, or moved to another page.
      for (const sku of before) if (!skus.includes(sku)) await remove(sku);
      return { lines, remote };
    });
  }

  const end = (row, listing) => as(row, async ({ call, item }) => {
    const market = marketOf(listing.country);
    for (const sku of new Set([...(listing.remote?.skus ?? []), ...(listing.lines ?? []).map((l) => l.sku)])) await orNone(call(item(sku), { method: "DELETE", query: { marketplaceIds: market.id } }));
  });

  /** New numbers for listed choices. Answers the SKUs that took, and Amazon's words for the rest. */
  const update = (row, listing, changes) => as(row, async ({ call, item }) => {
    const market = marketOf(listing.country);
    const done = [];
    const refused = [];
    for (const c of changes) {
      const all = offerOf(market, c, listing.condition);
      try {
        accepted(await call(item(c.sku), {
          method: "PATCH", query: { marketplaceIds: market.id },
          json: { productType: "PRODUCT", patches: ["fulfillment_availability", "purchasable_offer"].map((name) => ({ op: "merge", path: `/attributes/${name}`, value: all[name] })) },
        }));
        done.push(c.sku);
      } catch (err) {
        if (!(err instanceof MarketError) || err.lost || err.status === 429 || err.status >= 500) throw err;
        refused.push(err.said || "It didn't take the new price or number.");
      }
    }
    return { done, refused };
  });

  /** Amazon says yes first and looks closer afterwards: what it found wrong with a listing since, or null. */
  const check = (row, listing) => as(row, async ({ call, item }) => {
    const market = marketOf(listing.country);
    for (const line of listing.lines) {
      const there = await orNone(call(item(line.sku), { query: { marketplaceIds: market.id, includedData: "issues" } }));
      if (!there) return "This listing isn't there any more. List it again, or take it off here.";
      const wrong = wrongIn(there);
      if (wrong) return cut(wrong.message, 240);
    }
    return null;
  });

  /** One order in the shop's own terms. The buyer's Amazon email is left behind: Amazon allows no writing to its buyers. */
  function readOrder(o, money = null) {
    const lines = (o.orderItems ?? []).map((l) => {
      const quantity = Math.max(1, Number(l.quantityOrdered) || 1);
      const part = (type) => (l.proceeds?.breakdowns ?? []).filter((b) => b.type === type).reduce((n, b) => n + num(b.subtotal), 0);
      const item = part("ITEM") || num(l.product?.price?.unitPrice) * quantity;
      const theirs = (l.tax?.taxCollections ?? []).some((t) => t.model === "MARKETPLACE_FACILITATOR");
      return {
        lineId: String(l.orderItemId), sku: l.product?.sellerSku ?? "", title: cut(l.product?.title, 200), quantity, price: cents(item / quantity), item, discount: Math.abs(part("DISCOUNT")),
        shipping: part("SHIPPING") + part("GIFT_WRAP") + part("COD_FEE") + part("OTHER"), tax: theirs ? 0 : part("TAX"), collected: theirs ? part("TAX") : 0,
      };
    });
    const sum = (key) => cents(lines.reduce((n, l) => n + l[key], 0));
    const tip = num((o.proceeds?.breakdowns ?? []).find((b) => b.type === "DELIVERY_TIP")?.subtotal);
    const [subtotal, discount, shipping, tax] = [sum("item"), sum("discount"), cents(sum("shipping") + tip), sum("tax")];
    const total = cents(subtotal - discount + shipping + tax);
    const to = o.recipient?.deliveryAddress ?? {};
    const state = o.fulfillment?.fulfillmentStatus;
    return {
      id: String(o.orderId), status: state === "CANCELLED" ? "cancelled" : money && total > 0 && money.refunded >= total - 0.01 ? "refunded" : "paid",
      createdAt: o.createdTime, changedAt: o.lastUpdatedTime, paidAt: o.createdTime, shipBy: o.fulfillment?.shipByWindow?.latestDateTime ?? null, sent: state === "SHIPPED",
      currency: o.proceeds?.grandTotal?.currencyCode ?? MARKET_MONEY[o.salesChannel?.marketplaceId] ?? "", subtotal, discount, shipping, tax, collectedTax: sum("collected"), total,
      // null: Amazon hasn't said yet, which is not the same as none.
      fee: money ? money.fee : null, refunded: money ? Math.min(money.refunded, total) : 0, buyer: null,
      lines: lines.map(({ lineId, sku, title, quantity, price }) => ({ lineId, sku, title, quantity, price })),
      shipTo: {
        name: cut(to.name || to.companyName, 100), phone: cut(to.phone, 40), line1: cut(to.addressLine1, 200), line2: cut([to.name ? to.companyName : "", to.addressLine2, to.addressLine3].filter(Boolean).join(", "), 200),
        city: cut(to.city || to.municipality, 100), region: cut(to.stateOrRegion, 60), postalCode: cut(to.postalCode, 20), country: cut(to.countryCode, 2),
      },
    };
  }
  const MARKET_MONEY = Object.fromEntries(Object.values(MARKETS).map((m) => [m.id, m.currency]));
  const WANTED = "RECIPIENT,PROCEEDS,FULFILLMENT,TAX";

  async function entries(call, query) {
    const found = [];
    let nextToken;
    for (let page = 0; page < 10; page += 1) {
      const { payload = {} } = await call(MONEY, { query: { ...query, ...(nextToken ? { nextToken } : {}) } });
      found.push(...(payload.transactions ?? []));
      nextToken = payload.nextToken;
      if (!nextToken) break;
    }
    return found;
  }

  /** Once an hour: the orders Amazon posted a fee or a refund for since, with what it kept and gave back in all. */
  async function moneySince(call, since, mark) {
    const before = mark && typeof mark === "object" ? mark : {};
    if (now() - (Date.parse(before.at) || 0) < HOUR) return { orders: [], mark: before };
    const seen = new Set(Array.isArray(before.seen) ? before.seen : []);
    const from = before.at ? Math.min(Date.parse(before.at) - HOUR, now() - MONEY_BACK_MS) : Date.parse(since);
    const keyOf = (e) => hash(`${e.transactionId ?? ""}|${named(e, "ORDER_ID")}|${e.transactionType}|${e.postedDate}`).slice(0, 12);
    const posted = (await entries(call, { postedAfter: new Date(Math.min(from, now() - 10 * 60_000)).toISOString() })).filter((e) => named(e, "ORDER_ID"));
    const byOrder = new Map();
    for (const e of posted) if (!seen.has(keyOf(e))) byOrder.set(named(e, "ORDER_ID"), [...(byOrder.get(named(e, "ORDER_ID")) ?? []), e]);
    const orders = [];
    const some = [...byOrder].slice(0, MONEY_AT_ONCE);
    for (const [id, fresh] of some) {
      const order = (await orNone(call(`${ORDERS}/${encodeURIComponent(id)}`, { query: { includedData: WANTED } })))?.order;
      if (order && order.fulfillment?.fulfilledBy !== "AMAZON") orders.push(readOrder(order, moneyOf(await entries(call, { relatedIdentifierName: "ORDER_ID", relatedIdentifierValue: id }))));
      for (const e of fresh) seen.add(keyOf(e));
    }
    // More waiting than one look takes: the next look carries on instead of waiting an hour.
    const at = byOrder.size > some.length ? before.at ?? new Date(now() - 2 * HOUR).toISOString() : new Date(now()).toISOString();
    return { orders, mark: { at, seen: [...seen].slice(-SEEN_MAX) } };
  }

  /** Every paid order the shop sends itself, changed since then, and those with money news. `mark` comes back with the next look. */
  const orders = (row, { since, countries = [], mark = null }) => {
    const until = new Date(now() - 5 * 60_000).toISOString();
    const here = countries.map((c) => MARKETS[c]?.id).filter(Boolean);
    if (!here.length) return { orders: [], until: until > since ? until : since, mark };
    return as(row, async ({ call }) => {
      const found = [];
      let paginationToken;
      for (let page = 0; ; page += 1) {
        if (page >= ORDER_PAGES) throw new MarketError(502, "too_many");
        const answer = await call(ORDERS, { query: { lastUpdatedAfter: since, marketplaceIds: here.join(","), fulfilledBy: "MERCHANT", fulfillmentStatuses: "UNSHIPPED,PARTIALLY_SHIPPED,SHIPPED,CANCELLED", includedData: WANTED, ...(paginationToken ? { paginationToken } : {}) } });
        found.push(...(answer.orders ?? []).map((o) => readOrder(o)));
        paginationToken = answer.pagination?.nextToken;
        if (!paginationToken) break;
      }
      let money = { orders: [], mark };
      try { money = await moneySince(call, since, mark); } catch (err) {
        if (err.lost) throw err;
        console.error(`Amazon's fees for ${row.shopId} couldn't be read:`, err?.said || err?.message || err); // the orders themselves still count
      }
      const told = new Map(money.orders.map((o) => [o.id, o]));
      return { orders: [...found.filter((o) => !told.has(o.id)), ...told.values()], until: until > since ? until : since, mark: money.mark };
    });
  };

  const ship = (row, { orderId, lines, carrier, tracking, shippedAt, country }) => as(row, async ({ call }) => {
    const number = String(tracking ?? "").trim();
    if (!number) throw new MarketError(422, "tracking");
    const known = CARRIERS.find(([match]) => match.test(String(carrier ?? "")))?.[1];
    // The same parcel told twice is the same number at Amazon, so an answer that got lost never makes a second parcel.
    const packageReferenceId = String((parseInt(hash(JSON.stringify([number, lines])).slice(0, 7), 16) || 0) + 1);
    await call(`/orders/v0/orders/${encodeURIComponent(orderId)}/shipmentConfirmation`, {
      method: "POST",
      json: {
        marketplaceId: marketOf(country).id,
        packageDetail: { packageReferenceId, carrierCode: known ?? "Other", ...(known ? {} : { carrierName: cut(carrier, 60) || "Other" }), trackingNumber: number, shipDate: shippedAt, orderItems: lines.map((l) => ({ orderItemId: l.lineId, quantity: l.quantity })) },
      },
    });
  });

  return { place: "amazon", maxLines: 50, byPage: true, ready, suggest, list, end, update, check, orders, ship };
}
