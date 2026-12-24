// Money (control-room/README.md "Redesign four", step 3): what you keep this month, what came before, each shop's pays
// beside its costs, every bill, what shops used, the tax lines and the prices. Pure DOM through the `el` the page
// passes in; the figures come from moneyMonth.js and the desks named in app.js.
import { shopPicture } from "../shopPicture.js";
import { board, facts, nothing, pair, picks, rows } from "./rows.js";
import { bar, barLines, figureTile, mark, noteTile, split } from "./tiles.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "9.95": a figure whose currency is already said beside it. */
export const plain = (cents) => (Math.abs(cents) / 100).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monthName = (month, style = "long", year = false) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en", { month: style, ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });

/** The line under the page's title. */
export function keepLine(month, money) {
  if (!month.billed && !Object.keys(month.others).length) return month.trials ? `No shop pays yet. ${plural(month.trials, "shop is", "shops are")} on a free trial.` : "No shop pays yet.";
  return `You keep ${money(month.kept, month.currency)} this month, after running costs`;
}

/** The mint tile: what's left, and the bar that shows how the billed money splits. */
function keepTile({ el, money, month }) {
  const parts = month.billed ? [["You keep", month.kept, "keep"], ["Running", month.running, "run"]].filter(([, cents]) => cents > 0) : [];
  const others = Object.entries(month.others).map(([code, t]) => `And ${money(t.kept, code)} from ${plural(t.shops, `${code === "USD" ? "US " : ""}shop`)} billed in ${code === "USD" ? "US dollars" : code}, after ${money(t.running, code)} of running costs.`);
  return el("section", { className: "cr-tile cr-growth cr-keep" },
    el("h2", { textContent: "You keep" }),
    el("p", { className: "cr-figure", textContent: money(month.kept, month.currency) }),
    parts.length ? el("div", { className: "cr-keep-bar", ariaHidden: "true" }, ...parts.map(([words, cents, part]) => el("span", { dataset: { part }, style: `flex: ${cents} 1 0` }, el("span", { textContent: `${words} ${plain(cents)}` })))) : null,
    el("p", { className: "cr-growth-foot", textContent: month.billed
      ? `Billed ${money(month.billed, month.currency)}.${month.unpaid ? ` ${money(month.unpaid, month.currency)} of it isn’t paid yet.` : ""}`
      : "The first bill goes out when a free trial ends and the shop has added a card." }),
    ...others.map((words) => el("p", { className: "cr-growth-foot", textContent: words })),
    month.billed ? el("p", { className: "cr-keep-note", textContent: "Before Stripe’s card fees." }) : null);
}

/** Twelve months as bars, this one in ink; a month with nothing billed is a thin line. The table is for screen readers. */
function billedTile({ el, money, months, currency }) {
  const top = Math.max(1, ...months.map((m) => m.cents ?? 0));
  const last = months.length - 1;
  const say = (m) => `${monthName(m.month, "long", true)}: ${m.cents ? money(m.cents, currency) : "nothing billed"}`;
  return board({ el }, { title: "Billed each month", aside: "Last 12 months", className: "cr-billed" },
    el("div", { className: "cr-year", ariaHidden: "true" }, ...months.map((m, i) => el("div", { className: "cr-year-bar", title: say(m), dataset: { ...(m.cents ? {} : { empty: "" }), ...(i === last ? { now: "" } : {}) } },
      el("span", { className: "cr-year-space" }, i === last && m.cents ? el("b", { textContent: plain(m.cents) }) : null, el("i", { style: m.cents ? `height: ${Math.max(4, Math.round((m.cents / top) * 100))}%` : "" })),
      el("span", { textContent: monthName(m.month, "narrow") })))),
    el("table", { className: "rp-sr-only" }, el("caption", { textContent: "Billed each month" }), el("tbody", {}, ...months.map((m) => el("tr", {}, el("th", { scope: "row", textContent: monthName(m.month, "long", true) }), el("td", { textContent: m.cents ? money(m.cents, currency) : "Nothing billed" }))))));
}

