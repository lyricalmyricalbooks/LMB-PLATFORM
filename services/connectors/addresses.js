// Apps that take a message at a web address the owner pastes in: Discord and Slack (a channel), Make (a scenario), Zapier
// (a Zap) and Another app (anything). The same care as the bookings' own addresses (apps/shop/functions/bookingHooks.js): https only, never an
// address inside a network, redirects not followed.
//
// What each one gets, and never gets:
//   Discord      the order's number, what was bought and the total. Never who bought it.
//   Slack        the same as Discord.
//   Make         each paid order with the customer and where it ships.
//   Zapier       the same as Make.
//   Another app  the same, when it's paid, sent or refunded, signed so the other end can check it came from here.
import { createHmac } from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import { isIP, isIPv4 } from "node:net";
import { ConnectorError } from "./errors.js";

const TIMEOUT_MS = 10_000;
export const SIGNATURE_HEADER = "X-Colophon-Order-Signature";
const EVENT = Object.freeze({ "orders/paid": "order.paid", "orders/shipped": "order.sent", "orders/refunded": "order.refunded" });

/** Why this can't be the address, or "". */
export function addressProblem(value) {
  let u;
  try { u = new URL(value); } catch { return "Paste the full web address, starting with https://."; }
  if (u.protocol !== "https:") return "The address must start with https://.";
  if (u.username || u.password) return "Take the name and password out of the address.";
  if (u.port && u.port !== "443") return "Use an address without a port number.";
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (isIP(host) || !host.includes(".") || /(^|\.)(localhost|local|internal|localdomain|lan|corp|intranet|home\.arpa)\.?$/.test(host)) return "Use the web address the other app gave you.";
  return value.length > 1000 ? "That address is too long." : "";
}

/** True for an address no outside app lives at: this machine, a private network, or the cloud's own. */
export function privateAddress(ip) {
  if (isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (/^::ffff:\d+\./.test(v)) return privateAddress(v.slice(7));
  // Only global addresses (2000::/3) are outside; everything else is local, private or reserved. 64:ff9b and 2002 wrap
  // an older address, which could be a private one.
  return !/^[23][0-9a-f]{3}:/.test(v) || v.startsWith("2002:");
}

const DISCORD = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api(?:\/v\d+)?\/webhooks\/(\d{5,25})\/([A-Za-z0-9_-]{20,200})\/?(?:\?.*)?$/;
export function discordProblem(value) {
  return DISCORD.test(value) ? "" : "That isn't a Discord channel address. It starts with https://discord.com/.";
}
const DISCORD_HOME = "https://discord.com/api/webhooks";
const discordAddress = (value) => { const [, id, token] = DISCORD.exec(value) ?? []; return `${DISCORD_HOME}/${id}/${token}`; };
export function makeProblem(value) {
  const problem = addressProblem(value);
  if (problem) return problem;
  const u = new URL(value);
  return /^hook\.(?:[a-z0-9-]+\.)?make\.(?:com|celonis\.com)$/.test(u.hostname) && u.pathname.length > 8 ? "" : "That isn't a Make address. It starts with https://hook. and has make.com in it.";
}

const SLACK = /^https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]{5,20}\/B[A-Z0-9]{5,20}\/[A-Za-z0-9]{16,80}$/;
export const slackProblem = (value) => (SLACK.test(value) ? "" : "That isn't a Slack channel address. It starts with https://hooks.slack.com/services/.");
const ZAPIER = /^https:\/\/hooks\.zapier\.com\/hooks\/(?:catch|standard)\/\d+\/[A-Za-z0-9,]+(?:\/[A-Za-z0-9/]*)?$/;
export const zapierProblem = (value) => (ZAPIER.test(value) ? "" : "That isn't a Zapier address. It starts with https://hooks.zapier.com/hooks/.");

