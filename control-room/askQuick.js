// Zero-AI fast path for the Control Room Ask panel (control-room/ask.js): answers the most common fleet questions
// directly from the live facts already in memory, at $0 AI cost. Anything ambiguous, contextual, shop-specific, or
// asking to write/compare returns null so ask.js hands it to the AI.
import { salesOf } from "./sales.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const sum = (weeks, key) => weeks.reduce((total, week) => total + week[key], 0);
const money = (cents, currency = "CAD") => `${(cents / 100).toFixed(2)} ${currency}`;

function standing(row) {
  if (row.closure || row.billing?.access === "closed") return "closed";
  if (row.billing?.access === "paused") return "paused, plan not paid";
  return row.status === "live" ? "live" : "still being made";
}

function lastOrderDay(row, sales) {
  if (!sales) return null;
  return [row.sales?.days, row.sales?.fair]
    .flatMap((days) => Object.entries(days ?? {}))
    .filter(([, d]) => d.orders > 0)
    .map(([on]) => on)
    .sort()
    .at(-1) ?? null;
}

/** Lowercases, strips accents, unifies curly/straight apostrophes, and collapses punctuation/whitespace. */
export function normalizeQuestion(question) {
  return String(question ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const TODO_RE = /^(?:what should i do(?: first)?(?: today)?|what needs me(?: today| right now)?|what(?: is|'s) on my (?:to do|todo|to-do) list(?: today)?|what needs attention(?: first| today)?|anything urgent(?: today)?|what(?: is|'s) urgent(?: today)?)$/;
const NO_SALES_RE = /^(?:(?:which|what) shops (?:haven't|have not|havent|didn't|did not|didnt) (?:sold|made a sale|had any (?:sales|orders)|had orders)(?: anything)?(?: this month| lately| in the last (?:month|28 days|4 weeks|four weeks))?|(?:which|what) shops have (?:no|zero|0) (?:sales|orders)(?: this month| lately| in the last (?:month|28 days|4 weeks|four weeks))?|shops with no (?:sales|orders)(?: this month)?|no sales this month)$/;
const BEST_SHOPS_RE = /^(?:(?:which|what) shops are (?:doing best|selling(?: the)? most|top|leading|busiest|performing best)(?: this month| lately| right now)?|(?:top|best)(?: selling| performing)? shops(?: this month| right now)?|(?:who is|who's|whos) (?:selling(?: the)? most|doing best)(?: this month)?)$/;
const HELPER_HEALTH_RE = /^(?:how(?: is|'s) (?:the )?(?:shop )?helper doing(?: this month)?|(?:shop )?helper (?:health|status|stats|report)(?: this month)?|is (?:the )?(?:shop )?helper (?:working|ok|okay|healthy|on|off|resting))$/;
const HELPER_USAGE_RE = /^(?:(?:which|what) shops (?:use|used|are using) (?:the )?(?:shop )?helper(?: the)?(?: most)?(?: this month)?|(?:top|busiest) (?:shop )?helper (?:users|shops)(?: this month)?|(?:who uses|who is using|who's using) (?:the )?(?:shop )?helper(?: the)?(?: most)?(?: this month)?|(?:shop )?helper usage(?: by shop| this month)?)$/;
const PAYMENT_RE = /^(?:(?:which|what) shops (?:have failed payments|couldn't pay|could not pay|didnt pay|didn't pay|have unpaid bills|are paused|are past due)|failed payments(?: this month)?|paused shops)$/;
const INCOME_RE = /^(?:how much(?: monthly)? (?:income|revenue)(?: this month)?|what(?:'s| is)(?: our| this month's)?(?: monthly)? (?:income|revenue)|how many (?:paying shops|shops are paying|shops are on a free trial|shops are trialing|trials)(?: do we have)?(?: right now| this month)?)$/;

const EXCLUDE_ACTION_RE = /\b(write|email|draft|message|note|send|tell|remind|explain|why|compare|versus|vs)\b/;
const EXCLUDE_CONTEXT_RE = /\b(this shop|that shop|these shops|those shops|both)\b/;

/**
 * Pure deterministic fleet query answerer. Returns a raw `{ words, shops, after, buttons }` object for
 * `checkedAnswer()` when a top fleet query matches unambiguously, or `null` to fall through to the AI.
 */
export function quickRoomAnswer({
  question,
  before = [],
  rows = [],
  items = [],
  itemOf = null,
  today = null,
  nowMs = Date.now(),
  helperUse = null,
  helperHealth = null,
  helperOff = false,
  helperCents = null,
} = {}) {
  if (Array.isArray(before) && before.length > 0) return null;
  const norm = normalizeQuestion(question);
  if (!norm || norm.length > 140) return null;
  if (EXCLUDE_ACTION_RE.test(norm) || EXCLUDE_CONTEXT_RE.test(norm)) return null;

  // Any question naming a specific shop should go to the AI with that shop's full story.
  const padded = ` ${norm} `;
  if (rows.some((row) => {
    const name = normalizeQuestion(row.pressName);
    return name.length >= 3 && padded.includes(` ${name} `);
  })) return null;

  const byId = new Map(rows.map((row) => [row.shopId, row]));
  const itemsByShop = itemOf instanceof Map ? itemOf : new Map(items.filter((i) => i.shopId).map((i) => [i.shopId, i]));

  // 1. What should I do first today?
  if (TODO_RE.test(norm)) {
    if (!items.length) {
      return {
        words: rows.length ? "Nothing needs you right now. Every shop is running." : "Nothing needs you right now.",
        shops: [],
        after: "",
        buttons: [{ do: "go", place: "today" }],
      };
    }
    const shopItems = items.filter((i) => i.shopId && byId.has(i.shopId));
    const looseItems = items.filter((i) => !i.shopId);
    const shops = shopItems.slice(0, 8).map((i) => ({
      shopId: i.shopId,
      line: i.why ? `${i.title}. ${i.why}` : i.title,
    }));
    const firstItem = items[0];
    const looseNote = looseItems.length ? ` Also on your list: ${looseItems[0].title}.` : "";
    const words = `${plural(items.length, "thing needs", "things need")} your attention today.${looseNote}`;
    const after = firstItem.shopId && byId.has(firstItem.shopId)
      ? `Start with ${byId.get(firstItem.shopId).pressName ?? firstItem.shopId}: ${firstItem.title}.`
      : `Start with: ${firstItem.title}.`;
    const buttons = [
      ...shopItems.slice(0, 2).map((i) => ({ do: i.parts?.length ? "fix" : "open", shopIds: [i.shopId] })),
      { do: "go", place: "today" },
    ];
    return { words, shops, after, buttons };
  }

  // 2. Which shops haven't sold anything this month?
  if (NO_SALES_RE.test(norm)) {
    const live = rows.filter((row) => standing(row) === "live");
    const counted = [];
    let uncounted = 0;
    for (const row of live) {
      const sales = salesOf(row, nowMs);
      if (!sales) { uncounted += 1; continue; }
      const ordersLast28 = sum(sales.weeks.slice(-4), "orders");
      counted.push({ row, sales, ordersLast28, lastOrder: lastOrderDay(row, sales) });
    }
    if (!counted.length) {
      return {
        words: "Orders haven’t been counted for your live shops yet.",
        shops: [],
        after: "Check Every shop this morning once today’s order counts land.",
        buttons: [{ do: "go", place: "morning" }],
      };
    }
    const quiet = counted
      .filter((entry) => entry.ordersLast28 === 0)
      .sort((a, b) => {
        const aNeed = itemsByShop.has(a.row.shopId) ? 0 : 1;
        const bNeed = itemsByShop.has(b.row.shopId) ? 0 : 1;
        if (aNeed !== bNeed) return aNeed - bNeed;
        if (!a.lastOrder !== !b.lastOrder) return a.lastOrder ? 1 : -1;
        if (a.lastOrder && b.lastOrder && a.lastOrder !== b.lastOrder) return a.lastOrder.localeCompare(b.lastOrder);
        return String(a.row.pressName ?? a.row.shopId).localeCompare(String(b.row.pressName ?? b.row.shopId));
      });
    if (!quiet.length) {
      const extra = uncounted ? ` ${plural(uncounted, "live shop hasn’t", "live shops haven’t")} been counted yet.` : "";
      return {
        words: `Every counted live shop has made a sale in the last four weeks.${extra}`,
        shops: [],
        after: "",
        buttons: [{ do: "go", place: "shops" }],
      };
    }
    const shops = quiet.slice(0, 8).map(({ row, lastOrder }) => {
      const need = itemsByShop.get(row.shopId);
      const line = need ? `${need.title}.` : lastOrder ? `Last order on ${lastOrder}.` : "No orders in the last 12 weeks.";
      return { shopId: row.shopId, line };
    });
    const first = quiet[0];
    const firstNeed = itemsByShop.get(first.row.shopId);
    const extra = uncounted ? ` ${plural(uncounted, "other live shop hasn’t", "other live shops haven’t")} been counted yet.` : "";
    const words = `${plural(quiet.length, "live shop hasn’t", "live shops haven’t")} had an order in the last four weeks.${extra}`;
    const after = firstNeed
      ? `Check ${first.row.pressName ?? first.row.shopId} first: ${firstNeed.title}.`
      : `Send a quick check-in to ${first.row.pressName ?? first.row.shopId} to see how things are going.`;
    const buttons = [
      { do: firstNeed?.parts?.length ? "fix" : "open", shopIds: [first.row.shopId] },
      {
        do: "write",
        shopIds: quiet.slice(0, 10).map((q) => q.row.shopId),
        subject: "Checking in on your shop",
        body: "I noticed your shop has been quiet lately and wanted to check in. If anything is in your way or you want a hand setting up a sale or updating products, just reply here.",
      },
      { do: "go", place: "brands-leaving" },
    ];
    return { words, shops, after, buttons };
  }

  // 3. Which shops are doing best?
  if (BEST_SHOPS_RE.test(norm)) {
    let anyCounted = false;
    const ranked = [];
    for (const row of rows) {
      const sales = salesOf(row, nowMs);
      if (!sales) continue;
      anyCounted = true;
      const ordersLast28 = sum(sales.weeks.slice(-4), "orders");
      const centsLast28 = sum(sales.weeks.slice(-4), "cents");
      if (ordersLast28 > 0) {
        ranked.push({ row, sales, ordersLast28, centsLast28, ordersLast7: sales.thisWeek.orders, best: sales.best });
      }
    }
    if (!ranked.length) {
      return {
        words: anyCounted
          ? "None of your shops have recorded orders in the last four weeks yet."
          : "Orders haven’t been counted for your shops yet.",
        shops: [],
        after: "",
        buttons: [{ do: "go", place: "week" }, { do: "go", place: "shops" }],
      };
    }
    ranked.sort((a, b) => (
      b.ordersLast28 - a.ordersLast28
      || b.centsLast28 - a.centsLast28
      || b.ordersLast7 - a.ordersLast7
      || String(a.row.pressName ?? a.row.shopId).localeCompare(String(b.row.pressName ?? b.row.shopId))
    ));
    const [leader] = ranked;
    const shops = ranked.slice(0, 8).map((entry) => ({
      shopId: entry.row.shopId,
      line: `${plural(entry.ordersLast28, "order")} in the last 4 weeks (${money(entry.centsLast28, entry.sales.currency)}), ${entry.ordersLast7} this week.`,
    }));
    const leaderName = leader.row.pressName ?? leader.row.shopId;
    const words = `${leaderName} leads the last four weeks with ${plural(leader.ordersLast28, "order")}, out of ${plural(ranked.length, "active shop")}.`;
    const after = leader.best
      ? `${leaderName} is having its best week so far.`
      : `Open ${leaderName} to see what has been selling well.`;
    const buttons = [
      { do: "open", shopIds: [leader.row.shopId] },
      { do: "go", place: "week" },
      { do: "go", place: "money" },
    ];
    return { words, shops, after, buttons };
  }

  // 4. How is the shop helper doing?
  if (HELPER_HEALTH_RE.test(norm)) {
    const buttons = [{ do: "go", place: "jobs" }, { do: "go", place: "costs" }];
    if (!helperHealth) {
      return {
        words: helperOff
          ? "The shop helper is switched off for every shop right now."
          : "Shop helper health isn’t connected right now.",
        shops: [],
        after: "",
        buttons,
      };
    }
    const calls = helperHealth.calls ?? 0;
    const failed = helperHealth.failed ?? 0;
    const tried = calls + failed;
    const seconds = helperHealth.seconds ?? 0;
    const misses = helperHealth.misses ?? 0;
    const savedMicros = helperHealth.savedMicros ?? 0;
    const resting = Boolean(helperHealth.circuit?.resting);
    const parts = [];
    if (helperOff) parts.push("The shop helper is switched off for every shop right now.");
    if (resting) parts.push("The main helper is resting after repeated errors and using the backup.");
    if (!tried) {
      parts.push("The shop helper has answered no calls this month yet.");
    } else {
      const failPct = failed ? ` (${((failed / tried) * 100).toFixed(1)}% failed)` : " with no failures";
      parts.push(`The shop helper has answered ${plural(calls, "call")} this month${failPct}.`);
    }
    if (seconds > 0) parts.push(`${plural(seconds, "change")} checked with both AIs.`);
    if (savedMicros >= 10_000) parts.push(`Saved $${(savedMicros / 1_000_000).toFixed(2)} on repeated text.`);
    const after = misses > 0
      ? `${plural(misses, "wrong answer")} waiting to be reviewed under How it’s running.`
      : "";
    return { words: parts.join(" "), shops: [], after, buttons };
  }

  // 5. Which shops use the helper most?
  if (HELPER_USAGE_RE.test(norm)) {
    if (!helperUse) {
      return {
        words: "Shop helper usage isn’t connected right now.",
        shops: [],
        after: "",
        buttons: [{ do: "go", place: "costs" }, { do: "go", place: "jobs" }],
      };
    }
    const used = [];
    for (const row of rows) {
      const u = helperUse[row.shopId];
      if (!u || !(u.calls > 0)) continue;
      const cents = typeof helperCents === "function" ? helperCents("CAD", u.micros ?? 0) : Math.round((u.micros ?? 0) / 10_000);
      used.push({ row, calls: u.calls, micros: u.micros ?? 0, cents });
    }
    if (!used.length) {
      return {
        words: "No shop has used the shop helper this month yet.",
        shops: [],
        after: "",
        buttons: [{ do: "go", place: "costs" }, { do: "go", place: "jobs" }],
      };
    }
    used.sort((a, b) => b.calls - a.calls || b.micros - a.micros || String(a.row.pressName ?? a.row.shopId).localeCompare(String(b.row.pressName ?? b.row.shopId)));
    const totalCalls = used.reduce((acc, u) => acc + u.calls, 0);
    const totalCents = used.reduce((acc, u) => acc + u.cents, 0);
    const [top] = used;
    const shops = used.slice(0, 8).map((u) => ({
      shopId: u.row.shopId,
      line: `${plural(u.calls, "call")} this month (${money(u.cents, "CAD")}).`,
    }));
    const words = `${plural(used.length, "shop has", "shops have")} used the shop helper this month for ${plural(totalCalls, "call")} (${money(totalCents, "CAD")} total).`;
    const after = `${top.row.pressName ?? top.row.shopId} has used it most so far this month.`;
    const buttons = [
      { do: "open", shopIds: [top.row.shopId] },
      { do: "go", place: "costs" },
      { do: "go", place: "jobs" },
    ];
    return { words, shops, after, buttons };
  }

  // 6. Which shops have failed payments / are paused?
  if (PAYMENT_RE.test(norm)) {
    const troubled = rows
      .filter((row) => ["past_due", "unpaid", "incomplete"].includes(row.billing?.status) || row.billing?.access === "paused")
      .sort((a, b) => String(a.pressName ?? a.shopId).localeCompare(String(b.pressName ?? b.shopId)));
    if (!troubled.length) {
      return {
        words: "No shops have failed payments or paused plans right now.",
        shops: [],
        after: "",
        buttons: [{ do: "go", place: "bills" }, { do: "go", place: "money" }],
      };
    }
    const shops = troubled.slice(0, 8).map((row) => ({
      shopId: row.shopId,
      line: row.billing?.access === "paused" ? "Paused, plan not paid." : "Latest plan payment failed.",
    }));
    const [first] = troubled;
    const firstNeed = itemsByShop.get(first.shopId);
    return {
      words: `${plural(troubled.length, "shop has", "shops have")} a payment issue or paused plan right now.`,
      shops,
      after: `Look at ${first.pressName ?? first.shopId} first to follow up.`,
      buttons: [
        { do: firstNeed?.parts?.length ? "fix" : "open", shopIds: [first.shopId] },
        { do: "go", place: "brands-leaving" },
        { do: "go", place: "bills" },
      ],
    };
  }

  // 7. Monthly income / paying shops / free trials summary.
  if (INCOME_RE.test(norm)) {
    const currency = today?.currency ?? "CAD";
    const income = Number(today?.monthlyIncome ?? 0);
    const paying = Number(today?.counts?.paying ?? 0);
    const trial = Number(today?.counts?.trial ?? 0);
    return {
      words: `This month’s income is ${money(income, currency)} from ${plural(paying, "paying shop")}. ${plural(trial, "shop is", "shops are")} on a free trial across ${plural(rows.length, "shop")}.`,
      shops: [],
      after: "",
      buttons: [{ do: "go", place: "money" }, { do: "go", place: "shops" }],
    };
  }

  return null;
}