/** One line per paying shop: what is kept in mint, what it cost in apricot, against the shop that pays the most. */
function eachShopTile({ el, money, month, onOpen }) {
  if (!month.shops.length) return board({ el }, { title: "Each shop this month" }, nothing({ el }, "No shop pays yet", month.trials ? `${plural(month.trials, "shop is", "shops are")} on a free trial. Each one shows here with its first bill.` : "Each shop shows here with its first bill."));
  const top = Math.max(1, ...month.shops.map((s) => s.pays));
  const mixed = Object.keys(month.others).length > 0;
  const list = month.shops.map((s) => {
    const amount = (cents) => (mixed ? money(cents, s.currency) : plain(cents));
    const open = el("button", { type: "button", className: "cr-row-open", textContent: s.name });
    open.addEventListener("click", () => onOpen(s.shopId));
    return el("li", { className: "cr-each" },
      shopPicture({ name: s.name, website: s.website }), el("h3", {}, open),
      el("span", { className: "cr-each-bar", ariaHidden: "true" }, el("i", { dataset: { part: "keep" }, style: `width: ${(s.keeps / top) * 100}%` }), el("i", { dataset: { part: "cost" }, style: `width: ${(s.costs / top) * 100}%` })),
      el("p", {}, s.unpaid ? el("b", { textContent: "Not paid yet" }) : `pays ${amount(s.pays)}, costs ${amount(s.costs)}`, s.unpaid ? el("span", { className: "rp-sr-only", textContent: `, pays ${amount(s.pays)}, costs ${amount(s.costs)}` }) : null));
  });
  return board({ el }, { title: "Each shop this month" }, el("ul", { className: "cr-each-list" }, ...list));
}

/** One square per founding place. */
export function foundingTile({ el, founding, extra = [] }) {
  const { active, percentOff, limit, taken } = founding;
  const lead = active ? `${taken} of ${limit} taken. ${percentOff}% off for as long as they stay.` : `The offer is off. ${plural(taken, "shop keeps its place", "shops keep their places")}.`;
  const drawn = Math.min(Math.max(limit, taken), 90);
  return board({ el }, { title: "Founding places", lead },
    el("div", { className: "cr-places", ariaHidden: "true" }, ...Array.from({ length: drawn }, (_, i) => el("i", { dataset: i < taken ? { taken: "" } : {} }))), ...extra);
}

/** Money, this month. `months` are the income record's twelve, the last one replaced by what is billed now. */
export function renderMonth({ el, money, month, months, onOpen }) {
  return [
    pair({ el }, "narrow-first", keepTile({ el, money, month }), billedTile({ el, money, months, currency: month.currency })),
    pair({ el }, "wide-first", eachShopTile({ el, money, month, onOpen }), foundingTile({ el, founding: month.founding })),
  ];
}

/** The months for the bars: the record's cents, with this month as it stands now. */
export function monthBars(income, month, now = new Date()) {
  const known = new Map((income?.months ?? []).map((m) => [m.month, m.incomeCents]));
  return Array.from({ length: 12 }, (_, i) => {
    const key = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1)).toISOString().slice(0, 7);
    return { month: key, cents: i === 11 ? month.billed : known.get(key) ?? 0 };
  });
}

