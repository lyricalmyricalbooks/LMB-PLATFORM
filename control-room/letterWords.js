// What a letter to shops says (control-room/letters.js): the starting points, the checks on every block, and how one
// letter reads for one shop. Pure, and shared with the page (ui/letterWriter.js), so what the writer shows is what the
// owner gets.
import { hasArt, TINTS } from "./artwork.js";
import { SHOP_PLACES } from "./newsArt.js";

export const MAX_BLOCKS = 14;
export const MAX_SUBJECT = 90;
export const LETTER_COLOURS = Object.freeze(["sky", "mint", "apricot", "lilac"]);
const DAY = 86_400_000;

/** Who a letter can go to: join two or more and it goes to the shops in all of them. */
export const GROUPS = Object.freeze([
  { id: "every", words: "Every shop" }, { id: "products", words: "Sells products" }, { id: "bookings", words: "Takes bookings" },
  { id: "trial", words: "On trial" }, { id: "paying", words: "Paying" }, { id: "nosale", words: "Open, but no sale yet" },
  { id: "closed", words: "Not open yet" }, { id: "canada", words: "In Canada" }, { id: "us", words: "In the United States" },
  { id: "french", words: "Reads French" }, { id: "fresh", words: "Hasn’t tried this yet" }, { id: "tests", words: "Your test shops" },
]);

/** The shops a choice reaches, of `shops` (letters.js shopsNow). `users` are the shops that already use what it's about. */
export function reaches(who, shops, users = []) {
  if (who?.shopIds?.length) return shops.filter((shop) => who.shopIds.includes(shop.shopId));
  const groups = who?.groups ?? [];
  if (!groups.length) return [];
  return shops.filter((shop) => groups.every((id) => (id === "fresh" ? !shop.test && !users.includes(shop.shopId) : shop.groups.includes(id))));
}
export function whoWords(who, names = () => "") {
  if (who?.shopIds?.length) return who.shopIds.length > 2 ? `${who.shopIds.length} shops you ticked` : who.shopIds.map(names).filter(Boolean).join(" and ") || "Shops you ticked";
  const words = (who?.groups ?? []).map((id) => GROUPS.find((g) => g.id === id)?.words).filter(Boolean);
  return words.map((w, i) => (i ? w[0].toLowerCase() + w.slice(1) : w)).join(", and ");
}

const monthOf = (key, more = {}) => new Date(`${key}-15T12:00:00Z`).toLocaleDateString("en", { month: "long", timeZone: "UTC", ...more });
const monthFr = (key) => new Date(`${key}-15T12:00:00Z`).toLocaleDateString("fr-CA", { month: "long", timeZone: "UTC" });
export const monthBefore = (key, back = 1) => { const [y, m] = key.split("-").map(Number); return new Date(Date.UTC(y, m - 1 - back, 15)).toISOString().slice(0, 7); };
export const monthName = monthOf;

/** Orders in a month from a shop's daily count (sales.js), and whether that month is its best or its first. */
export function monthOrders(sales, key) {
  if (!sales?.at) return null;
  const months = {};
  for (const list of [sales.days, sales.fair]) for (const [day, { orders = 0 }] of Object.entries(list ?? {})) months[day.slice(0, 7)] = (months[day.slice(0, 7)] ?? 0) + orders;
  const orders = months[key] ?? 0;
  const others = Object.entries(months).filter(([month]) => month < key).map(([, n]) => n);
  return {
    orders, first: orders > 0 && String(sales.firstOrderOn ?? "").startsWith(key),
    // Only said when every order the shop ever had is inside the count.
    best: orders > 1 && sales.earlier === 0 && others.some(Boolean) && others.every((n) => n < orders),
  };
}
/** "orders at Northline in December, your best month yet." */
export function monthWords({ orders, first, best }, shop, key, french = false) {
  if (french) return `${orders === 1 ? "commande" : "commandes"} chez ${shop} en ${monthFr(key)}${first ? ", et les toutes premières." : best ? ", votre meilleur mois à ce jour." : "."}`;
  return `${orders === 1 ? "order" : "orders"} at ${shop} in ${monthOf(key)}${first ? (orders === 1 ? ", and the first one ever." : ", and the first ones ever.") : best ? ", your best month yet." : "."}`;
}