const words = (name, status) => {
  if (!status) return `${name} didn't answer.`;
  if (status === 401 || status === 403) return `${name} refused it. Check the address is still switched on there.`;
  if (status === 404 || status === 410) return "The address isn't there any more. Copy it again and connect again.";
  if (status === 429) return `${name} asked us to slow down. We'll try again shortly.`;
  if (status >= 300 && status < 400) return "The address moves somewhere else. Paste the final address.";
  return `${name} answered with an error (${status}).`;
};
const kind = (status) => (!status || status === 408 || status === 429 || status >= 500 ? "later" : [400, 413, 422].includes(status) ? "refused" : "stop");

async function post({ name, url, body, fetch, lookup, headers = {}, method = "POST" }) {
  let addresses;
  try { addresses = await lookup(new URL(url).hostname, { all: true }); } catch { throw new ConnectorError("later", words(name, 0)); }
  if (!addresses.length || addresses.some((a) => privateAddress(a.address))) throw new ConnectorError("stop", "Use the web address the other app gave you.");
  let status = 0;
  let answer = null;
  try {
    const response = await fetch(url, { method, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": "Colophon-Orders/1", ...(body ? { "Content-Type": "application/json" } : {}), ...headers }, ...(body ? { body } : {}) });
    status = response.status;
    if (method === "GET") answer = await response.json().catch(() => null);
    else await response.body?.cancel?.();
  } catch { status = 0; }
  if (status < 200 || status >= 300) throw new ConnectorError(kind(status), words(name, status));
  return answer;
}

export function money(amount, currency) {
  const value = Number(amount) || 0;
  try { return new Intl.NumberFormat("en", { style: "currency", currency: String(currency || "").toUpperCase(), currencyDisplay: "narrowSymbol" }).format(value) + ` ${String(currency).toUpperCase()}`; } catch { return value.toFixed(2); }
}
/** A title can hold marks Discord would read as formatting or a link. */
const plain = (value, max = 200) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/([\\`*_~|>[\]()#@<])/g, "\\$1");

/** The message for a new order: nothing about who bought it. */
export function discordMessage(order) {
  const items = order.items ?? [];
  const lines = items.slice(0, 15).map((i) => `${i.quantity ?? 1} × ${plain(i.title) || "Item"}`);
  if (items.length > 15) lines.push(`and ${items.length - 15} more`);
  return {
    allowed_mentions: { parse: [] },
    embeds: [{ title: `New order ${plain(order.orderNumber, 60)}`, description: lines.join("\n").slice(0, 3500), color: 0x2f7d5b, footer: { text: `Total ${money(order.totals?.total, order.currency)}` } }],
  };
}

/** Slack reads only these three as marks; everything else is shown as typed (`plain_text` items, no formatting). */
const slackText = (value, max = 200) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** The message for a new order in Slack: nothing about who bought it. */
export function slackMessage(order) {
  const items = order.items ?? [];
  const lines = items.slice(0, 15).map((i) => `${i.quantity ?? 1} × ${String(i.title ?? "").replace(/\s+/g, " ").trim().slice(0, 150) || "Item"}`);
  if (items.length > 15) lines.push(`and ${items.length - 15} more`);
  const number = String(order.orderNumber ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const total = money(order.totals?.total, order.currency);
  const plainText = (text) => ({ type: "plain_text", text, emoji: false });
  return {
    // What a phone's notification shows.
    text: slackText(`New order ${number}, ${total}`),
    blocks: [
      { type: "header", text: plainText(`New order ${number}`.trim()) },
      ...(lines.length ? [{ type: "section", text: plainText(lines.join("\n").slice(0, 2900)) }] : []),
      { type: "context", elements: [plainText(`Total ${total}`)] },
    ],
  };
}

/** The order as Make, Zapier and any other app get it. */
export function orderMessage(event, order, { id, at, shop }) {
  const to = order.shipTo;
  return {
    event, id, at, shop,
    order: {
      number: order.orderNumber ?? order.id, id: order.id, createdAt: order.createdAt ?? null, currency: String(order.currency ?? "").toUpperCase(),
      items: (order.items ?? []).map((i) => ({ title: i.title ?? "", sku: i.sku ?? "", quantity: i.quantity ?? 1, price: i.price ?? 0 })),
      totals: { subtotal: order.totals?.subtotal ?? 0, shipping: order.totals?.shipping ?? 0, tax: order.totals?.tax ?? 0, discount: order.totals?.discount ?? 0, total: order.totals?.total ?? 0 },
      customer: { name: order.customer?.name ?? "", email: order.customer?.email ?? "", phone: order.customer?.phone ?? "" },
      shipTo: to ? { name: to.name ?? "", line1: to.line1 ?? "", line2: to.line2 ?? "", city: to.city ?? "", region: to.region ?? "", postalCode: to.postalCode ?? "", country: to.country ?? "" } : null,
      tracking: order.tracking ?? null, refunded: ["refunded", "partially_refunded"].includes(order.paymentStatus) ? order.paymentStatus : "",
    },
  };
}
/** A made-up order, so the other app can learn its shape. */
const SAMPLE = Object.freeze({
  id: "sample", orderNumber: "SAMPLE-1", currency: "CAD", paymentStatus: "paid", items: [{ title: "Sample product", sku: "SAMPLE", quantity: 2, price: 12 }],
  totals: { subtotal: 24, shipping: 5, tax: 0, discount: 0, total: 29 }, customer: { name: "Sample Customer", email: "customer@example.com", phone: "" },
  shipTo: { name: "Sample Customer", line1: "1 Sample Street", city: "Toronto", region: "ON", postalCode: "M5V 2T6", country: "CA" }, tracking: null,
});

export const signatureOf = (phrase, body, seconds) => `t=${seconds},v1=${createHmac("sha256", phrase).update(`${seconds}.${body}`).digest("hex")}`;

export function createDiscord({ details, fetch, lookup = dnsLookup }) {
  const url = discordAddress(details.address);
  const send = (message) => post({ name: "Discord", url: `${url}?wait=true`, body: JSON.stringify(message), fetch, lookup });
  return {
    /** Reads the channel's own name for this address; nothing is posted. */
    async account() {
      const found = await post({ name: "Discord", url, method: "GET", fetch, lookup });
      return typeof found?.name === "string" ? found.name.slice(0, 80) : "";
    },
    order: (_topic, order) => send(discordMessage(order)),
    /** A channel address our own sign-in made is taken away again; one the owner pasted is theirs. */
    goodbye: async () => { if (details.made) await post({ name: "Discord", url, method: "DELETE", fetch, lookup }); },
    test: () => send({ allowed_mentions: { parse: [] }, content: "Hello from your shop. New orders will show up here." }),
  };
}

export function createSlack({ details, fetch, lookup = dnsLookup, signIns }) {
  const send = (message) => post({ name: "Slack", url: details.address, body: JSON.stringify(message), fetch, lookup });
  const test = () => send({ text: "Hello from your shop. New orders will show up here." });
  return {
    // Slack has no way to ask about an address, so the hello is what checks it. The sign-in has already named the channel.
    async account() { await test(); return details.place ?? ""; },
    order: (_topic, order) => send(slackMessage(order)),
    /** What our own sign-in was given is handed back; an address the owner pasted is theirs. */
    goodbye: async () => { if (details.token) await signIns.revoke("slack", details.token); },
    test,
  };
}

function createOrderAddress(name, { details, fetch, lookup = dnsLookup, now, shop, phrase }) {
  const send = (message) => {
    const body = JSON.stringify(message);
    return post({ name, url: details.address, body, fetch, lookup, headers: phrase ? { [SIGNATURE_HEADER]: signatureOf(phrase, body, Math.floor(now().getTime() / 1000)) } : {} });
  };
  const test = () => send(orderMessage("test", { ...SAMPLE, createdAt: now().toISOString() }, { id: "test", at: now().toISOString(), shop }));
  return {
    // The only way to know the address works is to send it something: the made-up order.
    async account() { await test(); return new URL(details.address).hostname; },
    order: (topic, order, id) => send(orderMessage(EVENT[topic], order, { id, at: now().toISOString(), shop })),
    test,
  };
}
export const createMake = (options) => createOrderAddress("Make", { ...options, phrase: null });
export const createZapier = (options) => createOrderAddress("Zapier", { ...options, phrase: null });
export const createAnyApp = (options) => createOrderAddress("The other app", options);