// ── Bills ──
const BILL = { paid: ["good", "Paid"], unpaid: ["warn", "Not paid yet"], closed: ["none", "Closed, not paid"] };
/** Every shop's bills, a tile a month, newest first. */
export function renderBills({ el, money, data, day, onOpen }) {
  if (!data.bills.length) return [board({ el }, {}, nothing({ el }, "No bills yet", "A shop’s first bill goes out when its free trial ends. Every one shows here with its PDF."))];
  const host = el("div", { className: "cr-boards-stack" });
  const draw = (picked) => {
    const list = data.bills.filter((b) => picked === "all" || b.state === picked);
    const months = new Map();
    for (const bill of list) months.set(bill.date.slice(0, 7), [...(months.get(bill.date.slice(0, 7)) ?? []), bill]);
    host.replaceChildren(...[...months].map(([month, bills]) => {
      const totals = {};
      for (const b of bills) if (b.state !== "closed") totals[b.currency] = (totals[b.currency] ?? 0) + b.totalCents;
      return board({ el }, { title: monthName(month, "long", true), aside: Object.entries(totals).map(([code, cents]) => money(cents, code)).join(" and ") },
        rows({ el }, bills.map((b) => {
          const link = b.pdfUrl || b.pageUrl;
          return {
            shop: { name: b.name, website: b.website }, title: b.name, open: b.shopId ? () => onOpen(b.shopId) : null,
            sub: [day(b.date), b.covers ? `for ${b.covers}` : ""].filter(Boolean).join(", "), level: BILL[b.state][0], words: BILL[b.state][1], end: money(b.totalCents, b.currency),
            action: link ? el("a", { className: "rp-btn cr-outline cr-row-btn", href: link, target: "_blank", rel: "noopener", textContent: b.pdfUrl ? "PDF" : "Open", ariaLabel: `The bill for ${b.name}, ${day(b.date)}` }) : null,
          };
        }), { label: `Bills in ${monthName(month, "long", true)}` }));
    }));
    if (!list.length) host.append(board({ el }, {}, nothing({ el }, "Every bill is paid")));
  };
  const count = (state) => data.bills.filter((b) => b.state === state).length;
  const choices = [{ id: "all", words: "All", n: data.bills.length }, { id: "unpaid", words: "Not paid yet", n: count("unpaid") }, { id: "paid", words: "Paid", n: count("paid") }];
  if (count("closed")) choices.push({ id: "closed", words: "Closed", n: count("closed") });
  draw("all");
  return [billTotals({ el, money, bills: data.bills }), picks({ el }, choices, "all", draw, "Which bills"), host, data.more ? el("p", { className: "cr-foot-note", textContent: "Only the newest 500 bills show here. Older ones are on each shop’s own page." }) : null].filter(Boolean);
}

/** Two figures over the bills: what is still to come in, and what has, month by month. */
function billTotals({ el, money, bills }) {
  const sum = (list) => { const totals = {}; for (const b of list) totals[b.currency] = (totals[b.currency] ?? 0) + b.totalCents; return totals; };
  const say = (totals) => Object.entries(totals).map(([code, cents]) => money(cents, code)).join(" and ") || money(0, "CAD");
  const unpaid = bills.filter((b) => b.state === "unpaid"), paid = bills.filter((b) => b.state === "paid");
  const names = [...new Set(unpaid.map((b) => b.name))];
  const months = new Map();
  for (const b of paid) months.set(b.date.slice(0, 7), [...(months.get(b.date.slice(0, 7)) ?? []), b]);
  const newest = [...months].slice(0, 4);
  // Bars only when every bill is in one currency: two currencies can't share a scale.
  const one = Object.keys(sum(paid)).length === 1;
  return el("div", { className: "cr-cards" },
    figureTile({ el }, { title: "Not paid yet", figure: say(sum(unpaid)), lead: unpaid.length ? `${plural(unpaid.length, "bill")}, for ${names.length > 3 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.join(names.length > 2 ? ", " : " and ")}.` : "Every bill is paid.", tint: unpaid.length ? "apricot" : "sky", art: "card" }),
    figureTile({ el }, { title: "Paid so far", figure: say(sum(paid)), lead: paid.length ? null : "The first one shows here.", tint: "mint" },
      one ? barLines({ el }, newest.map(([month, list]) => { const cents = list.reduce((n, b) => n + b.totalCents, 0); return { words: monthName(month), n: cents, end: money(cents, list[0].currency) }; }), { tint: "ink", label: "Paid, month by month" }) : null));
}

