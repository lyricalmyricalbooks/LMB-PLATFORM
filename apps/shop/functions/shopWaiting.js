// What is waiting on the owner right now (shop helper plan of 25 December 2026, part 2): a bank's question, a refused
// card, someone asking for something, a launch or a sale about to happen. Plain rules, no AI, and read by shopNotices.js.
// As there, only counts and product titles leave: no names, addresses or words anyone wrote. The one exception is what
// people searched for, which the owner's Analytics page already shows.
// An item's id carries its newest one, so "Not now" hides what was there and not the next one to come.
//
//   waitingReads(db, at) -> { repeats, trade, waiting, days }   waiting(read, at) -> items, most pressing
//   first (pure). `later: true` is worth knowing rather than urgent: it goes below late orders and unread messages.
"use strict";
const { shopDate } = require("./shared/preorder");
const { launchTimeOf, stillComingSoon } = require("./shared/launchDay");
const { saleEndDate } = require("./shared/promotions");
const { cleanLinkPage, cardDays } = require("./shared/linkPage");
const { featureOn } = require("./shared/featureSwitches");

const DAY = 86400000;
const LAUNCH_DAYS = 7;
const MOST_WAITING = 1000;
const FEWEST_WAITING = 2;
const FEWEST_SEARCHES = 3;

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const names = (list) => (list.length > 3 ? `${list.slice(0, 3).join(", ")} and ${list.length - 3} more` : list.join(", "));
const longDay = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });
const newest = (list, when) => String(list.map(when).filter(Boolean).sort().at(-1) || "").replace(/\D/g, "").slice(0, 14) || "0";
const inDays = (day, today) => { const n = Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / DAY); return n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`; };
/** Copies left to sell, or null when nobody counts them. */
function leftOf(b) {
  if (b.trackInventory !== true) return null;
  const list = Array.isArray(b.variants) && b.variants.length ? b.variants.filter((v) => v && v.notMade !== true) : [b];
  return list.reduce((n, v) => n + Math.max(0, Number(v.stockLevel ?? v.stock) || 0), 0);
}

function waiting({ books = [], orders = [], settings = {}, repeats = [], trade = [], waiting: alerts = [], days = [] }, at) {
  const found = [], today = shopDate(new Date(at)), tomorrow = shopDate(new Date(at + DAY));
  const real = orders.filter((o) => !o.isTest && !o.sandbox);

  // A bank's question: money is lost if nobody answers in time.
  for (const o of real.filter((x) => /needs_response$/.test(String(x.disputeStatus || ""))).sort((a, b) => String(a.disputeDueAt || "9").localeCompare(String(b.disputeDueAt || "9"))).slice(0, 3)) {
    const due = o.disputeDueAt ? shopDate(new Date(o.disputeDueAt)) : "";
    if (due && due < today) continue;
    found.push({ id: `bank-${o.id}`, title: due ? `Answer the bank ${inDays(due, today)}` : "A bank is waiting for your answer", why: `A payment on order ${o.orderId || o.id} is in question. ${due ? `The last day to answer is ${longDay(due)}.` : "If nobody answers, the money goes back."}`, tab: `orders/${o.id}` });
  }

  const cancels = real.filter((o) => o.customerRequest?.status === "open" && o.customerRequest.type === "cancel");
  if (cancels.length) found.push({ id: `cancels-${newest(cancels, (o) => o.customerRequest.createdAt)}`, title: `${many(cancels.length, "person asks", "people ask")} to cancel an order`, why: "Answer before it's packed.", tab: cancels.length === 1 ? `orders/${cancels[0].id}` : "orders" });

  const refused = repeats.filter((r) => r.state === "active" && !r.test && r.problem?.kind === "card");
  if (refused.length) found.push({ id: `repeat-card-${newest(refused, (r) => r.problem.at)}`, title: `${many(refused.length, "repeat delivery", "repeat deliveries")} stopped by a refused card`, why: "We've asked them for a new card. You can see who, and write to them yourself.", tab: "repeats" });

  const soon = books.filter((b) => b.status === "published" && stillComingSoon(b, at) && launchTimeOf(b) !== null && launchTimeOf(b) - at <= LAUNCH_DAYS * DAY && b.allowBackorder !== true && leftOf(b) === 0)
    .sort((a, b) => launchTimeOf(a) - launchTimeOf(b));
  if (soon.length) found.push({ id: `launch-stock-${soon[0].id}`, title: soon.length === 1 ? `${soon[0].title} goes on sale ${inDays(shopDate(new Date(launchTimeOf(soon[0]))), today)}, with none in stock` : `${soon.length} launches this week have none in stock`, why: soon.length === 1 ? "Count your copies in, or it opens sold out." : `${names(soon.map((b) => b.title))}.`, tab: soon.length === 1 ? `products/${soon[0].id}` : "catalog" });

  const returns = real.filter((o) => o.customerRequest?.status === "open" && o.customerRequest.type === "return" && (o.returnProgress?.state || "requested") === "requested");
  if (returns.length) found.push({ id: `returns-${newest(returns, (o) => o.customerRequest.createdAt)}`, title: `${many(returns.length, "return")} waiting for your answer`, why: "They can't send it back until you say yes.", tab: returns.length === 1 ? `orders/${returns[0].id}` : "orders" });

  const asked = trade.filter((s) => s.status === "asked");
  if (asked.length) found.push({ id: `trade-${newest(asked, (s) => s.createdAt)}`, title: `${many(asked.length, "shop asks", "shops ask")} for trade prices`, why: "They can't order until you say yes.", tab: "trade" });

  // One line per product people wait for, the longest line first.
  const byId = new Map(books.map((b) => [b.id, b])), line = new Map();
  for (const a of alerts) if (a.status === "waiting") line.set(a.bookId, (line.get(a.bookId) || 0) + 1);
  const wanted = [...line].map(([id, n]) => ({ b: byId.get(id), n })).filter(({ b, n }) => b && n >= FEWEST_WAITING && b.status === "published" && !stillComingSoon(b, at)).sort((a, b) => b.n - a.n);
  if (wanted.length) {
    const [{ b, n }] = wanted;
    found.push({ id: `wanted-${b.id}`, title: `${n} people are waiting for ${b.title}`, why: wanted.length === 1 ? "We email them the moment it's back." : `And for ${names(wanted.slice(1).map((w) => `${w.b.title} (${w.n})`))}. We email them the moment it's back.`, tab: "reorder", later: true });
  }

  const ending = books.filter((b) => b.status === "published" && saleEndDate(b, new Date(at)) === tomorrow);
  if (ending.length) found.push({ id: `sale-ends-${tomorrow}`, title: ending.length === 1 ? `The sale on ${ending[0].title} ends tomorrow` : `The sale on ${ending.length} products ends tomorrow`, why: ending.length === 1 ? "Give it a later last day if it's going well." : `${names(ending.map((b) => b.title))}. Give them a later last day if it's going well.`, tab: ending.length === 1 ? `products/${ending[0].id}` : "catalog", later: true });

  const missed = new Map();
  for (const d of days) for (const [word, n] of Object.entries(d.noResults || {})) missed.set(word, (missed.get(word) || 0) + (Number(n) || 0));
  const words = [...missed].filter(([, n]) => n >= FEWEST_SEARCHES).sort((a, b) => b[1] - a[1]).slice(0, 3);
  // The day the week began, so it comes back at most once a week.
  if (words.length) found.push({ id: `no-results-${days.map((d) => d.date).filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 1).at(-1) || today}`, title: "People searched your shop and found nothing", why: `${words.map(([word, n]) => `“${word.slice(0, 40)}” ${n} times`).join(", ")} this week.`, tab: "analytics", later: true });

  if (featureOn(settings, "linkpage") && settings?.linkPage && typeof settings.linkPage === "object") {
    const page = cleanLinkPage(settings.linkPage);
    if (page.on) {
      const bySlug = new Map(books.filter((b) => b.slug).map((b) => [String(b.slug).toLowerCase(), b]));
      const flagged = [], seenBook = new Set();
      const checkBook = (b) => {
        if (!b || seenBook.has(b.id)) return;
        const unavailable = b.status !== "published" || (!stillComingSoon(b, at) && b.allowBackorder !== true && leftOf(b) === 0);
        if (unavailable) { seenBook.add(b.id); flagged.push(b); }
      };
      for (const card of page.cards.filter((c) => !c.off && cardDays(c, today) === "now")) {
        if (card.kind === "top" || card.kind === "link") {
          const match = /^\/(?:products|books)\/([^/?#]+)/i.exec(card.to || "");
          if (match) checkBook(bySlug.get(match[1].toLowerCase()));
        } else if (card.kind === "products") {
          for (const id of card.items || []) checkBook(byId.get(id));
        }
      }
      if (flagged.length) {
        const safeIds = flagged.map((b) => String(b.id || "").replace(/[^A-Za-z0-9_-]/g, "")).filter(Boolean).sort().slice(0, 4).join("-") || "items";
        found.push({
          id: `link-sold-out-${safeIds}`.slice(0, 140),
          title: flagged.length === 1 ? `${flagged[0].title} is featured on your link page, but sold out` : `${flagged.length} products on your link page are sold out`,
          why: flagged.length === 1 ? "Swap it for another product or restock it so visitors from your bio don't hit a dead end." : `${names(flagged.map((b) => b.title))}. Swap them or restock them on your link page.`,
          tab: "linkPage",
          later: true,
        });
      }

      const soonLimit = shopDate(new Date(at + 3 * DAY));
      const endingCards = page.cards
        .filter((c) => !c.off && c.until && c.until >= today && c.until <= soonLimit)
        .sort((a, b) => a.until.localeCompare(b.until));
      if (endingCards.length) {
        const soonest = endingCards[0];
        const labelOf = (c) => c.title || c.to || c.kind;
        found.push({
          id: `link-card-ends-${soonest.until}`,
          title: endingCards.length === 1 ? `A card on your link page ends ${inDays(soonest.until, today)}` : `${endingCards.length} cards on your link page end soon`,
          why: endingCards.length === 1 ? `“${labelOf(soonest)}” comes off on ${longDay(soonest.until)}.` : `${names(endingCards.map(labelOf))}. The next comes off on ${longDay(soonest.until)}.`,
          tab: "linkPage",
          later: true,
        });
      }
    }
  }

  return found;
}

/** Small reads. Each fails alone: the rest of the list still stands. */
async function waitingReads(db, at) {
  const rows = (query) => query.get().then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }))).catch((error) => { console.error("shopWaiting: a list could not be read", error?.message || error); return []; });
  const website = db.collection("settings").doc("website").get().then((s) => (s.exists ? s.data() : {})).catch((error) => { console.error("shopWaiting: settings could not be read", error?.message || error); return {}; });
  const [repeats, trade, alerts, days, settings] = await Promise.all([
    rows(db.collection("repeats").where("state", "==", "active").limit(500)),
    rows(db.collection("stockists").where("status", "==", "asked").limit(50)),
    rows(db.collection("stockAlerts").where("status", "==", "waiting").limit(MOST_WAITING)),
    rows(db.collection("analytics").where("date", ">=", shopDate(new Date(at - 6 * DAY))).limit(8)),
    website,
  ]);
  return { repeats, trade, waiting: alerts, days: days.sort((a, b) => String(a.date).localeCompare(String(b.date))), settings };
}

module.exports = { waiting, waitingReads };
