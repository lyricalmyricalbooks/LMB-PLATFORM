// Shops › Might leave (control-room/README.md "Redesign five"): every shop that has gone quiet, can't pay or has a plan
// about to end, once each, with what is known and what you can do. The four lists behind it (driftWatch.js at-risk,
// paymentTrouble.js, leaving.js, incomeHistory.js) used to be four blocks on two pages. Pure DOM through `el`.
import { barLines, bar, cardActions, cardHead, chips, chipOf, figureTile, noteTile } from "./tiles.js";
import { board, nothing, pair, rows } from "./rows.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const countWords = (n) => NUMBERS[n] ?? String(n);
const capital = (words) => words.replace(/^./, (c) => c.toUpperCase());

/** "no orders in the last 4 weeks (5 the 4 before)" as the two figures its bars draw, or null. */
export function orderDrop(reason) {
  const none = /^no orders in the last (\d+) weeks \((\d+) the \d+ before\)$/.exec(reason);
  if (none) return { weeks: Number(none[1]), before: Number(none[2]), recent: 0 };
  const down = /^orders down from (\d+) to (\d+) over (\d+) weeks$/.exec(reason);
  return down ? { weeks: Number(down[3]), before: Number(down[1]), recent: Number(down[2]) } : null;
}

const PAY_WORDS = { past_due: "Card declined", unpaid: "Plan not paid", incomplete: "Trial over, no card", paused: "Paused, no card" };

/** The lists put together, one entry a shop, the most urgent first: a closing date, then money at risk. */
export function mightLeave({ atRisk = [], trouble = [], saveList = [], shops = [] }) {
  const found = new Map();
  const entry = (row) => {
    if (!found.has(row.shopId)) {
      const shop = shops.find((s) => s.shopId === row.shopId);
      found.set(row.shopId, { shopId: row.shopId, name: row.pressName, email: row.ownerEmail ?? null, website: shop?.website ?? null, monthlyCents: 0, risk: null, pay: null, ending: null });
    }
    return found.get(row.shopId);
  };
  for (const row of atRisk) Object.assign(entry(row), { risk: row, monthlyCents: row.monthlyCents ?? 0, currency: row.currency ?? null });
  for (const row of trouble) entry(row).pay = row;
  for (const row of saveList) entry(row).ending = row;
  const closes = (s) => s.pay?.closesAt ?? s.ending?.endsAt ?? null;
  return [...found.values()].map((s) => ({ ...s, closesAt: closes(s), daysLeft: s.pay?.daysLeft ?? s.ending?.daysLeft ?? null }))
    .sort((a, b) => Number(b.closesAt !== null) - Number(a.closesAt !== null) || (a.daysLeft ?? 0) - (b.daysLeft ?? 0) || b.monthlyCents - a.monthlyCents || a.name.localeCompare(b.name))
    // A shop still paying is the one worth a call today: those with money at risk go before one that never paid.
    .sort((a, b) => Number(b.monthlyCents > 0) - Number(a.monthlyCents > 0));
}

/** The line under the apricot figure: why, in one breath. */
function whyLine(list) {
  const n = (test) => list.filter(test).length;
  const parts = [
    [n((s) => s.pay?.status === "past_due"), "card declined", "cards declined"], [n((s) => s.pay?.status === "incomplete"), "trial ended with no card", "trials ended with no card"],
    [n((s) => s.pay && !["past_due", "incomplete"].includes(s.pay.status)), "paused for a card", "paused for a card"], [n((s) => s.ending?.why === "cancelled"), "cancelled", "cancelled"],
    [n((s) => s.risk && !s.pay && !s.ending), "gone quiet", "gone quiet"],
  ].filter(([many]) => many).map(([many, one, more]) => `${countWords(many).toLowerCase()} ${many === 1 ? one : more}`);
  return parts.length ? `${capital(parts.join(", "))}.` : "";
}

/** The two tiles at the top. */
function top({ el, money, list, currency, past, day }) {
  // Each currency on its own, the platform's first: two currencies are never added together.
  const totals = { [currency]: 0 };
  for (const s of list) totals[s.currency ?? currency] = (totals[s.currency ?? currency] ?? 0) + s.monthlyCents;
  const known = Object.entries(totals).filter(([, n]) => n), cents = known.length;
  const title = `${countWords(list.length)} ${list.length === 1 ? "shop" : "shops"} might leave`;
  const hero = figureTile({ el }, { title: cents ? title : "Might leave", figure: cents ? known.map(([code, n]) => money(n, code)).join(" and ") : title, small: !cents, tint: "apricot", art: "leaving", lead: `${cents ? "a month goes with them. " : ""}${whyLine(list)}` });
  const first = list.filter((s) => s.closesAt).sort((a, b) => a.daysLeft - b.daysLeft)[0];
  const span = first ? Math.max(60, first.daysLeft) : 0;
  const side = first ? figureTile({ el }, { title: "First to close", figure: first.daysLeft === 0 ? "Today" : plural(first.daysLeft, "day"), small: true, lead: `${first.name}, ${day(first.closesAt)}` },
    bar({ el }, Math.max(3, ((span - first.daysLeft) / span) * 100), { tint: "apricot", label: `${plural(first.daysLeft, "day")} of ${span} left` }),
    el("p", { className: "cr-bar-ends" }, el("span", { textContent: first.ending?.why === "cancelled" ? "Cancelled" : "Paused" }), el("span", { textContent: "Closes" })))
    : past.length > 1 ? board({ el }, { title: "Money at risk", lead: "At the end of each month" }, barLines({ el }, past.slice(-4).map((m) => ({ words: monthOf(m.month), n: m.atRisk.cents, end: money(m.atRisk.cents, currency) })), { label: "Money at risk by month" }))
      : board({ el }, { title: "First to close" }, nothing({ el }, "No closing date yet", "A shop that can’t pay is paused first, then closes 60 days later."));
  return pair({ el }, "wide-first", hero, side);
}
const monthOf = (month) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en", { month: "long", timeZone: "UTC" });

