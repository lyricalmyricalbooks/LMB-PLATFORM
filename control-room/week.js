// The week (control room, 24 December 2026): what the shops did from Monday to Sunday, the shop of the week, and the
// moments worth a word: a first sale, a round number of orders, a best week, a year, an opening, an own web address. The
// owner can send a card for one; nothing goes out by itself. The Monday email (weeklySummary.js) says the same.
//
//   POST /api/control/week       { back? } (0 is last week, -1 the one we are in, which Today asks for) -> weekOf's answer, with `sentAt` on a moment that had a card
//   POST /api/control/week/card  { id, back?, line } -> { sentAt, emailed, onHome }
//
// Reads only the shops' rows: the daily count of orders (sales.js), their dates and their web addresses.
import { ControlError, adminOf } from "./controlRoom.js";
import { cardId } from "./messages.js";
import { SALES_WEEKS } from "./sales.js";

const DAY = 86_400_000;
const BARS = 9;
/** The current week isn't whole and the oldest one may not be either. */
const WHOLE_WEEKS = SALES_WEEKS - 1;
export const MOST_BACK = WHOLE_WEEKS - 3;
export const ROUND_NUMBERS = Object.freeze([10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]);

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const msOf = (day) => Date.parse(`${day}T00:00:00Z`);
const plural = (n, one) => `${n.toLocaleString("en")} ${n === 1 ? one : `${one}s`}`;
const dayWords = (day) => new Date(msOf(day)).toLocaleDateString("en", { weekday: "long", timeZone: "UTC" });
const money = (cents, currency) => `${currency === "USD" ? "US$" : currency === "CAD" ? "CA$" : `${currency} `}${Math.round(cents / 100).toLocaleString("en")}`;
export const ordinal = (n) => `${n.toLocaleString("en")}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** Orders and money for each day, the website's and the fair till's together. */
function daysOf(row) {
  const days = new Map();
  for (const list of [row.sales?.days, row.sales?.fair]) for (const [day, { orders = 0, cents = 0 }] of Object.entries(list ?? {})) {
    const was = days.get(day) ?? { orders: 0, cents: 0 };
    days.set(day, { orders: was.orders + orders, cents: was.cents + cents });
  }
  return days;
}
const between = (days, from, to) => [...days].reduce((sum, [day, d]) => (day >= from && day <= to ? { orders: sum.orders + d.orders, cents: sum.cents + d.cents } : sum), { orders: 0, cents: 0 });

/** The day a shop's nth order came, for every round number passed between two days. */
function roundNumbers(row, days, from, to) {
  if (!Number.isInteger(row.sales?.earlier)) return [];
  let total = row.sales.earlier;
  const found = [];
  for (const day of [...days.keys()].sort()) {
    const next = total + days.get(day).orders;
    if (day >= from && day <= to) for (const n of ROUND_NUMBERS) if (total < n && next >= n) found.push({ n, day });
    total = next;
  }
  return found.slice(-1); // two at once: only the larger is news
}

/** One shop's moments between two days, the one that matters most first. */
export function momentsOf(row, { from, to, weeks }) {
  const name = row.pressName ?? row.shopId;
  const days = daysOf(row);
  const inside = (at) => { const day = typeof at === "string" ? at.slice(0, 10) : ""; return day >= from && day <= to; };
  const out = [];
  const tell = (kind, key, at, title, story, tint, extra = {}) => out.push({ id: `${row.shopId}/${kind}/${key}`, kind, shopId: row.shopId, name, website: row.website ?? null, at, title, story, tint, ...extra });
  const first = row.sales?.firstOrderOn;
  if (inside(first)) {
    const after = Math.round((msOf(first) - msOf((row.liveAt ?? row.createdAt ?? `${first}`).slice(0, 10))) / DAY);
    tell("first", "1", first, "First sale", `${dayWords(first)} brought the first order${after > 0 ? `, ${plural(after, "day")} after opening` : ""}.`, "lilac");
  }
  for (const { n, day } of roundNumbers(row, days, from, to)) tell("orders", String(n), day, `${n.toLocaleString("en")} orders`, `The ${ordinal(n)} order came in on ${dayWords(day)}.`, "apricot", { n });
  const opened = row.liveAt ?? null;
  if (opened) {
    const anniversary = `${from.slice(0, 4) - 0}${opened.slice(4, 10)}`;
    for (const day of [anniversary, `${to.slice(0, 4)}${opened.slice(4, 10)}`]) {
      const years = Number(day.slice(0, 4)) - Number(opened.slice(0, 4));
      if (years > 0 && inside(day)) { tell("year", String(years), day, years === 1 ? "One year open" : `${years} years open`, `${name} opened ${years === 1 ? "a year" : `${years} years`} ago on ${dayWords(day)}.`, "mint", { n: years }); break; }
    }
  }
  const [now, ...before] = weeks.map((w) => between(days, w.from, w.to).orders);
  if (now >= 5 && before.filter(Boolean).length >= 2 && now > Math.max(...before)) tell("best", from, to, "Best week so far", `${plural(now, "order")}, more than any week before.`, "mint", { n: now });
  if (inside(opened)) tell("opened", "1", opened, "Open", `${name} opened on ${dayWords(opened.slice(0, 10))}.`, "sky");
  for (const d of row.domains ?? []) if (d?.name && !d.free && !d.former && !d.redirectTo && !d.brokeAt && d.state === "live" && inside(d.liveAt ?? d.addedAt)) tell("address", d.name, d.liveAt ?? d.addedAt, "Its own web address", `${d.name} is live.`, "sky", { domain: d.name });
  return out;
}

export function weekOf({ rows, nowMs, back = 0 }) {
  const today = msOf(dayOf(nowMs));
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
  const weekAt = (n) => ({ from: dayOf(monday - (n + 1) * 7 * DAY), to: dayOf(monday - n * 7 * DAY - DAY) });
  const shops = rows.filter((row) => row.testShop !== true && !row.closure && row.status === "live");
  const weeks = Array.from({ length: Math.min(BARS, WHOLE_WEEKS - back) }, (_, i) => weekAt(back + i));
  const { from, to } = weeks[0];
  const bars = weeks.map((week) => shops.reduce((sum, row) => sum + between(daysOf(row), week.from, week.to).orders, 0)).reverse();
  const totals = {};
  const sellers = [];
  for (const row of shops) {
    const week = between(daysOf(row), from, to);
    if (!week.orders) continue;
    totals[row.currency ?? "CAD"] = (totals[row.currency ?? "CAD"] ?? 0) + week.cents;
    sellers.push({ shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null, orders: week.orders });
  }
  sellers.sort((a, b) => b.orders - a.orders || a.name.localeCompare(b.name));
  const RANK = ["first", "orders", "year", "best", "opened", "address"];
  const moments = shops.filter((row) => row.billing?.access !== "closed").flatMap((row) => momentsOf(row, { from, to, weeks })).sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind) || (b.n ?? 0) - (a.n ?? 0) || a.name.localeCompare(b.name));
  // One moment a shop, the one that matters most: two cards in one week would be one too many.
  const each = moments.filter((m, i) => moments.findIndex((other) => other.shopId === m.shopId) === i);
  const orders = bars.at(-1) ?? 0;
  // "Ever" only when every shop is young enough for these weeks to be all there is.
  const whole = shops.every((row) => (row.createdAt ?? "") >= weeks.at(-1).from);
  return {
    from, to, back, canGoBack: back < MOST_BACK, orders, before: bars.at(-2) ?? null, totals, sold: sellers.length, bars, best: orders > 0 && bars.length > 2 && bars.slice(0, -1).some(Boolean) && orders > Math.max(...bars.slice(0, -1)), whole,
    top: sellers[0] && sellers.length > 1 ? sellers[0] : null, moments: each, shops: shops.length,
  };
}

/** The week in the Monday email: a line of figures, then a line for each moment. */
export function weekWords(week, settings = {}) {
  const sums = Object.entries(week.totals).sort(([a], [b]) => a.localeCompare(b)).map(([code, cents]) => money(cents, code)).join(" and ");
  const change = week.before === null ? "" : week.orders === week.before ? ", the same as the week before" : `, ${Math.abs(week.orders - week.before).toLocaleString("en")} ${week.orders > week.before ? "more" : "fewer"} than the week before`;
  const home = String(settings.platformUrl ?? "").replace(/\/+$/, "");
  return {
    orders: week.orders,
    words: week.orders ? `${plural(week.orders, "order")} across ${plural(week.sold, "shop")}${change}. ${sums} in all.${week.top ? ` Shop of the week: ${week.top.name}, with ${plural(week.top.orders, "order")}.` : ""}` : "No orders last week.",
    moments: week.moments.slice(0, 8).map((m) => `${m.name}: ${m.title === "Open" ? "opened" : m.title[0].toLowerCase() + m.title.slice(1)}. ${m.story}`),
    link: /^https:\/\//.test(home) ? `${home}/control/#week` : null,
  };
}