// ── Costs ──
const gb = (n) => (n === null || n === undefined ? "Not measured yet" : n > 0 && n < 0.01 ? "under 0.01 GB" : `${Number(n.toFixed(2)).toLocaleString("en")} GB`);
const count = (n) => (n === null || n === undefined ? "Not measured yet" : Number(n).toLocaleString("en"));
const USE_TINTS = ["sky", "apricot", "lilac", "ink"];
const usedCents = (r) => r.costCents ?? r.soFarCents ?? 0;
const byUse = (shops) => [...shops].sort((a, b) => (b.costCents ?? b.soFarCents ?? -1) - (a.costCents ?? a.soFarCents ?? -1));
/** The month in one figure, split between the shops: the four dearest by name, the rest together. */
export function renderUseTotal({ el, money, report, picker }) {
  const name = monthName(report.month);
  const list = byUse(report.shops).filter((r) => usedCents(r) > 0);
  const five = list.length <= 5 ? list : list.slice(0, 4);
  const parts = five.map((r, i) => ({ words: r.pressName, n: usedCents(r), tint: USE_TINTS[i] ?? "paper" }));
  if (list.length > five.length) parts.push({ words: `${list.length - five.length} more`, n: list.slice(five.length).reduce((sum, r) => sum + usedCents(r), 0), tint: "paper" });
  const total = report.reconciled ? report.totals.costCents : report.totals.soFarCents;
  const lead = report.reconciled ? "Shared out by what each shop used, and back on their next bills." : !total ? `Nothing measured in ${name} yet.` : report.totals.monthEndCents ? `About ${money(report.totals.monthEndCents, "CAD")} by the end of the month, all of it back on their next bills.` : "All of it goes back on their next bills.";
  return figureTile({ el }, { title: report.reconciled ? name : `${name} so far`, aside: picker, figure: money(total ?? 0, "CAD"), lead, tint: "mint" }, parts.length ? split({ el }, parts, `${name}, split between ${list.length} shops`) : null);
}
/** What each shop used in one month, the dearest first; each row folds out to what it is made of. */
export function renderUse({ el, money, report, siteOf, onOpen }) {
  const home = "CAD";
  const list = byUse(report.shops);
  const top = Math.max(1, ...list.map((r) => Math.max(usedCents(r), r.costCents === null ? r.monthEndCents ?? 0 : 0)));
  return board({ el }, { title: "What each shop used", aside: report.reconciled ? "At cost" : "So far, then by the end of the month" },
    list.length ? rows({ el }, list.map((r) => ({
      shop: { name: r.pressName, website: siteOf(r.shopId) }, title: r.pressName,
      sub: !r.measured ? "Nothing measured yet" : r.costCents === null && r.monthEndCents !== null ? `About ${money(r.monthEndCents, home)} by the end of the month` : null,
      tag: r.measured ? el("div", { className: "cr-row-bar" }, bar({ el }, (usedCents(r) / top) * 100, { ghost: r.costCents === null && r.monthEndCents ? (r.monthEndCents / top) * 100 : null })) : null,
      end: r.costCents !== null ? money(r.costCents, home) : r.soFarCents !== null ? money(r.soFarCents, home) : "",
      more: r.measured ? [facts({ el }, [
        ["Visits and saves handled", count(r.invocations)], ["Pages and pictures sent", gb(r.egressGb)], r.fileGb ? ["Of that, files shoppers bought", gb(r.fileGb)] : null, ["Files kept", gb(r.storageGb)], ["Emails sent", count(r.emails)],
        r.texts ? ["Text reminders", `${count(r.texts)}, ${money(r.textCents, home)} on its bill`] : null, r.helperCalls ? ["Helper answers", `${count(r.helperCalls)}, ${money(r.helperCents, home)} on its bill`] : null,
      ]), openShop({ el }, r.shopId, onOpen)] : [],
    })), { label: "What each shop used", shown: 12 }) : nothing({ el }, "No shops yet", "Each shop’s use shows here from its first day."));
}
function openShop({ el }, shopId, onOpen) {
  const b = el("button", { type: "button", className: "cr-link-btn", textContent: "Open this shop" });
  b.addEventListener("click", () => onOpen(shopId));
  return b;
}

