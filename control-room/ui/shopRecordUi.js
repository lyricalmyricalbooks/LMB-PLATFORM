// What one shop's own tabs show (control-room/README.md "Redesign five"): its settings to check, how it is set up, what it
// brought over, its plan, its people and its apps, all as tiles of rows. app.js reads and does the work; this draws.
// Pure DOM through the `el` the page passes in.
import { board, facts, nothing, rows } from "./rows.js";
import { cardHead, chipOf, chips, face, figureTile, mark, ring, squares } from "./tiles.js";

const plural = (n, one, many = `${one}s`) => `${Number(n).toLocaleString("en-CA")} ${n === 1 ? one : many}`;
const capital = (words) => String(words ?? "").replace(/^./, (c) => c.toUpperCase());
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const COUNTRIES = { CA: "Canada", US: "United States" };
const cantRead = "Can’t be read just now";

/** region.js's warnings, by how each begins: icon, short name, what it means. shopRecordUi.test.js checks none is missing. */
export const SETTING_WARNINGS = Object.freeze([
  ["Country and currency need review", "pin", "Country and currency", "They don’t match. Check what it signed up with before changing prices"],
  ["Time zone missing", "clock", "Time zone", "Its reports use Eastern time until this is set"],
  ["Shop profile unavailable", "shops", "Shop details", "Can’t be read just now, so its website’s prices may be wrong"],
  ["Storefront currency differs", "tag", "Currency on its website", "Not the currency it signed up with"],
  ["Storefront dates may differ", "clock", "Dates on its website", "They may not match its reports"],
  ["Billing differs from selling currency", "card", "Currency of its bill", "Not the currency it sells in"],
  ["Published shop settings differ", "globe", "What its website runs on", "Not the same as its record. Check before sending it an update"],
  ["Server currency differs", "tag", "Currency at checkout", "Not the currency it sells in"],
  ["Server dates may differ", "clock", "Dates at checkout", "They may not match the shop"],
  ["Server settings unavailable", "tag", "Currency at checkout", cantRead],
  ["Tax settings unavailable", "file", "Sales tax", cantRead],
  ["No tax rates configured", "file", "Sales tax", "No rates yet, so checkout charges none"],
  ["Shipping settings unavailable", "truck", "Shipping in its own country", cantRead],
  ["Default shipping may exclude domestic", "truck", "Shipping in its own country", "It may not ship to addresses at home"],
  ["Stockroom settings unavailable", "box", "Stockroom currency", cantRead],
  ["Stockroom currency differs", "box", "Stockroom currency", "Not the currency it sells in"],
]);

/** The apricot tile: the settings to check with the owner. None: nothing. */
export function renderToCheck({ el, warnings = [], owner, onClock, onAgain }) {
  if (!warnings.length) return null;
  const run = (words, work, label) => {
    const b = el("button", { type: "button", className: "rp-btn rp-btn-secondary cr-row-btn", textContent: words, ariaLabel: `${words}: ${label}` });
    b.addEventListener("click", async () => { b.disabled = true; try { await work(); } finally { b.disabled = false; } });
    return b;
  };
  return board({ el }, { title: `${NUMBERS[warnings.length] ?? warnings.length} ${warnings.length === 1 ? "setting" : "settings"} to check with ${owner || "the owner"}`, lead: `Its reports and prices may be wrong until ${warnings.length === 1 ? "this is" : "these are"} right.`, tint: "apricot" },
    rows({ el }, warnings.map((words) => {
      const [, icon, title, sub] = SETTING_WARNINGS.find(([start]) => words.startsWith(start)) ?? ["", "alert", words, ""];
      return { mark: icon, title, sub, action: words.startsWith("Time zone missing") ? run("Set it", onClock, title) : run("Look again", onAgain, title) };
    }), { label: "Settings to check" }));
}

/** The mint tile: how many of the steps that make a shop went through, and which one stopped. */
export function renderSteps({ el, steps = [] }) {
  const done = steps.filter((s) => s.ok).length;
  const stopped = steps.find((s) => !s.ok);
  const list = steps.length ? el("details", { className: "cr-row-fold cr-fold-plain", open: Boolean(stopped) }, el("summary", { textContent: "Every step" }),
    el("ol", { className: "cr-steps-list" }, ...steps.map((s) => el("li", { dataset: s.ok ? {} : { stopped: "" } }, s.name ?? `Step ${s.step}`, s.ok ? null : el("p", { textContent: `Stopped: ${s.error}` }))))) : null;
  return figureTile({ el }, { title: !steps.length ? "Not made yet" : done === steps.length ? "Made and ready" : "Stopped while being made", figure: steps.length ? `${done} of ${steps.length}` : "0", lead: "steps to make it done", tint: stopped ? "apricot" : "mint", small: true },
    steps.length ? squares({ el }, done, steps.length, `${done} of ${steps.length} steps done`) : null, list);
}