export function createWeek({ admins, registry, store, messages, platformUrl = "", now = () => new Date() }) {
  const read = async (back) => weekOf({ rows: await registry.listShops(), nowMs: now().getTime(), back });
  const backOf = (back) => { const n = Number(back ?? 0); return Number.isInteger(n) && n >= -1 && n <= MOST_BACK ? n : 0; };
  return {
    async read(claims, { back } = {}) {
      adminOf(claims, admins, now().getTime());
      const week = await read(backOf(back));
      const sent = await Promise.all(week.moments.map((m) => store.get(cardId(m.id))));
      return { ...week, moments: week.moments.map((m, i) => ({ ...m, sentAt: sent[i]?.createdAt ?? null })) };
    },
    async card(claims, { id, back, line } = {}) {
      adminOf(claims, admins, now().getTime());
      const moment = (await read(backOf(back))).moments.find((m) => m.id === id);
      if (!moment) throw new ControlError(404, "That moment isn't in this week any more.");
      const row = await registry.getShop(moment.shopId);
      // The large picture when it is light enough to travel in the card, or else the small one.
      const look = row?.sitePictures?.id;
      const large = look ? (await registry.readPicture(moment.shopId, look))?.home : null;
      const picture = !look ? null : large && large.length < 260_000 ? large : (await registry.readPicture(moment.shopId, `${look}-small`))?.src ?? null;
      return messages.congratulate(claims, { moment, line, picture, pictureUrl: (card) => (/^https:\/\//.test(platformUrl) ? `${platformUrl}/api/card-picture?id=${card}` : null) });
    },
  };
}

export function weekRoutes(week) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "POST /api/control/week": (claims, request) => week.read(claims, body(request)),
    "POST /api/control/week/card": (claims, request) => week.card(claims, body(request)),
  };
}
