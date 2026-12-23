// Stallion Express, the Canadian courier (API v5, docs read 23 December 2026, https://docs.stallion.ca). Only these calls:
//
//   GET  /orders?per_page=1                do the details work
//   GET  /orders?search=<number>           is this order there already
//   POST /orders                           a paid order, waiting for its label (nothing is bought or charged)
//   GET  /shipments?order_id=<number>      the label the owner bought for it, and its tracking number
//
// The token needs Stallion's orders:write and shipments:read permissions. The owner checks the weight and buys the label
// on Stallion's own site.
import { ConnectorError, callJson } from "./errors.js";

export const STALLION = "https://ship.stallion.ca/api/v5";
/** Our usual parcel when a product has no weight we can send: a book in a padded mailer. */
export const USUAL_GRAMS = 500;
const CARRIERS = { canada_post: "Canada Post", usps: "USPS", ups: "UPS", fedex: "FedEx", purolator: "Purolator", dhl: "DHL", canpar: "Canpar", intelcom: "Intelcom" };
const text = (value, max = 190) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const postcode = (value) => String(value ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();

const words = (status, body) => {
  if (status === 401) return "Stallion didn't accept the token. Make a new one in Stallion and connect again.";
  if (status === 403) return "The Stallion token isn't allowed to do this. Make a new one that can change orders and see shipments, then connect again.";
  if (status === 429) return "Stallion asked us to slow down. We'll try again shortly.";
  if (!status || status >= 500) return "Stallion isn't answering right now. We'll try again shortly.";
  const first = Object.values(body?.error?.details ?? {})[0];
  const said = (Array.isArray(first) ? first[0] : null) ?? body?.error?.message;
  return typeof said === "string" ? `Stallion said: ${said.slice(0, 200)}` : "Stallion couldn't take this order.";
};

/** Stallion's order for a paid one, or null when there's nothing to post. */
export function stallionOrder(order, at) {
  const to = order?.shipTo;
  if (!to?.line1 || !to.city || !to.country) return null;
  const currency = String(order.currency || "CAD").toUpperCase();
  const items = (order.items ?? []).map((i) => ({ ...i, quantity: Number.isFinite(i.quantityToSend) ? i.quantityToSend : i.quantity ?? 1 })).filter((i) => i.quantity > 0);
  if (!items.length) return null;
  const made = Number.isFinite(Date.parse(order.createdAt ?? "")) ? new Date(order.createdAt) : at;
  return {
    store_id: null, display_id: text(String(order.orderNumber ?? order.id), 100),
    customer: {
      name: text(to.name, 100) || "Customer", address1: text(to.line1), address2: text(to.line2) || null, city: text(to.city, 100), province_code: text(to.region, 50) || null,
      postal_code: text(to.postalCode, 20) || null, country_code: text(to.country, 2).toUpperCase(),
    },
    items: items.map((i) => ({ title: text(i.title) || "Merchandise", sku: text(i.sku, 100) || null, quantity: i.quantity, value: Math.max(Number(i.price) || 0, 0), currency })),
    weight: USUAL_GRAMS, weight_unit: "g", value: Number(items.reduce((sum, i) => sum + Math.max(Number(i.price) || 0, 0) * i.quantity, 0).toFixed(2)), currency,
    ordered_at: made.toISOString().slice(0, 19).replace("T", " "),
  };
}

export function createStallion({ details, fetch, now }) {
  const call = (method, path, body, key) => callJson({
    fetch, url: `${STALLION}${path}`, method, body, words,
    headers: { Authorization: `Bearer ${details.key}`, "User-Agent": "Colophon-Shops/1", ...(body ? { "Content-Type": "application/json" } : {}), ...(key ? { "idempotency-key": key } : {}) },
  });
  return {
    async account() {
      await call("GET", "/orders?per_page=1");
      // Buying a label is read from the shipments, so a token that can't see them is refused now, not after the first order.
      await call("GET", "/shipments?per_page=1");
      return "";
    },
    /** Puts the order in Stallion once: it's looked for first, and a repeat within a day answers the same order. */
    async send(order, key) {
      const body = stallionOrder(order, now());
      if (!body) return null;
      const same = (row) => row?.display_id === body.display_id && postcode(row.customer?.postal_code) === postcode(body.customer.postal_code) && row.status !== "voided";
      const found = ((await call("GET", `/orders?${new URLSearchParams({ search: body.display_id, per_page: "100" })}`))?.data ?? []).find(same);
      const made = found ?? (await call("POST", "/orders", body, key))?.data;
      if (!made?.id) throw new ConnectorError("later", words(0));
      return { id: String(made.id), number: body.display_id, postcode: postcode(body.customer.postal_code) };
    },
    /** The bought label's tracking for one of our orders, or null while there is none. */
    async tracking({ number, postcode: to, since }) {
      const rows = (await call("GET", `/shipments?${new URLSearchParams({ order_id: number, per_page: "100" })}`))?.data ?? [];
      // Another shop on the same account can use the same number: the postal code and the date must fit too.
      const row = rows.find((s) => s.tracking_number && !["incomplete", "voided"].includes(s.status) && s.is_return !== true
        && postcode(s.to_address?.postal_code) === to && !(Date.parse(s.created_at ?? "") < Date.parse(since) - 86_400_000));
      return row ? { number: String(row.tracking_number), carrier: CARRIERS[String(row.service ?? "").split(".")[0]] ?? "Stallion Express" } : null;
    },
  };
}
export const stallionKey = (value) => (/^[A-Za-z0-9|._-]{20,4000}$/.test(value) ? "" : "That isn't a Stallion token. Copy all of it.");
