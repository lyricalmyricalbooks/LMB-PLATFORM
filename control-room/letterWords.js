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
  { id: "newcomer", words: "New in the last 30 days" }, { id: "gonequiet", words: "No order in 30 days" }, { id: "asked", words: "Asked for news by email" },
  { id: "french", words: "Reads French" }, { id: "fresh", words: "Hasn’t tried this yet" }, { id: "waiting", words: "The waiting list" }, { id: "tests", words: "Your test shops" },
]);
/** Groups that stand alone: nobody is in one of these and in another one too. */
export const ALONE = Object.freeze(["every", "tests", "waiting"]);
export const toWaiting = (letter) => Boolean(letter?.who?.groups?.includes("waiting"));
/** About the shop itself, not news: it needs no yes to news, and has no stop link (terms/terms.js, "How we write to you"). */
export const isService = (letter) => ["must", "service"].includes(letter?.start) && !toWaiting(letter);

/** How long a tile or a bar stays in a shop's admin. */
export const HOME_DAYS = Object.freeze([1, 3, 7, 14, 30]);
/** Why the email doesn't go to this one, or null when it does. `shop` is a shop or someone waiting (letterPeople.js). */
export function leftOut(letter, shop) {
  if (letter.byEmail === false) return null;
  if (!shop.email) return "noemail";
  // A shop that closed hears what it must know, never news, unless you picked it by name.
  if (shop.ended && (letter.auto || !isService(letter)) && !letter.who?.shopIds?.includes(shop.shopId)) return "ended";
  if (isService(letter)) return null;
  return shop.stopped ? "stopped" : shop.asked ? null : "notasked";
}
/** [one, many], after a number: "3 haven’t asked for news by email". */
export const LEFT_OUT_WORDS = Object.freeze({ noemail: ["has no email address", "have no email address"], stopped: ["stopped the news", "stopped the news"], notasked: ["hasn’t asked for news by email", "haven’t asked for news by email"], gone: ["has left", "have left"], passed: ["no longer fits", "no longer fit"], ended: ["has closed", "have closed"] });

/**
 * When an email sends itself (letters.js autos): so many days after something in a shop. `most` is the furthest it can be,
 * `days` what it starts at.
 */
export const MOMENTS = Object.freeze([
  { id: "joined", words: "After a shop joins", after: "after they joined", days: 1, most: 730 },
  { id: "notopen", words: "Still not open", after: "after they joined, if the shop isn’t open", days: 10, most: 90 },
  { id: "opened", words: "After a shop opens", after: "after they opened", days: 14, most: 365 },
  { id: "nosale", words: "Open, but no sale yet", after: "after they opened, if nothing has sold", days: 30, most: 180 },
  { id: "sale", words: "After their first sale", after: "after their first sale", days: 1, most: 90 },
  { id: "quiet", words: "No order for a while", after: "without an order", days: 45, most: 180 },
  { id: "waiting", words: "After joining the waiting list", after: "after they joined the waiting list", days: 2, most: 180 },
]);
export const momentNamed = (id) => MOMENTS.find((m) => m.id === id) ?? null;
const DUE_FOR = 7 * DAY;
/** The time an email sends itself for this shop, or null when the moment hasn't come, has long gone, or doesn't fit. */
export function momentDue(when, days, shop, { since, now, opened = null, late = false }) {
  if (Boolean(shop.person) !== (when === "waiting")) return null;
  const from = { joined: shop.joinedAt, waiting: shop.joinedAt, notopen: shop.open === false ? shop.joinedAt : null, opened: shop.open ? opened : null, nosale: shop.open && shop.sold === false ? opened : null,
    sale: shop.firstOrderAt, quiet: shop.lastOrderOn && `${shop.lastOrderOn}T12:00:00Z` }[when];
  const due = Date.parse(from ?? "") + days * DAY;
  // Never for what happened before it was switched on: turning one on writes to nobody about the past. A shop that goes
  // quiet has nothing that happened, so there it is the day it has been quiet long enough that has to come after.
  if (when !== "quiet" && Date.parse(from ?? "") < Date.parse(since)) return null;
  return due >= Date.parse(since) && due <= now && (late || now - due < DUE_FOR) ? new Date(due).toISOString() : null;
}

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
  ask: (b) => ({ text: oneLine(b.text, 160), answers: (Array.isArray(b.answers) ? b.answers : []).slice(0, MOST_ANSWERS).map((a) => oneLine(a, 32)) }),
};
/** A question has two to four answers, each a button. */
export const MOST_ANSWERS = 4;
/** The words of a block a French version replaces. */
export const FRENCH_FIELDS = Object.freeze({ tile: ["title"], words: ["text"], button: ["words"], photo: ["alt"], website: ["text"], ask: ["text"] });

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
    if (b.kind === "ask") words[b.id] = { text: oneLine(mine.text, 200), answers: b.answers.map((_, i) => oneLine(mine.answers?.[i], 40)) };
    else if (b.kind === "two") words[b.id] = { items: [0, 1].map((i) => ({ title: oneLine(mine.items?.[i]?.title, 60), text: oneLine(mine.items?.[i]?.text, 140) })) };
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
    if (b.kind === "button" && toWaiting(letter) && !b.to.startsWith("https://")) return "People on the waiting list have no shop yet. Give the button a web address, or take it out.";
    if (b.kind === "ask" && !b.text) return "Write the question.";
    if (b.kind === "ask" && b.answers.filter(Boolean).length < 2) return "A question needs at least two answers to press.";
    if (b.kind === "two" && b.items.some((item) => !item.title)) return "Both small tiles need a few words.";
  }
  const gap = unfilled(letter);
  if (gap) return `Write your own words where it says ${gap}.`;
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
    } else if (b.kind === "ask") {
      // An answer keeps its number whatever language it is read in; an empty one isn't shown.
      const answers = b.answers.map((words, i) => ({ i, words: fr?.answers?.[i] || words })).filter((a) => a.words);
      out.push({ ...b, text: say(fr?.text || b.text), answers });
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
  const base = { start: kind, line: "", fr: null, who: { groups: ["every"], shopIds: [] }, when: { now: true }, byEmail: true, onHome: true, onBar: false, homeDays: 30, first: false, tries: null };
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
  if (kind === "service") return { ...base, subject: "", onHome: false, onBar: true, homeDays: 7, blocks: [{ id: "top", kind: "tile", title: "", art: "clock", tint: "apricot" }, { id: "words", kind: "words", text: `${hello}\n\n` }] };
  if (kind === "waiting") return { ...base, start: "new", subject: "", who: { groups: ["waiting"], shopIds: [] }, onHome: false, blocks: [{ id: "top", kind: "tile", title: "", art: "letter", tint: "mint" }, { id: "words", kind: "words", text: "Hello,\n\n" }] };
  return { ...base, start: "new", subject: "", blocks: [{ id: "top", kind: "tile", title: "", art: "gift", tint: "sky" }, { id: "words", kind: "words", text: `${hello}\n\n` }, { id: "go", kind: "button", words: "Try it in your shop", to: "catalog" }] };
}