function card({ el, money, currency, shop, day, actions, onOpen }) {
  const { risk, pay, ending } = shop;
  const drop = risk?.reasons.map(orderDrop).find(Boolean) ?? null;
  const quiet = (risk?.reasons ?? []).filter((reason) => !orderDrop(reason)).map(capital);
  const known = [
    ...quiet, risk?.checkedInAt ? `Check-in email ${day(risk.checkedInAt)}` : null, risk?.snoozedUntil ? { words: `Left alone until ${day(risk.snoozedUntil)}`, tint: "lilac" } : null,
    pay ? { words: PAY_WORDS[pay.status] ?? pay.state, tint: "apricot" } : null,
    pay?.daysSince ? `For ${plural(pay.daysSince, "day")}` : null, pay?.remindedAt ? `Reminded ${day(pay.remindedAt)}` : null,
    ending?.why === "cancelled" ? { words: "Cancelled its plan", tint: "apricot" } : null, ending?.label ? `Said: ${ending.label.toLowerCase()}` : null,
  ];
  const owner = shop.email ? shop.email : "No owner email";
  return board({ el }, {},
    cardHead({ el }, { name: shop.name, website: shop.website, open: () => onOpen(shop.shopId), sub: `${shop.monthlyCents ? `${money(shop.monthlyCents, shop.currency ?? currency)} a month` : "Not paying yet"}. ${owner}` }),
    chips({ el }, known),
    drop ? barLines({ el }, [{ words: `The ${drop.weeks} weeks before`, n: drop.before, end: plural(drop.before, "order") }, { words: `Last ${drop.weeks} weeks`, n: drop.recent, end: plural(drop.recent, "order") }], { label: "Orders before and now" }) : null,
    shop.closesAt ? el("div", {}, el("p", { className: "cr-todo-why", textContent: ending?.why === "cancelled" ? "Its plan is set to end. There is still time to talk." : "It can still come back: a card added any day before then opens it again." }),
      bar({ el }, Math.max(3, ((Math.max(60, shop.daysLeft) - shop.daysLeft) / Math.max(60, shop.daysLeft)) * 100), { tint: "apricot" }),
      el("p", { className: "cr-bar-ends" }, el("span", { textContent: `${plural(shop.daysLeft, "day")} left` }), el("span", { textContent: `${ending?.why === "cancelled" ? "Ends" : "Closes"} ${day(shop.closesAt)}` })))
      : pay ? el("p", { className: "cr-todo-why", textContent: "The shop stays open while its card is tried again." }) : null,
    ending?.words ? el("blockquote", { className: "cr-quote", textContent: ending.words }) : null,
    cardActions({ el }, ...actions));
}

/** The page. `actionsOf(shop)` are ready-made buttons, the main one first. */
export function renderLeaving({ el, money, list, currency, past = [], day, actionsOf, onOpen }) {
  if (!list.length) return [figureTile({ el }, { title: "Might leave", figure: "Nobody is leaving", small: true, tint: "mint", art: "street", lead: "Every paying shop is selling, signing in and paying as usual." })];
  return [top({ el, money, list, currency, past, day }),
    el("div", { className: "cr-cards", dataset: list.length === 1 ? { alone: "" } : {} }, ...list.map((shop) => card({ el, money, currency, shop, day, actions: actionsOf(shop), onOpen })))];
}

/** Why shops leave: one line while nobody has, else the reasons as bars and what they wrote. */
export function renderWhyTheyLeave({ el, answer, day }) {
  const total = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0);
  const all = total(answer.lastSixMonths);
  const stayed = answer.stayedLastSixMonths ? ` ${countWords(answer.stayedLastSixMonths)} answered, then kept their plan.` : "";
  if (!all && !answer.latest.length) return noteTile({ el }, { mark: "chat", tint: "lilac", title: "Why shops leave", words: `No shop has left in the last 6 months. When one does, its reason shows here.${stayed}` });
  const reasons = answer.reasons.map((r) => ({ words: r.label, n: answer.lastSixMonths[r.id] ?? 0, now: answer.thisMonth[r.id] ?? 0 })).sort((a, b) => b.n - a.n);
  return pair({ el }, "even",
    board({ el }, { title: "Why shops leave", aside: "Last 6 months", lead: `${plural(all, "answer")}, ${total(answer.thisMonth)} of them this month.${stayed}` },
      barLines({ el }, reasons.map((r) => ({ words: r.words, n: r.n })), { tint: "lilac", label: "Reasons shops gave" })),
    board({ el }, { title: "In their words" }, answer.latest.length
      ? rows({ el }, answer.latest.map((a) => ({ shop: { name: a.pressName }, title: a.words, sub: [a.pressName, a.label, day(a.at)].filter(Boolean).join(", "), tag: a.stayed ? chipOf({ el }, "Stayed", "mint") : null })), { label: "In their words", shown: 5 })
      : nothing({ el }, "Nobody has left a few words yet")));
}