const ADDRESS = { live: ["good", "Working"], connecting: ["warn", "Being connected"], waiting_dns: ["warn", "Waiting for its address settings to change over"], securing: ["warn", "Getting its padlock"], conflict: ["bad", "Clashes with another website"], missing: ["bad", "Not set up at Google"], failed: ["bad", "Didn’t work"] };
/** Its web addresses, how each is, and the check. */
export function renderShopAddresses({ el, domains, siteUrl, day, check, answer }) {
  const list = Array.isArray(domains) ? domains : [];
  const host = siteUrl ? siteUrl.replace(/^https?:\/\//, "").replace(/\/.*$/, "") : null;
  return board({ el }, { title: "Its web address" },
    rows({ el }, list.length ? list.map((d) => {
      const [level, words] = d.brokeAt ? ["bad", "Stopped opening the shop"] : ADDRESS[d.state] ?? ["none", d.state];
      return { mark: "globe", tint: level === "good" ? "mint" : level === "bad" ? "alert" : "apricot", title: d.name, sub: [words, d.free ? (d.former ? "its old free address" : "its free address") : null, d.redirectTo ? `sends visitors to ${d.redirectTo}` : null, d.expiresAt ? `paid until ${day(d.expiresAt)}` : null].filter(Boolean).join(", ") };
    }) : [{ mark: "globe", tint: "mint", title: host ?? "Its free address", sub: "Its free address" }], { label: "Its web addresses" }),
    el("div", { className: "cr-card-actions" }, check), answer);
}

/**
 * About the shop. `clock` and `google` are ready-made and fold out under their rows; `updates` is the pick-list for when it
 * gets updates, or null on a test shop.
 */
export function renderAbout({ el, record, shop, day, languages, clock, name = null, language = null, google, sample, updates, facts: lookUp }) {
  const [sells, filed] = String(record?.sells?.line ?? "").split(" · ");
  const receipts = record?.connections?.receipts;
  const g = record?.google;
  const failed = g?.steps?.filter((s) => s.state === "failed").length;
  return board({ el }, { title: "About the shop" }, rows({ el }, [
    name ? { mark: "shop", tint: "lilac", title: record?.pressName ?? shop.shopId, sub: "Its name", more: [name] } : null,
    sells ? { mark: "tag", tint: "apricot", title: sells, sub: filed ? `What it sells, ${filed.replace("a new Stripe account is filed as", "filed with Stripe as")}` : "What it sells" } : null,
    record?.region?.country ? { mark: "pin", tint: "sky", title: `${COUNTRIES[record.region.country] ?? record.region.country}, sells in ${record.region.currency}`, sub: "Where it is" } : null,
    record?.timeZone ? { mark: "clock", tint: "mint", title: `${record.timeZone.replace(/^.*\//, "").replace(/_/g, " ")} time`, sub: "Its clock", more: [clock], data: { clock: "" } } : null,
    { mark: "mail", tint: "lilac", title: capital(String(languages[record?.emailLanguage] ?? "English").replace(/^in /, "")), sub: "Our emails to it", more: [language, sample].flat().filter(Boolean) },
    updates ? { mark: "spark", tint: "mint", title: "When it gets updates", sub: { general: "On the usual day", canary: "A few days early", pinned: "Not until you let it go" }[shop.ring || "general"], action: updates } : null,
    { mark: "search", tint: "sky", title: g ? `Connected${g.accountEmail ? ` as ${g.accountEmail}` : ""}` : "Not connected", sub: "Google", level: failed ? "bad" : null, words: failed ? "Needs a look" : null, more: g ? [google] : [] },
    receipts ? { mark: "file", tint: "apricot", title: receipts.on ? `On since ${day(receipts.since)}` : "Turned off by the shop", sub: `Receipts by email${receipts.on && receipts.today ? `, ${plural(receipts.today, "email")} read today` : ""}` } : null,
    { mark: "tool", title: "For looking things up", sub: "Its id, version and health score", more: [facts({ el }, lookUp)] },
  ].filter(Boolean), { label: "About the shop" }));
}

const BROUGHT = { orders: ["box", "sky"], customers: ["people", "lilac"], giftCards: ["gift", "mint"], codes: ["tag", "apricot"], links: ["link", "sky"], photos: ["image", "lilac"] };
/** What came over from the old shop, a row each, with a ring for how far the move is. */
export function renderBrought({ el, brought, nothing: none, reads = null, cad, day, when }) {
  const { move, orders: o, customers: c, giftCards: g, codes, links, photos: p } = brought;
  const last = (kind) => (kind?.lastAt ? `Last on ${day(kind.lastAt)}` : null);
  const tick = (title) => ({ title, tag: null });
  const row = (id, title, sub, more = [], warn = false) => ({ mark: BROUGHT[id][0], tint: BROUGHT[id][1], ...tick(title), sub, level: warn ? "warn" : "good", words: warn ? "Needs a look" : "Done", more: more.filter(Boolean).length ? [el("p", { className: "cr-foot-note", textContent: `${more.filter(Boolean).join(". ")}.` })] : [] });
  const list = [
    o && row("orders", plural(o.count, "past order"), `${cad(o.amount)} in sales, history only`, [plural(o.runs, "file"), o.removed ? `${o.removed} taken out again` : null, o.rerated ? `Rate changed on ${plural(o.rerated, "order")}` : null, o.files?.length ? `From ${o.files.map((f) => `${f.file} (${f.orders})`).join(", ")}` : null, last(o)]),
    c && row("customers", plural(c.count, "customer"), c.newsletter ? `${c.newsletter} get the newsletter` : "None get the newsletter", [last(c)]),
    g && row("giftCards", plural(g.count, "gift card"), `${cad(g.amount)} left on them`, [last(g)]),
    codes && row("codes", plural(codes.count, "discount code"), `${codes.active} switched on`),
    links && row("links", plural(links.count, "old link"), "All lead to the new pages", [last(links)]),
    p && row("photos", plural(p.copied, "photo"), [p.waiting ? `${p.waiting} still on the old shop` : "All copied", p.unreadable ? `${p.unreadable} couldn’t be read` : null].filter(Boolean).join(", "), [p.waiting ? "They are copied every hour. If the old shop closes first, those pictures are lost" : null], p.waiting > 0 || p.unreadable > 0),
  ].filter(Boolean);
  const todo = move?.steps?.filter((s) => !s.done).map((s) => s.title.toLowerCase()) ?? [];
  return board({ el }, { title: "Brought over from the old shop", aside: move ? ring({ el }, move.done, move.of, `${move.done} of ${move.of} parts done`) : null, lead: move ? `${todo.length ? `Still to do: ${todo.join(", ")}.` : "The whole move is done."}${move.putAway ? " They put the list away." : ""}` : null },
    none || !list.length ? nothing({ el }, "Nothing brought over yet", "Past orders, customers, gift cards, codes and old links show here.") : rows({ el }, list, { label: "Brought over from the old shop" }),
    reads?.length ? el("details", { className: "cr-row-fold cr-fold-plain" }, el("summary", { textContent: "Times we read the old shop" }), rows({ el }, reads.map((r) => ({ title: r.host, level: !r.ok ? "bad" : r.partial ? "warn" : "good", words: !r.ok ? "Didn’t read" : r.partial ? "Part read" : "Read", sub: [r.at ? when(r.at) : null, ...(r.ok ? [plural(r.products, "product"), r.forSale != null && !r.stockShown ? `${r.forSale} for sale` : null, r.stockShown ? "stock counts shown" : "no public stock", r.partial ? "stopped answering part way" : null] : [r.message])].filter(Boolean).join(", ") })), { label: "Times we read the old shop" })) : null);
}

/** Sales tax and the four store policies. */
export function renderPolicies({ el, ready, day }) {
  const tax = { rates: ["good", plural(ready.rates, "rate"), "Set"], off: ["none", "Doesn’t collect tax yet", "Off"], none: ["warn", "No rates, so checkout charges none", "Not set"] }[ready.tax] ?? ["none", "", "Not known"];
  const u = ready.unfiled ?? [];
  return rows({ el }, [
    { mark: "file", tint: "sky", title: "Sales tax", sub: tax[1], level: tax[0], words: tax[2] },
    { mark: "chat", tint: "lilac", title: "Its answers about sales tax", sub: ready.setup || "Hasn’t answered yet, under Settings, Sales tax" },
    u.length ? { mark: "calendar", tint: "apricot", title: `${plural(u.length, "return")} not marked filed`, sub: u.slice(0, 3).map((r) => `${r.office} ${r.label}, due ${day(`${r.due}T12:00:00`)}`).join("; ") + (u.length > 3 ? `; ${u.length - 3} more` : ""), level: "warn", words: "Needs a look" } : null,
    ready.rateFiles ? { mark: "pin", tint: "mint", title: "US local rates", sub: `${ready.rateFiles.states} states, from ${day(ready.rateFiles.built)}${ready.rateFiles.stale ? ". Over 40 days old: the monthly run didn’t happen" : ""}`, level: ready.rateFiles.stale ? "warn" : "good", words: ready.rateFiles.stale ? "Old" : "Fresh" } : null,
    { mark: "shield", tint: "mint", title: "Store policies", sub: ready.missingPolicies.length ? `Missing: ${ready.missingPolicies.join(", ").toLowerCase()}` : "All four written", level: ready.missingPolicies.length ? "bad" : "good", words: ready.missingPolicies.length ? "Missing" : "Written" },
  ].filter(Boolean), { label: "Sales tax and store policies" });
}

const DRIFT = { drifting: ["bad", "Drifting away"], watch: ["warn", "To watch"], fine: ["good", "Selling and signing in as usual"] };
/** How the shop is doing, and its emails and payments this week. `leave` is the button that leaves it alone. */
export function renderUsual({ el, drift, moveStuck, delivery, closing, day, leave }) {
  const { payments, email } = delivery ?? {};
  const bad = email && (email.bounced || email.complained);
  const list = [
    drift ? { mark: "chart", tint: { drifting: "alert", watch: "apricot" }[drift.level] ?? "mint", title: DRIFT[drift.level]?.[1] ?? drift.level, sub: [...drift.reasons, drift.snoozedUntil ? `Left alone until ${day(drift.snoozedUntil)}${drift.snoozedBy ? ` by ${drift.snoozedBy}` : ""}` : null, drift.checkedInAt ? `check-in email ${day(drift.checkedInAt)}` : null, drift.at ? `checked ${day(drift.at)}` : null].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()), action: leave } : null,
    moveStuck ? { mark: "clock", tint: "apricot", title: `Its move stopped ${moveStuck.days} days ago`, sub: `Still to do: ${moveStuck.left.map((t) => t.toLowerCase()).join(", ")}` } : null,
    payments ? { mark: "card", tint: payments.failed ? "alert" : "sky", title: payments.received ? `${plural(payments.received, "message")} from Stripe` : "No messages from Stripe", sub: `In the last 7 days. ${payments.failed ? `${payments.failed} not passed on` : payments.received ? "All passed on" : ""}` } : null,
    email ? { mark: "mail", tint: bad ? "apricot" : "lilac", title: `${plural(email.sent, "email")} sent to its customers`, sub: `Last 7 days. ${bad ? `${email.bounced} came back, ${email.complained} marked as spam` : "None came back"}` } : null,
    closing ? { mark: "lock", tint: "apricot", title: closing.title, sub: closing.sub } : null,
  ].filter(Boolean);
  return list.length ? board({ el }, { title: "How it’s doing" }, rows({ el }, list, { label: "How it’s doing" })) : null;
}

