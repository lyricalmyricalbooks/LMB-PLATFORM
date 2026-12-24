// In-memory stand-ins for the marketplaces service's tests: a pretend place (a driver that remembers what it was asked)
// and a pretend eBay behind one `fetch`, for the real client and driver. Nothing here reaches a marketplace.
import { MarketError } from "./errors.js";
import { EBAY } from "../social/endpoints.js";

/** A pretend place. `failOn` names calls that throw until cleared. */
export function fakeMarket({ maxLines = 100 } = {}) {
  const world = { calls: [], failOn: {}, up: new Map(), orders: [], refuse: [], answer: { state: "ready", missing: [], policies: {}, currency: "CAD" } };
  let made = 0;
  const run = (name, ...args) => {
    world.calls.push([name, ...args]);
    const f = world.failOn[name];
    if (f) throw f instanceof Error ? f : new MarketError(f.status ?? 503, f.code ?? null, f.said ?? "", f);
  };
  return {
    world, maxLines,
    async ready() { run("ready"); return structuredClone(world.answer); },
    async suggest(row, asked) { run("suggest", asked); return { categories: [{ id: "10", name: "Mugs", path: "Home" }], categoryId: asked.categoryId || "10", asks: [] }; },
    async list(row, product, { have, keep }) {
      run("list", product.productId, have);
      const listingId = have.listingId ?? `L${(made += 1)}`;
      await keep({ listingId });
      if (world.failOn.half) { const f = world.failOn.half; delete world.failOn.half; throw new MarketError(422, null, f.said ?? "half-made"); }
      world.up.set(listingId, product);
      return { lines: product.lines.map((l) => ({ variantId: l.variantId, sku: `S-${product.productId}-${l.variantId}`, offerId: `O-${l.variantId}`, price: l.price, quantity: l.quantity })), remote: { listingId, url: `https://market.example/${listingId}` } };
    },
    async end(row, listing) { run("end", listing.productId); world.up.delete(listing.remote.listingId); },
    async update(row, listing, changes) { run("update", listing.productId, changes.map((c) => [c.variantId, c.quantity, c.price])); return { done: changes.map((c) => c.sku).filter((s) => !world.refuse.includes(s)), refused: changes.filter((c) => world.refuse.includes(c.sku)).map(() => "Too many changes today.") }; },
    async orders(row, { since }) { run("orders", since); return { orders: structuredClone(world.orders), until: "2026-12-24T15:00:00.000Z" }; },
    async ship(row, sent) { run("ship", sent); },
  };
}

const reply = (status, body) => ({ status, ok: status < 300, json: async () => { if (body === undefined) throw new Error("no body"); return structuredClone(body); } });
const no = (status, errorId, message) => reply(status, { errors: [{ errorId, message }] });

