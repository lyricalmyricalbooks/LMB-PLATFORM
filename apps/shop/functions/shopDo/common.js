// What every area of the helper's actions shares (shopActions.js, shopDo/*.js): reading what the AI or the owner gave,
// refusing in words the owner can read, and "lines", one value each, shown old beside new and written only where the old
// one still stands.
//
// A line on a product: { productId, variantId, field, from, to }
// A line anywhere else: { path: "settings/website", at: ["collections", "#gifts", "productIds"], from, to }
//   `at` walks down from the document; "#id" is the entry with that id in a list, "@3" the fourth of a fixed list. From
//   null to an entry adds it, and undoing takes it out again. `show: { from, to }` is what the owner reads when the
//   value itself is ids or a list.
"use strict";
const { createHash } = require("node:crypto");
const { shopDate } = require("../shared/preorder");
const { zonedTime } = require("../shared/bookingTimes");
const { shopTimeZone } = require("../shared/shopTimeZone");

/** Something the owner can read; anything else thrown is a fault and stays a fault. */
class Refused extends Error {}
const refuse = (message) => { throw new Refused(message); };

const MAX_PRODUCTS = 100;
const text = (value, max) => String(value ?? "").trim().slice(0, max);
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(value);
const cents = (value) => Math.round(value * 100) / 100;
/** Keys in order: the database gives a record's fields back in its own order. */
const steady = (value) => (Array.isArray(value) ? value.map(steady)
  : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().filter((k) => value[k] !== undefined).map((k) => [k, steady(value[k])])) : value ?? null);
const same = (a, b) => JSON.stringify(steady(a)) === JSON.stringify(steady(b));
const variantsOf = (book) => (Array.isArray(book.variants) ? book.variants.filter(Boolean) : []);
const given = (value) => value !== undefined && value !== null && String(value).trim() !== "";
/** "a", "a and b", "a, b and c", and "a, b and 3 more" past five. */
function listed(names, max = 5) {
  const shown = names.length > max ? [...names.slice(0, max - 1), `${names.length - max + 1} more`] : names;
  return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
}
const plural = (n, noun, many = `${noun}s`) => `${n} ${n === 1 ? noun : many}`;