/** The emails Colophon sent the owner. `said(m)` is the fold with an email's words. */
export function renderEmailsToShop({ el, found, day, when, said }) {
  const month = [`${plural(found.sentThisMonth, "email")} this month, ${plural(found.receiptsThisMonth, "receipt")}`, found.lastReceiptAt ? `last receipt ${day(found.lastReceiptAt)}` : null, found.failedThisMonth ? `${found.failedThisMonth} couldn’t be sent` : null].filter(Boolean).join(", ");
  return [el("p", { className: "cr-board-lead", textContent: `${month}.` }), rows({ el }, found.emails.map((m) => {
    const more = said(m);
    return { mark: "mail", tint: m.sent ? "paper" : "alert", title: m.words, sub: [m.at ? when(m.at) : null, m.error].filter(Boolean).join(". "), level: m.sent ? "good" : "bad", words: m.sent ? "Sent" : "Not sent", more: more ? [more] : [] };
  }), { label: "Emails it got from us", shown: 5 }), found.more ? el("p", { className: "cr-foot-note", textContent: `${plural(found.more, "older email")} not shown. They are all under Story, Everything on record.` }) : null];
}

const PLAN_STATE = { trialing: "On its free trial", active: "Paying", past_due: "Card declined", paused: "Paused", unpaid: "Paused, not paid", incomplete: "Waiting for a first payment", canceled: "Ended", incomplete_expired: "Ended" };
/** Its plan in one tile: where it stands as the figure, then the card, how it takes money, and any add-on. */
export function renderPlan({ el, record, plan, day, provider }) {
  const b = record.billing;
  const pay = record.connections.payments;
  const bank = record.connections.bankFeed;
  const trouble = b && ["past_due", "unpaid", "paused", "incomplete"].includes(b.status);
  const next = b?.cancelAtPeriodEnd ? `Ends ${day(b.currentPeriodEnd)}.` : b?.status === "trialing" && b.trialEnd ? `The trial ends ${day(b.trialEnd)}.` : b?.currentPeriodEnd ? `Next payment ${day(b.currentPeriodEnd)}.` : "";
  return figureTile({ el }, { title: "Its plan", figure: b ? PLAN_STATE[b.status] ?? b.status : "No plan yet", small: true, lead: [`${plan}${b?.currency ? `, billed in ${b.currency}` : ""}.`, next].filter(Boolean).join(" "), tint: trouble ? "apricot" : "mint" },
    rows({ el }, [
      b ? { mark: "card", title: b.hasCard ? "Card on file" : "No card yet", sub: b.hasBackupCard ? "How it pays Colophon, with a backup card saved" : "How it pays Colophon" } : null,
      b?.seasonPause ? { mark: "clock", tint: "apricot", title: `On a break until ${day(b.seasonPause.resumeAt)}`, sub: b.seasonPause.message ? `Shoppers read: "${b.seasonPause.message}"` : "Shoppers read our usual words" } : null,
      b?.billsCopied || b?.billsToBookkeeper ? { mark: "mail", title: b.billsCopied ? "Bills go to a second address too" : "Sends bills to a bookkeeper", sub: b.billsCopied && b.billsToBookkeeper ? "And past bills to a bookkeeper" : "Set by the shop" } : null,
      { mark: "tag", title: pay ? `${provider}${pay.connected ? "" : ", not connected yet"}` : "Not set up yet", sub: `How it takes money${pay?.payouts ? `, payouts ${pay.payouts}` : ""}` },
      bank ? { mark: "link", title: bank.on ? `Bank feed on since ${day(bank.since)}` : `Bank feed off${bank.offAt ? ` since ${day(bank.offAt)}` : ""}`, sub: bank.on ? (bank.banks.length ? bank.banks.join(", ") : "No bank connected yet") : "Its banks are disconnected" } : null,
    ].filter(Boolean), { label: "Its plan" }));
}