/** Google's bill for the month: the total, any shop costing more than it pays, and what the rest is. */
export function renderGoogle({ el, money, report, onOpen }) {
  if (report.empty) return noteTile({ el }, { mark: "clock", tint: "sky", title: "Google’s bill", words: "Shows here once Google has sent its first day of costs." });
  const losing = report.shops.filter((s) => s.losing);
  const own = report.shops.filter((s) => s.googleCents > 0);
  return board({ el }, { title: "Google’s bill", lead: "Everything the shops and Colophon run on, this month so far." },
    el("p", { className: "cr-figure", textContent: Object.entries(report.totals).map(([code, cents]) => money(cents, code)).join(" and ") || money(0, report.currency) }),
    losing.length ? rows({ el }, losing.map((s) => ({ title: s.pressName, open: () => onOpen(s.shopId), sub: `Costs ${money(s.googleCents, report.currency)}, pays ${money(s.paidCents, report.currency)}`, level: "bad", words: "Costs more than it pays" })), { label: "Shops costing more than they pay" }) : null,
    own.length + report.notShops.length ? el("details", { className: "cr-row-fold cr-fold-plain" }, el("summary", { textContent: "What it’s made of" }), facts({ el }, [
      ...own.map((s) => [s.pressName, money(s.googleCents, report.currency)]), ...report.notShops.map((p) => [p.projectId ?? "Charges on the account itself", money(p.googleCents, p.currency)]),
    ])) : null);
}

/** The helper's ceiling for all shops together. `onSave(cents)` keeps it. */
/** Everyone's AI this month: what it cost, the most it may cost, and the one switch that stops it all. */
export function renderCeiling({ el, money, report, onSave, onSwitch }) {
  const used = report.totals.helperCents ?? 0;
  const limit = report.helperCeilingCents;
  const input = el("input", { id: "helper-ceiling", className: "rp-input", type: "number", min: "0", step: "1", inputMode: "numeric", value: String(limit / 100) });
  const save = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Save" });
  const form = el("form", { className: "cr-ceiling", hidden: true }, el("label", { className: "rp-field", htmlFor: "helper-ceiling" }, el("span", { className: "rp-label", textContent: "The most it may cost a month, CA$" }), input), save);
  form.addEventListener("submit", async (event) => { event.preventDefault(); save.disabled = true; try { await onSave(Math.round(Number(input.value) * 100)); } finally { save.disabled = false; } });
  const change = el("button", { type: "button", className: "rp-btn rp-btn-secondary", textContent: "Change the limit" });
  change.addEventListener("click", () => { form.hidden = false; change.hidden = true; input.focus(); input.select(); });
  const off = report.aiOff === true;
  const flip = el("button", { type: "button", className: `rp-btn ${off ? "rp-btn-primary" : "rp-btn-secondary"}`, textContent: off ? "Turn AI on" : "Turn AI off", ariaLabel: off ? "Turn AI on for every shop" : "Turn AI off for every shop" });
  flip.addEventListener("click", () => onSwitch(off));
  return figureTile({ el }, { title: off ? "AI is off for every shop" : "AI in every shop", figure: money(used, "CAD"), small: true, lead: `of ${money(limit, "CAD").replace(/\.00$/, "")} this month, all shops together`, aside: mark({ el }, "spark", "lilac") },
    bar({ el }, limit ? Math.max(1.5, (used / limit) * 100) : 100, { tint: "lilac", label: `${money(used, "CAD")} of ${money(limit, "CAD")} used` }),
    el("p", { className: "cr-foot-note", textContent: off ? "Nothing is asked and nothing is spent until you turn it on." : "At the limit it waits until next month." }), el("div", { className: "cr-run-actions" }, flip, change), form);
}