const bare = (value) => (typeof value === "string" ? value.replace(/^\$/, "").replace(/,(?=\d{3}\b)/g, "").trim() : value);
function money(value, message = "Give a price of 0 or more.") {
  const n = Number(bare(value));
  if (value === "" || value === null || value === undefined || !Number.isFinite(n) || n < 0 || n > 1000000) refuse(message);
  return cents(n);
}
function count(value, message = "Give the stock as a whole number, 0 or more.") {
  const n = Number(bare(value));
  if (value === "" || value === null || value === undefined || !Number.isInteger(n) || n < 0 || n > 1000000) refuse(message);
  return n;
}
function day(value) {
  const raw = text(value, 10);
  if (!raw) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw)) || new Date(raw).toISOString().slice(0, 10) !== raw) refuse("Give dates as year-month-day.");
  return raw;
}
function period(from, to, now) {
  const start = day(from), end = day(to);
  if (end && end < shopDate(now)) refuse("That end date has passed.");
  if (start && end && end < start) refuse("The end date must be on or after the start date.");
  return { start, end };
}
/** "yes", "on" and true against "no", "off" and false. */
function yes(value, message = "Say yes or no.") {
  const said = String(value ?? "").trim().toLowerCase();
  if (["yes", "true", "on", "1"].includes(said)) return true;
  if (["no", "false", "off", "0"].includes(said)) return false;
  return refuse(message);
}
/** Several ids or words given as a list or with commas between them, once each. */
const several = (value, max = 80) => [...new Set((Array.isArray(value) ? value : String(value ?? "").split(",")).map((v) => text(v, max)).filter(Boolean))];
/** The same thing asked for twice gets the same id, so a job's step still matches what was shown. */
const idFrom = (...parts) => `h${createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 16)}`;
const dayWords = (value) => new Date(`${String(value).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

/** When something goes out: `day` and `time?` in the shop's own time, as an instant. "" for now. */
function whenAt(ctx, request) {
  if (!given(request.day)) return "";
  const on = day(request.day), time = text(request.time, 5) || "09:00";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) refuse("Give the time like 09:00.");
  const at = new Date(zonedTime(on, time, shopTimeZone())).toISOString();
  if (at <= ctx.now.toISOString()) refuse("Pick a time still ahead.");
  return at;
}
const whenWords = (request) => `${dayWords(day(request.day))}, ${text(request.time, 5) || "09:00"}`;

// ── Products ──
const LABELS = { retailPrice: "Price", price: "Price", stockLevel: "Stock", isOnSale: "On sale", salePrice: "Sale price", saleStartsAt: "Sale starts", saleEndsAt: "Sale ends", title: "Name", description: "Description", metaTitle: "Search title", metaDescription: "Search description" };

/** A field of the product itself, or of one of its sizes, colours or editions. Absent reads as null. */
function valueAt(book, variantId, field) {
  if (!variantId) return book[field] ?? null;
  const variant = variantsOf(book).find((v) => v.id === variantId);
  if (!variant) return undefined;
  if (field === "stockLevel") return variant.stockLevel ?? variant.stock ?? null;
  return variant[field] ?? null;
}

/** The product patch for these lines. `clear` is what takes a field away again (it had no value before). */
function patchFor(book, lines, side, clear) {
  const patch = {};
  let variants = null;
  for (const line of lines) {
    const value = line[side];
    if (!line.variantId) {
      patch[line.field] = value === null ? clear() : value;
      continue;
    }
    variants = variants || variantsOf(book).map((v) => ({ ...v }));
    const variant = variants.find((v) => v.id === line.variantId);
    if (value === null) { delete variant[line.field]; if (line.field === "stockLevel") delete variant.stock; }
    else { variant[line.field] = value; if (line.field === "stockLevel") variant.stock = value; }
  }
  if (variants) patch.variants = variants;
  return patch;
}

function lineFor(book, productId, variantId, field, to, extra = {}) {
  const from = valueAt(book, variantId, field);
  if (from === undefined) refuse("That size, colour or edition isn't on the product any more.");
  const variant = variantId ? variantsOf(book).find((v) => v.id === variantId) : null;
  const name = text(book.title, 200);
  return {
    productId, variantId: variantId || "", field, from, to,
    label: LABELS[field] || field,
    product: variant ? `${name}, ${text(variant.name ?? variant.title, 80)}` : name,
    ...extra,
  };
}

// ── Anything else in the shop ──
// Kept as one string of JSON by the page that owns it, so it is opened on the way in and closed on the way out.
const JSON_FIELDS = { "adminPrefs/customerGroups": ["data"], "adminPrefs/dayNotes": ["data"] };

// A step "img:<address>" goes into a page's words (HTML): the description of the photo at that address.
const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag); return m ? m[1] ?? m[2] ?? "" : null; };
const plainAttr = (value) => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const IMG = /<img\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi;
const shows = (tag, key) => plainAttr(attr(tag, "src") ?? "") === key.slice(4);
/** The photo's description, null when it has none, false when the photo isn't there any more. */
function imageWords(html, key) {
  const tag = (html.match(IMG) || []).find((t) => shows(t, key));
  return tag ? (attr(tag, "alt") === null ? null : plainAttr(attr(tag, "alt"))) : false;
}
function withImageWords(html, key, words) {
  return html.replace(IMG, (tag) => {
    if (!shows(tag, key)) return tag;
    const bare = tag.replace(/\salt\s*=\s*(?:"[^"]*"|'[^']*')/i, "");
    const safe = String(words ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return words === null ? bare : `<img alt="${safe}"${bare.slice(4)}`;
  });
}

const step = (holder, key) => {
  if (typeof holder === "string" && key.startsWith("img:")) return imageWords(holder, key);
  if (holder === null || typeof holder !== "object") return undefined;
  if (key.startsWith("@")) return Array.isArray(holder) ? holder[Number(key.slice(1))] : undefined;
  return key.startsWith("#") ? (Array.isArray(holder) ? holder.find((item) => item?.id === key.slice(1)) : undefined) : holder[key];
};
const opened = (path, data = {}) => {
  const out = { ...data };
  for (const field of JSON_FIELDS[path] || []) if (typeof out[field] === "string") { try { out[field] = JSON.parse(out[field]); } catch { out[field] = null; } }
  return out;
};
const getAt = (data, at) => at.reduce(step, data) ?? null;

/** `data` with the value at `at` changed; the rest is shared, nothing is written over in place. */
function setAt(holder, [key, ...rest], value) {
  if (typeof holder === "string" && key.startsWith("img:")) return withImageWords(holder, key, value);
  if (key.startsWith("@")) {
    const index = Number(key.slice(1));
    return (Array.isArray(holder) ? holder : []).map((item, i) => (i !== index ? item : rest.length ? setAt(item, rest, value) : value));
  }
  if (key.startsWith("#")) {
    const list = Array.isArray(holder) ? holder : [];
    const index = list.findIndex((item) => item?.id === key.slice(1));
    const next = rest.length ? setAt(list[index] ?? { id: key.slice(1) }, rest, value) : value;
    if (next === null) return list.filter((_, i) => i !== index);
    return index < 0 ? [...list, next] : list.map((item, i) => (i === index ? next : item));
  }
  const base = holder && typeof holder === "object" && !Array.isArray(holder) ? holder : {};
  if (!rest.length) {
    if (value !== null) return { ...base, [key]: value };
    const { [key]: _gone, ...others } = base;
    return others;
  }
  return { ...base, [key]: setAt(base[key], rest, value) };
}

/** What to write to the document at `path` for these lines: only its own fields that the lines touch. */
function patchAt(path, data, lines, side, clear) {
  let next = opened(path, data);
  for (const line of lines) next = setAt(next, line.at, line[side]);
  const fields = [...new Set(lines.map((line) => line.at[0]))];
  return Object.fromEntries(fields.map((field) => {
    const value = next[field];
    if (value === undefined || value === null) return [field, clear()];
    return [field, (JSON_FIELDS[path] || []).includes(field) ? JSON.stringify(value) : value];
  }));
}

/** A line on a document that isn't a product. `data` is that document as ctx.read gives it. */
function lineAt(path, data, at, to, { on, label, show, ...extra }) {
  return { path, at, field: at.join("."), productId: "", variantId: "", from: getAt(data, at), to, product: on, label, ...(show ? { show } : {}), ...extra };
}

/** "3 pm", "3:00 PM" and "15:00 to 15:45" as the start on a 24-hour clock. Anything else is left for the plan to refuse. */
function clockTime(value) {
  const said = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?(?:m\b\.?)?/i.exec(String(value ?? ""));
  if (!said || (!said[2] && !said[3])) return value;
  const hour = Number(said[1]), half = said[3]?.toLowerCase();
  if (Number(said[2] || 0) > 59 || hour > 23 || (half && (hour < 1 || hour > 12))) return value;
  return `${String(half ? (hour % 12) + (half === "p" ? 12 : 0) : hour).padStart(2, "0")}:${said[2] || "00"}`;
}
const TIMES = ["time", "to_time", "end_time", "start", "end"];
/**
 * What the AI gave, the way the plans read it. "product" and "products" stand for each other: which of the two an action
 * takes is ours to know, not the AI's. Times are on the 24-hour clock, though it copies "3:00 pm" from the calendar.
 */
const bothNames = (request) => ({
  ...request, products: request.products ?? request.product, product: request.product ?? request.products,
  ...Object.fromEntries(TIMES.filter((name) => given(request[name])).map((name) => [name, clockTime(request[name])])),
});

/** What the plans read from. `assume`: the lines a job's earlier steps will have made by then. */
function reader({ db, get, assume = [] }) {
  async function read(path) {
    const [collection, ...rest] = path.split("/");
    const snap = await get(db.collection(collection).doc(rest.join("/")));
    let data = opened(path, snap.exists ? snap.data() : {});
    for (const line of assume) if (line.path === path) data = setAt(data, line.at, line.to);
    return { exists: snap.exists, data };
  }
  async function product(productId) {
    if (!isId(productId)) refuse("Give the product.");
    const snap = await get(db.collection("books").doc(productId));
    if (!snap.exists) refuse("There's no such product.");
    let book = snap.data();
    const own = assume.filter((line) => line.productId === productId);
    if (own.length) book = { ...book, ...patchFor(book, own, "to", () => null) };
    for (const line of assume) if (line.path === `books/${productId}`) book = setAt(book, line.at, line.to);
    return book;
  }
  /** Several products by id: [{ id, book }]. */
  async function products(value, { max = MAX_PRODUCTS, min = 1 } = {}) {
    const ids = several(value, 128);
    if (ids.length < min || ids.length > max) refuse(max === MAX_PRODUCTS ? `Choose between ${min} and ${max} products.` : `Choose ${min ? `between ${min} and` : "up to"} ${max} products.`);
    return Promise.all(ids.map(async (id) => ({ id, book: await product(id) })));
  }
  return { read, product, products };
}

module.exports = {
  Refused, refuse, MAX_PRODUCTS, text, isId, cents, steady, same, variantsOf, given, listed, plural, money, count, day, period, yes, several, idFrom, dayWords, whenAt, whenWords,
  valueAt, patchFor, lineFor, opened, getAt, setAt, patchAt, lineAt, bothNames, reader,
};