/** The share of each order: today's as a figure, and the form behind "Change the fee". */
export function renderFee({ el, fee, percent, day, form }) {
  const change = el("button", { type: "button", className: "rp-btn rp-btn-secondary", textContent: "Change the fee" });
  form.hidden = true;
  change.addEventListener("click", () => { form.hidden = false; change.hidden = true; form.percent.focus(); });
  return figureTile({ el }, { title: "Fee on each order", figure: percent(fee.basisPoints), small: true, lead: `${fee.refunded ? "Given back with a refund." : "Kept on a refund."} Most shops pay ${percent(fee.defaults.basisPoints)}.`, aside: mark({ el }, "tag", "lilac") },
    fee.next ? chips({ el }, [{ words: `${percent(fee.next.basisPoints)} from ${day(fee.next.from)}, owner emailed`, tint: "apricot" }]) : null, change, form);
}

/** Payment links and the fair till: how many sales each way, for how much. */
export function renderAway({ el, channels, cad, day }) {
  const { links, fair } = channels;
  const u = links?.unpaid;
  const list = [
    u ? { mark: "clock", tint: "apricot", title: `${cad(u.amount)} still unpaid on ${plural(u.count, "link")}`, sub: `The oldest was made ${u.oldestDays} days ago${u.expired ? `, and ${u.expired} already closed` : ""}. ${u.reminded ? `The shop has reminded the customer about ${u.reminded}.` : "No reminder has gone out yet: the shop sends one two days before a link closes."} The owner may think it was paid.` } : null,
    channels.hasShop ? (links ? { mark: "link", tint: "sky", title: plural(links.paid, "paid link"), sub: [`${links.recent} in the last 30 days`, links.waiting ? `${links.waiting} waiting to be paid` : null, links.lastPaidAt ? `last paid ${day(links.lastPaidAt)}` : `last made ${day(links.lastMadeAt)}`].filter(Boolean).join(", "), end: cad(links.amount) } : { mark: "link", title: "Payment links", sub: "None made yet" }) : null,
    channels.hasStockroom ? (fair ? { mark: "shops", tint: "mint", title: `${plural(fair.sales, "sale")} at fairs`, sub: [plural(fair.copies, "item"), plural(fair.days, "selling day"), `${fair.recent} in the last 30 days`, fair.lastDay ? `last ${day(`${fair.lastDay}T12:00:00`)}` : null].filter(Boolean).join(", "), end: cad(fair.amount) } : { mark: "shops", title: "Fair till", sub: channels.stockroom === "read" ? "Nothing sold at a fair yet" : "Its stockroom isn’t made yet" }) : null,
    fair?.helpers ? { mark: "people", tint: "lilac", title: `${plural(fair.helpers.sales, "sale")} by ${plural(fair.helpers.people, "helper")}`, sub: `At the fair${fair.helpers.lastAt ? `, last ${day(fair.helpers.lastAt)}` : ""}` } : null,
  ].filter(Boolean);
  return [
    list.length ? rows({ el }, list, { label: "Payment links and fair till" }) : nothing({ el }, "Not part of its plan"),
  ];
}