/** The day and hour in a shop's own time zone: { day: "2027-01-05", time: "09:00" }. */
export function shopClock(ms, zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
export const isDue = (when, ms, zone) => { if (!when?.day) return true; const here = shopClock(ms, zone); return here.day > when.day || (here.day === when.day && here.time >= when.time); };
export const daysFrom = (ms, days) => new Date(ms + days * DAY).toISOString().slice(0, 10);

/** Written already: a start for the messages every platform sends now and then. The brackets are for Julian to fill in. */
export const READY = Object.freeze([
  { id: "slow", title: "Something was slow or closed", line: "What happened, and that it works again", start: "service", art: "clock", tint: "apricot", make: () => ({
    subject: "This morning’s trouble is fixed", line: "Everything works again.", onBar: false, blocks: [tile("It works again", "clock", "apricot"),
      words("Hello {name},\n\nBetween [time] and [time] today, some shops were slow to open. {shop} may have been one of them.\n\nIt is fixed, and nothing in your shop was lost. We are sorry for the trouble.")] }) },
  { id: "todo", title: "Something to do in their shop", line: "One thing, and a button to it", start: "service", art: "list", tint: "sky", make: () => ({
    subject: "One thing to check in {shop}", line: "It takes a minute.", onHome: true, onBar: false, blocks: [tile("One thing to check", "list", "sky"), words("Hello {name},\n\nPlease look at [what to check] in {shop}. [Why it matters.]"), button("Open it", "payments")] }) },
  { id: "question", title: "Ask them something", line: "One question, answered with a press", start: "new", art: "chat", tint: "lilac", make: () => ({
    subject: "One quick question", line: "One press answers it.", blocks: [tile("What should we build next?", "chat", "lilac"), words("Hello {name},\n\nWe are choosing what to work on next, and you know best what would help {shop}."),
      { id: "ask", kind: "ask", text: "What would help you most?", answers: ["Selling in person", "Better emails", "Quicker posting", "Something else"] }] }) },
  { id: "season", title: "A busy season is coming", line: "Three things to do before it starts", start: "tip", art: "calendar", tint: "lilac", make: () => ({
    subject: "Ready for a busy week?", line: "Three small things to do first.", blocks: [tile("Ready for a busy week?", "calendar", "lilac"), words("Hello {name},\n\nThree small things before it gets busy:\n\n1. Count what you have on the shelf.\n\n2. Say your last posting day on your website.\n\n3. Print a few labels ahead."), button("Check your stock", "catalog")] }) },
  { id: "asknews", title: "Ask who wants your news", line: "On their Home only. News by email goes to those who say yes", start: "new", art: "letter", tint: "mint", make: (site) => ({
    subject: "Our news by email", line: "", byEmail: false, onHome: true, blocks: [tile("Want our news by email?", "letter", "mint"), words("What’s new in your shop, once or twice a month. You can stop it whenever you like."), { ...button("Yes, send it to me", null), to: `${site}/accounts/#news` }] }) },
  { id: "place", title: "News for the waiting list", line: "Where things stand, and what comes next", start: "waiting", art: "letter", tint: "mint", make: () => ({
    subject: "Your place at Colophon", line: "Where things stand.", blocks: [tile("You’re still in line", "letter", "mint"), words("Hello,\n\nThank you for waiting. [How it is going, and when the next places open.]\n\nYou don’t need to do anything. We write to you the moment your place comes up.")] }) },
]);
function tile(title, art, tint) { return { id: "top", kind: "tile", title, art, tint }; }
function words(text) { return { id: "words", kind: "words", text }; }
function button(label, to) { return { id: "go", kind: "button", words: label, to }; }
/** The letter one of these starts, or null. */
export function readyLetter(id, { site = "" } = {}) {
  const ready = READY.find((one) => one.id === id);
  return ready ? { ...startingPoint(ready.start), ...ready.make(site) } : null;
}
/** Words still in square brackets: something of Julian's own that hasn't been written yet. */
export function unfilled(letter) {
  const all = [letter.subject, letter.line, ...letter.blocks.flatMap((b) => [b.title, b.text, ...(b.items ?? []).flatMap((i) => [i.title, i.text])])];
  return all.map((text) => /\[[^\]\n]{2,80}\]/.exec(text ?? "")?.[0]).find(Boolean) ?? null;
}