// ── Tax ──
const TAX = { ok: ["good", "Nothing to do"], amber: ["warn", "Getting close"], over: ["bad", "Time to register"] };
const TAX_NAMES = { gst: ["GST and HST", "Sales to every shop in Canada"], qc: ["Quebec sales tax", "Sales to shops in Quebec"], bc: ["British Columbia sales tax", "Sales to shops in British Columbia"] };
const TAX_NEXT = { amber: "Get ready to register.", over: "Register now, then add the registration in Stripe." };
const STATES = "Alabama AL,Alaska AK,Arizona AZ,Arkansas AR,California CA,Colorado CO,Connecticut CT,Delaware DE,Florida FL,Georgia GA,Hawaii HI,Idaho ID,Illinois IL,Indiana IN,Iowa IA,Kansas KS,Kentucky KY,Louisiana LA,Maine ME,Maryland MD,Massachusetts MA,Michigan MI,Minnesota MN,Mississippi MS,Missouri MO,Montana MT,Nebraska NE,Nevada NV,New Hampshire NH,New Jersey NJ,New Mexico NM,New York NY,North Carolina NC,North Dakota ND,Ohio OH,Oklahoma OK,Oregon OR,Pennsylvania PA,Rhode Island RI,South Carolina SC,South Dakota SD,Tennessee TN,Texas TX,Utah UT,Vermont VT,Virginia VA,Washington WA,West Virginia WV,Wisconsin WI,Wyoming WY,Washington DC DC,Puerto Rico PR";
/** "NY" to "New York". A code not listed shows as it is. */
export const stateName = (code) => STATES.split(",").find((line) => line.endsWith(` ${code}`))?.slice(0, -3) ?? code;
/** One line per place that taxes you: how far along its line the last 12 months of sales are. */
export function renderTax({ el, money, data }) {
  const line = ({ title, sub, total, limit, level, currency, next, tint = "sky" }) => el("li", { className: "cr-tax" }, mark({ el }, "pin", level === "over" ? "alert" : level === "amber" ? "apricot" : tint),
    el("div", { className: "cr-row-words" }, el("h3", { textContent: title }), el("p", { textContent: next ? `${sub}. ${next}` : sub })),
    el("div", { className: "cr-tax-meter" }, el("div", { className: "cr-meter", ariaHidden: "true", dataset: { level: TAX[level][0] } }, el("i", { style: `width: ${total ? Math.min(100, Math.max(1.5, (total / limit) * 100)) : 0}%` })),
      el("p", { textContent: `${money(total, currency).replace(/\.\d\d$/, "")} of ${money(limit, currency).replace(/\.\d\d$/, "")}` })),
    el("span", { className: "cr-state" }, el("span", { className: "cr-dot", dataset: { tone: TAX[level][0] }, ariaHidden: "true" }), TAX[level][1]));
  const unknown = data.states.find((s) => s.state === "unknown");
  const states = data.states.filter((s) => s.state !== "unknown");
  const places = [...data.lines.map((l) => ({ name: (TAX_NAMES[l.id] ?? [l.label])[0], part: l.limit ? l.total / l.limit : 0, level: l.state })), ...states.map((s) => ({ name: stateName(s.state), part: s.limit ? s.total / s.limit : 0, level: s.level }))].sort((a, b) => b.part - a.part);
  const over = places.filter((p) => p.level === "over"), near = places.filter((p) => p.level === "amber");
  const top = places[0];
  return [
    top ? el("div", { className: "cr-tax-top" }, figureTile({ el }, {
      title: over.length ? "Time to register" : near.length ? "Getting close" : "Nowhere to register yet", figure: `${top.part > 0 && top.part < 0.01 ? "Under 1" : Math.round(top.part * 100)}%`,
      lead: over.length ? `${over.map((p) => p.name).join(", ")}: past the line.` : top.part ? `of the way there in the closest place, ${top.name}.` : "of the way there. Nothing sold yet that counts.",
      tint: over.length ? "alert" : near.length ? "apricot" : "mint", art: "safe" })) : null,
    board({ el }, { title: "Canada", aside: "Last 12 months" }, el("ul", { className: "cr-tax-list" }, ...data.lines.map((l) => {
      const [title, sub] = TAX_NAMES[l.id] ?? [l.label, ""];
      return line({ title, sub, tint: { qc: "lilac", bc: "mint" }[l.id], total: l.total, limit: l.limit, level: l.state, currency: "CAD", next: TAX_NEXT[l.state] });
    }))),
    board({ el }, { title: "United States", aside: "Last 12 months" },
      states.length ? el("ul", { className: "cr-tax-list" }, ...states.map((s) => line({ title: stateName(s.state), sub: "Sales to shops there", total: s.total, limit: s.limit, level: s.level, currency: "USD", next: s.level === "ok" ? null : "Check the state’s exact line in Stripe." })))
        : nothing({ el }, "No sales to US shops yet", "Each state shows here with its first sale."),
      unknown ? el("p", { className: "cr-foot-note", textContent: `${money(unknown.total, "USD")} more came from US shops whose state isn’t known yet.` }) : null),
    el("p", { className: "cr-foot-note", textContent: "Counts what shops paid Colophon, before tax. A guide to when to look, not tax advice." }),
  ].filter(Boolean);
}