const SAFETY = { safe: ["good", "Second step on"], low: ["warn", "Few backup codes left"], "no-codes": ["warn", "No backup codes"], off: ["bad", "No second step"], never: ["none", "Not signed in yet"] };
/** Who can sign in, and how safely. */
export const renderSafety = ({ el, people, summary, day }) => [
  el("p", { className: "cr-board-lead", textContent: `${summary.withTwoStep} of ${plural(summary.signedIn, "person", "people")} ${summary.withTwoStep === 1 ? "has" : "have"} the second step on.${summary.ownerOff ? " The owner doesn’t: if their Google account is taken, so is the shop." : ""}` }),
  rows({ el }, people.map((p) => ({ picture: face({ el }, p.email), title: p.email, sub: [p.roleName ?? p.role, p.codesLeft == null ? (p.found ? "backup codes not known" : null) : `${p.codesLeft} of 10 backup codes left`, p.codesMadeAt ? `made ${day(p.codesMadeAt)}` : null].filter(Boolean).join(", "), level: SAFETY[p.state][0], words: SAFETY[p.state][1] })), { label: "Who can sign in" }),
];

/** The owner: a face, their address, and where they stand on the terms. */
export function renderOwner({ el, record, terms, day }) {
  const missing = record.sellerCheck?.missing?.length;
  return board({ el }, {}, cardHead({ el }, { name: record.ownerEmail, picture: face({ el }, record.ownerEmail), sub: `The owner. Joined ${day(record.createdAt)}.` }),
    rows({ el }, [
      terms ? { mark: "file", tint: "sky", title: "Colophon’s terms", sub: capital(terms.replace(/ · /g, ", ")), level: record.agreement.agreed ? "good" : "warn", words: record.agreement.agreed ? "Agreed" : "Not agreed" } : null,
      missing ? { mark: "people", tint: "apricot", title: "Who sells", sub: `The website doesn’t give its ${record.sellerCheck.words}, checked ${day(record.sellerCheck.at)}`, level: "warn", words: "Missing" } : null,
    ].filter(Boolean), { label: "The owner" }));
}