/** The writer's words with the shop's own in them. An owner whose name isn't known gets the sentence without it. */
export function personal(text, { name, shop }) {
  return String(text ?? "").replace(/([ \u00a0]*)\{name\}/g, (_, space) => (name ? `${space}${name}` : "")).replaceAll("{shop}", shop ?? "your shop");
}

const clean = (value, most) => String(value ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").slice(0, most);
const oneLine = (value, most) => clean(value, most * 2).replace(/\s+/g, " ").trim().slice(0, most);
const colour = (value) => (Object.hasOwn(TINTS, value ?? "") ? value : "sky");
const art = (value) => (hasArt(value) ? value : null);
/** Where a button goes: a page of the shop's admin, or a web address. Null for anything else. */
export function goesTo(value) {
  if (SHOP_PLACES.some((place) => place.id === value)) return value;
  try { const web = new URL(value); return web.protocol === "https:" ? web.href : null; } catch { return null; }
}
const PHOTO_ID = /^[0-9a-f]{24}$/;

const KEEP = {
  tile: (b) => ({ title: oneLine(b.title, 70), art: art(b.art), tint: colour(b.tint) }),
  words: (b) => ({ text: clean(b.text, 3000) }),
  photo: (b) => ({ photo: PHOTO_ID.test(b.photo ?? "") ? b.photo : null, alt: oneLine(b.alt, 160) }),
  button: (b) => ({ words: oneLine(b.words, 32), to: goesTo(b.to) }),
  two: (b) => ({ items: [0, 1].map((i) => ({ title: oneLine(b.items?.[i]?.title, 48), text: oneLine(b.items?.[i]?.text, 120), art: art(b.items?.[i]?.art), tint: colour(b.items?.[i]?.tint) })) }),
  website: (b) => ({ text: clean(b.text, 240) }),
  numbers: (b) => ({ month: b.month === "this" ? "this" : "last" }),
};
/** The words of a block a French version replaces. */
export const FRENCH_FIELDS = Object.freeze({ tile: ["title"], words: ["text"], button: ["words"], photo: ["alt"], website: ["text"] });

/** The blocks as kept, dropping anything that isn't one. */
export function keepBlocks(blocks) {
  if (!Array.isArray(blocks)) return [];
  return blocks.filter((b) => b && Object.hasOwn(KEEP, b.kind)).slice(0, MAX_BLOCKS).map((b, i) => ({ id: /^[a-z0-9]{1,12}$/.test(b.id ?? "") ? b.id : `b${i}`, kind: b.kind, ...KEEP[b.kind](b) }));
}
export function keepFrench(fr, blocks) {
  if (!fr || typeof fr !== "object") return null;
  const words = {};
  for (const b of blocks) {
    const mine = fr.blocks?.[b.id];
    if (!mine) continue;
    if (b.kind === "two") words[b.id] = { items: [0, 1].map((i) => ({ title: oneLine(mine.items?.[i]?.title, 60), text: oneLine(mine.items?.[i]?.text, 140) })) };
    else words[b.id] = Object.fromEntries((FRENCH_FIELDS[b.kind] ?? []).map((field) => [field, clean(mine[field], 3000)]));
  }
  return { subject: oneLine(fr.subject, MAX_SUBJECT), line: oneLine(fr.line, 160), blocks: words };
}
export const keepSubject = (value) => oneLine(value, MAX_SUBJECT);
export const keepLine = (value) => oneLine(value, 160);

/** What still has to be written before a letter can go, in plain words; null when it's ready. */
export function missing(letter) {
  if (!letter.subject) return "Write the subject, the first thing they see in their inbox.";
  if (!letter.blocks.length) return "Write something in it.";
  for (const b of letter.blocks) {
    if (b.kind === "tile" && !b.title) return "Write the headline on the coloured tile, or take the tile out.";
    if (b.kind === "words" && !b.text.trim()) return "One of the white tiles is empty. Write in it, or take it out.";
    if (b.kind === "photo" && !b.photo) return "Choose the photo, or take it out.";
    if (b.kind === "button" && (!b.words || !b.to)) return "Say what the button opens.";
    if (b.kind === "two" && b.items.some((item) => !item.title)) return "Both small tiles need a few words.";
  }
  return null;
}

/** The blocks one shop gets, words filled in. A block with nothing to show for that shop is left out. */
export function blocksFor(letter, shop, { french = false, now = new Date() } = {}) {
  const say = (text) => personal(text, { name: shop.owner, shop: shop.name });
  const out = [];
  for (const b of letter.blocks) {
    const fr = french ? letter.fr?.blocks?.[b.id] : null;
    if (b.kind === "numbers") {
      const key = b.month === "this" ? now.toISOString().slice(0, 7) : letter.month ?? monthBefore(now.toISOString().slice(0, 7));
      const month = shop.months?.[key];
      if (month?.orders) out.push({ ...b, figure: month.orders.toLocaleString(french ? "fr-CA" : "en"), text: monthWords(month, shop.name, key, french) });
    } else if (b.kind === "website") { if (shop.picture) out.push({ ...b, text: say(fr?.text || b.text) }); }
    else if (b.kind === "two") out.push({ ...b, items: b.items.map((item, i) => ({ ...item, title: say(fr?.items?.[i]?.title || item.title), text: say(fr?.items?.[i]?.text || item.text) })) });
    else out.push({ ...b, ...Object.fromEntries((FRENCH_FIELDS[b.kind] ?? []).map((field) => [field, say(fr?.[field] || b[field])])) });
  }
  return out;
}

/** The page of the admin an email is about: where its first button goes, of the pages that can be told (letters.js). */
export const aboutPlace = (blocks, canTell) => blocks?.find((b) => b.kind === "button" && canTell.includes(b.to))?.to ?? null;

/** The four ways to start. `news` are the newest things in shops ([{ title, text, art, tint, to }]), for the month. */
export function startingPoint(kind, { news = [], month = null, takesEffect = null } = {}) {
  const hello = "Hello {name},";
  const base = { start: kind, line: "", fr: null, who: { groups: ["every"], shopIds: [] }, when: { now: true }, byEmail: true, onHome: true, tries: null };
  if (kind === "month") {
    const shown = news.slice(0, 2);
    const count = ["No", "One", "Two", "Three", "Four", "Five", "Six"][news.length] ?? String(news.length);
    return { ...base, month, subject: `Your ${monthOf(month)}`, line: "Your month, and what’s new in your shop.", onHome: false, blocks: [
      { id: "numbers", kind: "numbers", month: "last" },
      { id: "words", kind: "words", text: `${hello}\n\n${news.length ? `${count} ${news.length === 1 ? "thing is" : "things are"} new in your shop this month.` : "Here is how your month went."}` },
      ...(shown.length === 2 ? [{ id: "two", kind: "two", items: shown.map(({ title, text, art: a, tint }, i) => ({ title, text: text ?? "", art: a ?? ["letter", "parcel"][i], tint: tint ?? ["lilac", "apricot"][i] })) }] : shown.map((one) => ({ id: "one", kind: "tile", title: one.title, art: one.art ?? "store", tint: one.tint ?? "lilac" }))),
      { id: "go", kind: "button", words: "See your month", to: "analytics" },
    ] };
  }
  if (kind === "tip") return { ...base, subject: "", blocks: [{ id: "top", kind: "tile", title: "", art: "calendar", tint: "lilac" }, { id: "words", kind: "words", text: `${hello}\n\n` }, { id: "website", kind: "website", text: "" }].slice(0, 2) };
  if (kind === "must") return { ...base, subject: "", takesEffect, notice: null, blocks: [{ id: "top", kind: "tile", title: "", art: "clock", tint: "apricot" }, { id: "words", kind: "words", text: `${hello}\n\n` }] };
  return { ...base, start: "new", subject: "", blocks: [{ id: "top", kind: "tile", title: "", art: "gift", tint: "sky" }, { id: "words", kind: "words", text: `${hello}\n\n` }, { id: "go", kind: "button", words: "Try it in your shop", to: "catalog" }] };
}

/** The day and hour in a shop's own time zone: { day: "2027-01-05", time: "09:00" }. */
export function shopClock(ms, zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
export const isDue = (when, ms, zone) => { if (!when?.day) return true; const here = shopClock(ms, zone); return here.day > when.day || (here.day === when.day && here.time >= when.time); };
export const daysFrom = (ms, days) => new Date(ms + days * DAY).toISOString().slice(0, 10);