// ── Prices and offers ──
/** The settings in plain words, by tile. A setting with no words here still shows, with the server's own. */
export const PRICE_TILES = Object.freeze([
  { title: "What a shop pays", lead: "Each shop also pays what it cost to run last month, at cost.", fields: {
    "prices.both": ["Monthly fee in Canada, CA$", "For plans that start from now on. A shop that already pays keeps its fee."],
    "usdPrices.both": ["Monthly fee in the US, US$", "For plans that start from now on. A shop that already pays keeps its fee."],
    trialDays: ["Free trial, days", "For shops that sign up from now on."],
    "payAsYouSell.basisPoints": ["Share of each website sale, %", "0 means no share."],
  } },
  { title: "Founding offer", lead: "Money off for the first shops, for as long as they stay.", founding: true, fields: {
    "foundingOffer.percentOff": ["Percent off", "For places given from now on."],
    "foundingOffer.presses": ["Places", ""],
    "foundingOffer.giveBackUnpaid": ["Give a place back", "When a shop leaves before paying anything."],
  } },
  { title: "Who can join", lead: null, fields: {
    signupOpen: ["Anyone can sign up", "Off: only people you invite from the waitlist."],
    servicesShops: ["Services shops can sign up", "Salons, studios, lessons. Shops already made stay as they are."],
    signupDailyCap: ["New shops a day, at most", "An invite skips the line."],
  } },
]);

/** The shops whose fee on each sale isn't the usual one. */
export function renderOwnFees({ el, data, siteOf, day, onOpen }) {
  if (!data.customFees.length) return null;
  const pct = (points) => `${points / 100}%`;
  return board({ el }, { title: "Shops with their own share", lead: `Every other shop is on ${pct(data.defaultFee.basisPoints ?? 0)} of each website sale.` }, rows({ el }, data.customFees.map((f) => ({
    shop: { name: f.pressName, website: siteOf(f.shopId) }, title: f.pressName, open: () => onOpen(f.shopId),
    sub: [f.refunded ? "Given back with a refund" : null, f.next ? `Changes to ${pct(f.next.basisPoints)}${f.next.from ? ` on ${day(f.next.from)}` : ""}` : null].filter(Boolean).join(". ") || null, end: pct(f.basisPoints),
  })), { label: "Shops with their own share" }));
}