/** The times the shop took a copy of its data. */
export const renderTookData = ({ el, downloads, emailed, when }) => {
  const list = [
    ...downloads.map((d) => ({ at: d.at, icon: "box", title: d.kind === "folder" ? "Kept in a folder on their computer" : "Downloaded it themselves", state: ["good", "Saved"], more: [d.words] })),
    ...emailed.map((e) => ({ at: e.at, icon: "mail", title: `Emailed a link, asked by ${e.asked}`, state: e.status === "ready" ? ["good", "Sent"] : e.status === "failed" ? ["bad", "Didn’t work"] : ["none", "Being made"], more: [e.emailedTo ? `to ${e.emailedTo}` : null, e.expiresAt ? `link works until ${when(e.expiresAt)}` : null, e.problem] })),
  ].sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")));
  return list.length ? rows({ el }, list.map((r) => ({ mark: r.icon, tint: "sky", title: r.title, sub: [r.at ? when(r.at) : null, ...r.more].filter(Boolean).join(", "), level: r.state[0], words: r.state[1] })), { label: "Took their data", shown: 5 }) : nothing({ el }, "Hasn’t taken a copy yet", "Every download and emailed copy shows here.");
};

const CHANGE = { done: ["good", "Done"], refused: ["bad", "Turned down"], waiting: ["warn", "Waiting"] };
/** Outside apps, and what they asked to change. */
export function renderAppsOf({ el, found, day, when }) {
  if (!found.apps.length && !found.changeCount) return [nothing({ el }, "No apps installed", found.removed ? `${plural(found.removed, "app")} removed earlier.` : "Apps it adds show here.")];
  return [
    found.apps.length ? rows({ el }, found.apps.map((a) => ({ mark: "grid", tint: a.failedAlerts ? "apricot" : "sky", title: a.name, sub: [a.permissions.map((p) => p.words).join(", "), a.installedAt ? `since ${day(a.installedAt)}` : null, a.testing ? "maker’s test" : null].filter(Boolean).join(", "), level: a.failedAlerts ? "warn" : "good", words: a.failedAlerts ? `${plural(a.failedAlerts, "alert")} not arriving` : "Working", more: a.lastError ? [el("p", { className: "cr-foot-note", textContent: `The app last ${a.lastError}.` })] : [] })), { label: "Apps" }) : null,
    found.changeCount ? el("h3", { className: "cr-small-head", textContent: `${plural(found.changeCount, "change")} apps asked for${found.refused ? `, ${found.refused} turned down` : ""}` }) : null,
    found.changeCount ? rows({ el }, found.changes.map((c) => ({ mark: "pencil", tint: c.state === "refused" ? "alert" : "paper", title: c.what, sub: [c.app, c.at ? when(c.at) : null, c.reason].filter(Boolean).join(". "), level: CHANGE[c.state][0], words: CHANGE[c.state][1] })), { label: "What apps asked to change", shown: 4 }) : null,
  ];
}

/** Orders sent through Chit Chats: the ones with a problem, then those waiting for tracking. */
export function renderParcels({ el, found, day, when }) {
  const list = [
    ...found.problems.map((p) => ({ mark: "truck", tint: "alert", title: `Order ${p.order ?? "without a number"}`, sub: [p.words, p.at ? when(p.at) : null].filter(Boolean).join(" "), level: "bad", words: "Problem" })),
    ...found.waiting.map((w) => ({ mark: "truck", tint: w.late ? "apricot" : "sky", title: `Order ${w.order ?? "without a number"}`, sub: w.since ? `Paid ${when(w.since)}` : null, level: w.late ? "warn" : "none", words: w.late ? `Waiting over ${found.waitingDays} days` : "Waiting for tracking" })),
  ];
  const more = found.waitingCount + found.problemCount - list.length;
  return board({ el }, { title: "Chit Chats orders", aside: list.length ? `${found.waitingCount} waiting${found.problemCount ? `, ${found.problemCount} with a problem` : ""}` : null, lead: found.lastProblem ? `Chit Chats stopped answering on ${day(found.lastProblem.at)}: ${found.lastProblem.words}` : null },
    list.length ? rows({ el }, list, { label: "Chit Chats orders" }) : nothing({ el }, "No orders waiting for tracking"), more > 0 ? el("p", { className: "cr-foot-note", textContent: `${plural(more, "more order")} not shown.` }) : null);
}