/** eBay's calls behind one `fetch`. `loseAnswer`: a path whose next answer is lost after the thing was done; `refuse`: { path: [status, id, words] }. */
export function fakeEbay() {
  const world = {
    requests: [], items: new Map(), groups: new Map(), offers: new Map(), locations: new Map(), listings: new Map(), programs: [], shipped: [], orders: [], tokens: new Set(["app"]),
    policies: { payment: [{ paymentPolicyId: "p1", name: "Paid at once" }], returns: [{ returnPolicyId: "r1", name: "30 days" }], shipping: [{ fulfillmentPolicyId: "f1", name: "Letter mail" }, { fulfillmentPolicyId: "f2", name: "Parcel" }] },
    aspects: [{ localizedAspectName: "Brand", aspectConstraint: { aspectRequired: true, aspectMode: "FREE_TEXT" }, aspectValues: [{ localizedValue: "Handmade" }] }, { localizedAspectName: "Colour", aspectConstraint: { aspectRequired: false } }],
    publicKey: null, loseAnswer: null, refuse: {}, revoked: 0,
  };
  let next = 100;
  const publish = (offers) => {
    const listingId = offers.find((o) => o.listing)?.listing.listingId ?? String((next += 1));
    for (const o of offers) Object.assign(o, { status: "PUBLISHED", listing: { listingId } });
    world.listings.set(listingId, offers.map((o) => o.sku));
    return reply(200, { listingId });
  };
  function answer(method, path, q, body) {
    let m;
    if (path === "/sell/account/v1/program/opt_in") { world.programs.push(body.programType); return reply(200); }
    if (path === "/sell/account/v1/payment_policy") return reply(200, { paymentPolicies: world.policies.payment });
    if (path === "/sell/account/v1/return_policy") return reply(200, { returnPolicies: world.policies.returns });
    if (path === "/sell/account/v1/fulfillment_policy") return reply(200, { fulfillmentPolicies: world.policies.shipping });
    if (path === "/commerce/taxonomy/v1/get_default_category_tree_id") return reply(200, { categoryTreeId: "2" });
    if (path.endsWith("/get_category_suggestions")) return reply(200, { categorySuggestions: [{ category: { categoryId: "20", categoryName: "Mugs" }, categoryTreeNodeAncestors: [{ categoryName: "Tableware", categoryTreeNodeLevel: 2 }, { categoryName: "Home", categoryTreeNodeLevel: 1 }] }] });
    if (path.endsWith("/get_item_aspects_for_category")) return reply(200, { aspects: world.aspects });
    if (path.startsWith("/commerce/notification/v1/public_key/")) return world.publicKey ? reply(200, { algorithm: "ECDSA", digest: "SHA1", key: world.publicKey }) : no(404, 1, "none");
    if ((m = /^\/sell\/inventory\/v1\/location\/([^/]+)$/.exec(path))) {
      if (method === "GET") return world.locations.has(m[1]) ? reply(200, world.locations.get(m[1])) : no(404, 25804, "no location");
      world.locations.set(m[1], body); return reply(204);
    }
    if ((m = /^\/sell\/inventory\/v1\/inventory_item\/([^/]+)$/.exec(path))) { world.items.set(m[1], body); return reply(204); }
    if ((m = /^\/sell\/inventory\/v1\/inventory_item_group\/([^/]+)$/.exec(path))) { world.groups.set(m[1], body); return reply(204); }
    if (path === "/sell/inventory/v1/offer" && method === "GET") {
      const found = [...world.offers.values()].filter((o) => o.sku === q.get("sku"));
      return found.length ? reply(200, { offers: found }) : no(404, 25713, "This Offer is not available");
    }
    if (path === "/sell/inventory/v1/offer") {
      if ([...world.offers.values()].some((o) => o.sku === body.sku)) return no(400, 25002, "Offer entity already exists.");
      const offerId = String((next += 1));
      world.offers.set(offerId, { ...body, offerId, status: "UNPUBLISHED" });
      return reply(201, { offerId });
    }
    if (path === "/sell/inventory/v1/offer/publish_by_inventory_item_group") return publish(world.groups.get(body.inventoryItemGroupKey).variantSKUs.map((sku) => [...world.offers.values()].find((o) => o.sku === sku)));
    if (path === "/sell/inventory/v1/offer/withdraw_by_inventory_item_group") {
      for (const o of world.offers.values()) if (world.groups.get(body.inventoryItemGroupKey).variantSKUs.includes(o.sku) && o.listing) { world.listings.delete(o.listing.listingId); Object.assign(o, { status: "UNPUBLISHED", listing: undefined }); }
      return reply(200);
    }
    if ((m = /^\/sell\/inventory\/v1\/offer\/(\d+)(\/publish|\/withdraw)?$/.exec(path))) {
      const offer = world.offers.get(m[1]);
      if (!offer) return no(404, 25713, "This Offer is not available");
      if (m[2] === "/publish") return publish([offer]);
      if (m[2] === "/withdraw") { if (!offer.listing) return no(400, 25002, "Not published"); world.listings.delete(offer.listing.listingId); Object.assign(offer, { status: "UNPUBLISHED", listing: undefined }); return reply(200, {}); }
      if (method === "PUT") { Object.assign(offer, body); return reply(200, { offerId: m[1] }); }
      return reply(200, offer);
    }
    if (path === "/sell/inventory/v1/bulk_update_price_quantity") {
      return reply(200, { responses: body.requests.map(({ sku, offers: [o] }) => { Object.assign(world.offers.get(o.offerId), { availableQuantity: o.availableQuantity, pricingSummary: { price: o.price } }); return { sku, offerId: o.offerId, statusCode: 200 }; }) });
    }
    if (path === "/sell/fulfillment/v1/order") { const from = Number(q.get("offset")); return reply(200, { orders: world.orders.slice(from, from + Number(q.get("limit"))) }); }
    if ((m = /^\/sell\/fulfillment\/v1\/order\/([^/]+)\/shipping_fulfillment$/.exec(path))) { world.shipped.push({ orderId: m[1], ...body }); return reply(201, {}); }
    return no(404, 0, `no fake for ${method} ${path}`);
  }
  async function fetch(url, init = {}) {
    const u = new URL(url);
    const method = init.method ?? "GET";
    const isForm = /x-www-form-urlencoded/.test(init.headers?.["Content-Type"] ?? "");
    const body = !init.body ? {} : isForm ? Object.fromEntries(new URLSearchParams(init.body)) : JSON.parse(init.body);
    world.requests.push({ method, url, path: u.pathname, body, headers: init.headers });
    if (url === EBAY.token) {
      if (body.grant_type === "client_credentials") return reply(200, { access_token: "app", expires_in: 7200 });
      if (body.grant_type === "authorization_code" ? body.code !== "eb-code" : body.refresh_token !== "eb-refresh") return reply(400, { error: "invalid_grant", error_description: "the provided grant is invalid" });
      const token = `eb-access-${(next += 1)}`;
      world.tokens.add(token);
      return reply(200, { access_token: token, expires_in: 7200, ...(body.code ? { refresh_token: "eb-refresh", refresh_token_expires_in: 47304000 } : {}) });
    }
    if (url === EBAY.revoke) { world.revoked += 1; return reply(200); }
    if (!world.tokens.has(String(init.headers?.Authorization).replace("Bearer ", ""))) return no(401, 1001, "Invalid access token");
    if (url === EBAY.identity) return reply(200, { userId: "u77", username: "moth_press" });
    const refusal = Object.entries(world.refuse).find(([path]) => u.pathname.includes(path))?.[1];
    if (refusal) return no(...refusal);
    const done = answer(method, u.pathname, u.searchParams, body);
    if (world.loseAnswer && u.pathname.endsWith(world.loseAnswer) && method !== "GET") { world.loseAnswer = null; throw new Error("the answer was lost"); }
    return done;
  }
  return { fetch, world };
}