const AD_TROUBLE = { lost: "Connection lost", still_running: "Couldn’t be paused", refused: "Turned down", review: "Being checked" };
/** One ad a shop made in its own ad account: what it spent of its limit, and what is wrong with it. */
export const adRow = (ad) => {
  const cash = (n) => new Intl.NumberFormat("en", { style: "currency", currency: ad.currency }).format(n).replace(/^\$/, "US$");
  const bad = ad.stillRunning || ["lost", "refused"].includes(ad.problem);
  return { mark: "spark", tint: bad ? "apricot" : ad.status === "on" ? "mint" : "paper", title: ad.name,
    sub: [ad.pressName, ad.placeName, `${cash(ad.spent)} of ${cash(ad.total)}`, `${ad.status === "ended" ? "ended" : "ends"} ${new Date(`${ad.end}T12:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" })}`].filter(Boolean).join(", "),
    level: bad ? "warn" : ad.status === "on" ? "good" : "none",
    words: AD_TROUBLE[ad.problem] ?? (ad.status === "on" ? "Running" : ad.status === "ended" ? "Ended" : ad.pausedBy === "soldout" ? "Sold out" : "Paused") };
};

/** Each social channel, and the posts that didn't go out. */
/** What a shop lists on a marketplace: how many, when its orders were last read, and what the marketplace refused. */
export const marketRow = ({ place: m, day }) => ({ mark: "tag", tint: m.problem ? "apricot" : "lilac", title: `Listings on ${m.name}`,
  sub: [m.problem, plural(m.listed, "product"), m.ended ? `${m.ended} taken off` : null, m.orderAt ? `last sale ${day(m.orderAt)}` : "no sales yet", m.readAt ? `orders read ${day(m.readAt)}` : null].filter(Boolean).join(", ").replace(/\.,/g, "."),
  level: m.problem || m.refused.length ? "warn" : "good", words: m.problem ? "Orders not arriving" : m.refused.length ? `${m.refused.length} refused` : "Working" });

export function renderSocial({ el, found, day, when }) {
  return [rows({ el }, found.networks.map((n) => ({ mark: "chat", tint: n.problem === "lost" ? "apricot" : "lilac", title: n.name, sub: [n.accountName, n.connected && n.takesPosts !== false ? `posts to ${plural(n.places, "place")}` : null, n.catalog?.sentAt ? `products sent ${day(n.catalog.sentAt)}` : n.takesProducts === false || n.network === "tiktok" ? null : "products not sent", n.problem === "lost" && n.lostAt ? `since ${day(n.lostAt)}` : null].filter(Boolean).join(", "),
    level: !n.connected ? "none" : n.problem === "lost" ? "warn" : "good", words: !n.connected ? (n.disconnectedAt ? "Disconnected" : "Not connected") : n.problem === "lost" ? "Stopped working" : "Connected" })), { label: "Social channels" }),
  found.marketplaces?.length ? rows({ el }, found.marketplaces.map((place) => marketRow({ place, day })), { label: "Marketplaces" }) : null,
  found.marketplaces?.some((m) => m.refused.length) ? rows({ el }, found.marketplaces.flatMap((m) => m.refused.map((r) => ({ mark: "alert", tint: "alert", title: r.title, sub: r.words }))), { label: "Refused by a marketplace", shown: 4 }) : null,
  found.failedCount ? el("h3", { className: "cr-small-head", textContent: `${plural(found.failedCount, "post")} didn’t go out in 30 days` }) : null,
  found.failedCount ? rows({ el }, found.failed.map((f) => ({ mark: "alert", tint: "alert", title: f.detail ?? "No reason given", sub: `${f.name ?? "?"}, ${when(f.at)}` })), { label: "Posts that didn’t go out", shown: 4 }) : null,
  found.ads?.length ? el("h3", { className: "cr-small-head", textContent: `${plural(found.ads.length, "ad")}, paid to each company by the shop` }) : null,
  found.ads?.length ? rows({ el }, found.ads.map(adRow), { label: "Ads", shown: 4 }) : null];
}

const ASK = { approved: ["good", "Approved"], waiting: ["warn", "Waiting for you"], declined: ["bad", "Not approved"], "not-asked": ["none", "Not asked"] };
/** A kind of product that waits for your yes. `buttons` are ready-made. */
export const approvalRow = ({ el, type: t, day, buttons }) => ({ mark: { alcohol: "gift", supplements: "box", cbd: "spark" }[t.typeId] ?? "box", tint: t.state === "waiting" ? "apricot" : "paper", title: t.name, data: { approval: t.typeId },
  sub: [t.note && t.state === "waiting" ? `“${t.note}”` : null, t.reason ? `Your reason: ${t.reason}` : null, t.askedAt ? `asked ${day(t.askedAt)}` : null, t.answeredAt ? `answered ${day(t.answeredAt)}${t.answeredBy ? ` by ${t.answeredBy}` : ""}` : null].filter(Boolean).join(", ") || null,
  level: ASK[t.state][0], words: ASK[t.state][1], action: el("div", { className: "cr-card-actions" }, ...buttons) });

/** The look its website wears, in a few lines. */
export function renderLook({ el, look, lookWords, day }) {
  const live = look.live ? `${look.live.name}` : look.publishedAt ? "Its own design" : "Nothing published yet";
  return rows({ el }, [
    { mark: "grid", tint: "lilac", title: live, sub: [look.template ? `The ${lookWords(look.template)} template` : null, look.publishedAt ? `published ${day(look.publishedAt)}` : null].filter(Boolean).join(", ").replace(/^p/, "P") || "What shoppers see" },
    look.waiting ? { mark: "clock", tint: "apricot", title: `Picked ${lookWords(look.welcome.theme)}, not published`, sub: "Shoppers still see the plain starting design until the owner presses Publish", level: "warn", words: "Waiting" } : null,
    look.draft ? { mark: "pencil", tint: "sky", title: `Trying ${look.draft.name}`, sub: "Not published" } : null,
    look.samples ? { mark: "alert", tint: "apricot", title: `${plural(look.samples, "section")} still ${look.samples === 1 ? "shows" : "show"} samples`, sub: "Sample words and pictures from its starter", level: "warn", words: "Needs a look" } : null,
    look.templateDetails?.length ? { mark: "tool", tint: "mint", title: "Changed the template", sub: look.templateDetails.join(", ") } : null,
    look.welcome ? { mark: "flag", title: look.welcome.skipped ? `Skipped picking, so it took ${lookWords(look.welcome.theme)}` : `Picked ${lookWords(look.welcome.theme)} at the start`, sub: look.welcome.at ? day(look.welcome.at) : null } : null,
  ].filter(Boolean), { label: "Website look" });
}

const WAY_ICON = { events: "calendar", classes: "people", digital: "file", giving: "gift", memberships: "people", rentals: "box", bookings: "clock" };
/** One thing a shop can sell or use, on or off. */
export const wayRow = ({ el, id, label, built = true, on, asked = false, sub = null, warn = null, buttons = [], more = [] }) => ({ mark: WAY_ICON[id] ?? "spark", tint: warn ? "apricot" : on ? "mint" : "paper", title: label, data: { way: id }, sub,
  level: warn ? "warn" : on ? "good" : "none", words: warn ?? (!built && !on ? "Not built yet" : on ? "On" : "Off"), tag: asked ? chipOf({ el }, "Asked for it", "sky") : null, action: buttons.length ? el("div", { className: "cr-card-actions" }, ...buttons) : null, more });

const USE_ICON = [["Newsletter stopped", "alert"], ["Newsletters", "mail"], ["Morning emails", "clock"], ["Blog", "pencil"], ["Own product details", "tag"], ["Sizes and colours", "grid"], ["Products", "box"], ["Places to sell", "chart"], ["Ready for Google", "search"], ["AI tools", "spark"], ["Visits from AI", "chart"], ["App blocks", "grid"], ["Forms", "chat"], ["Pages behind", "lock"], ["Coming-soon", "flag"], ["Last 90 days", "truck"]];
/** "Blog: 2 posts showing." lines as rows, the ones not used yet folded together. */
export function renderUsing({ el, lines, newsletters = null }) {
  const all = lines.map((line) => { const [, title, words] = /^([^:]{3,48}): (.+)$/s.exec(line) ?? [null, line, ""]; return { mark: USE_ICON.find(([start]) => title.startsWith(start))?.[1] ?? "spark", tint: title.startsWith("Newsletter stopped") ? "apricot" : "paper", title, sub: capital(words) }; });
  const off = (row) => /^(None\b[^;]*\.|No posts yet\.|None yet\.|No product has them\.|Off \(the website is open\)\.|No live products yet\.)$/.test(row.sub);
  const used = all.filter((row) => !off(row));
  const not = all.filter(off);
  return [el("div", { className: "cr-rows-two" }, ...[used.slice(0, Math.ceil(used.length / 2)), used.slice(Math.ceil(used.length / 2))].filter((half) => half.length).map((half) => rows({ el }, half, { label: "What it uses" }))), newsletters,
    not.length ? el("p", { className: "cr-foot-note", textContent: `Not used: ${not.map((row) => row.title.replace(/^(?!AI)./, (c) => c.toLowerCase())).join(", ")}.` }) : null];
}
