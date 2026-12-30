// "Last month on Google" (Marketing › SEO, plan approved 29 December 2026, part 3): once a month the owner gets how many
// people opened the shop from Google, which pages they opened, what those people bought and the few things worth doing.
// On until Emails › To you turns it off. Google counts two to three days behind, so it goes out on the 4th, or on
// one of the four mornings after it when Google can't answer. A month nobody saw the shop on Google sends nothing. No AI, no added cost.
//
//   createMonthlySearch({ db, figures, send, link, now }) -> { due() each morning, sendNow() from the button }
//   figures(body) -> Google's answers (adminReports.js searchFigures)        send({ subject, html }) -> the owner's own email
"use strict";
const { cleanAcquisition } = require("./acquisition");
const { shopHas } = require("./featureGate");
const { missedList } = require("./missedPagesStore");
const { searchedPlace } = require("./shared/searchedPages");
const { searchWeek } = require("./shared/searchWeek");
const { shopTimeZone } = require("./shared/shopTimeZone");
const { shopCurrency } = require("./shopMoney");
const { countsAsSale, refundedAmount } = require("./weeklySummary");

const FROM_DAY = 4, UNTIL_DAY = 8;
const MOST_ORDERS = 5000;
const DAY = 86400000;

const localDay = (at, zone) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
/** The whole month before this day, and the one before that: `{ key: "2026-12", startDate, endDate, prevStartDate, prevEndDate }`. */
function lastMonth(day) {
  const [year, month] = day.split("-").map(Number), first = Date.UTC(year, month - 1, 1), start = Date.UTC(year, month - 2, 1);
  return { key: iso(start).slice(0, 7), startDate: iso(start), endDate: iso(first - DAY), prevStartDate: iso(Date.UTC(year, month - 3, 1)), prevEndDate: iso(start - DAY) };
}
const monthName = (key) => new Date(`${key}-15T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", timeZone: "UTC" });

/** What people who came from Google's own results bought that month (ads are paid for, so they don't count). */
function soldFromGoogle(orders, month, zone) {
  let sold = 0, count = 0;
  for (const order of orders) {
    if (!countsAsSale(order)) continue;
    const from = cleanAcquisition(order.acquisition), at = order.createdAt?.toDate?.() || new Date(order.createdAt || 0);
    if (!from || from.medium !== "organic" || !/\bgoogle\b/.test(from.source) || Number.isNaN(at.getTime())) continue;
    const day = localDay(at, zone);
    if (day < month.startDate || day > month.endDate) continue;
    sold += Math.max(0, (Number(order.total) || 0) - refundedAmount(order)); count += 1;
  }
  return { sold, orders: count };
}

/** The pages opened most, each beside the month before. One page can have several addresses on Google. */
function topPages(report, shop) {
  const add = (rows) => {
    const by = new Map();
    for (const row of rows || []) {
      const page = searchedPlace(row.key, shop);
      if (!page) continue;
      const had = by.get(page.key) || { title: page.title, opened: 0 };
      had.opened += row.clicks; by.set(page.key, had);
    }
    return by;
  };
  const before = add(report.pagesBefore);
  return [...add(report.pages)].filter(([, p]) => p.opened > 0).sort((a, b) => b[1].opened - a[1].opened).slice(0, 3)
    .map(([key, p]) => ({ title: p.title, opened: p.opened, before: report.pagesBefore?.length ? before.get(key)?.opened || 0 : null }));
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const n = (x) => Number(x).toLocaleString("en-CA");
const money = (amount) => new Intl.NumberFormat("en-CA", { style: "currency", currency: shopCurrency(), currencyDisplay: "narrowSymbol" }).format(amount);
const against = (now, before) => (before === null ? "" : now === before ? "the same as the month before" : `${n(Math.abs(now - before))} ${now > before ? "more" : "fewer"} than the month before`);

/** The email, or null when nobody saw the shop on Google. Pure. */
function buildMonthlySearch({ month, report, shop, sales, things = [], link = (p) => p }) {
  const now = report.totals.current, was = report.totals.previous;
  if (!now.impressions) return null;
  const name = monthName(month.key), before = was.impressions ? was.clicks : null;
  const people = `${n(now.clicks)} ${now.clicks === 1 ? "visit" : "visits"}`;
  const pages = topPages(report, shop);
  const heading = (text) => `<h3 style="margin:28px 0 6px;font-size:16px;line-height:1.3;">${esc(text)}</h3>`;
  const line = (left, note, right) => `<tr><td style="padding:12px 12px 12px 0;border-bottom:1px solid #e8e6df;font-size:15px;line-height:1.4;">${esc(left)}${note ? `<div style="color:#66645d;font-size:13px;">${esc(note)}</div>` : ""}</td><td style="padding:12px 0;border-bottom:1px solid #e8e6df;text-align:right;font-size:15px;font-weight:600;white-space:nowrap;">${esc(right)}</td></tr>`;
  const table = (rows) => `<table role="presentation" style="width:100%;border-collapse:collapse;">${rows.join("")}</table>`;
  const html = `
    <div style="font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px 16px;color:#1d1c19;">
      <div style="padding:28px 24px;border-radius:18px;background:#a9e8c8;">
        <p style="margin:0;font-size:14px;">${esc(name)} on Google</p>
        <h2 style="margin:6px 0 0;font-size:34px;line-height:1.1;letter-spacing:-0.02em;">${esc(people)}</h2>
        <p style="margin:10px 0 0;font-size:15px;line-height:1.45;">${esc([before === null ? "" : `That’s ${against(now.clicks, before)}.`, `Google showed your shop ${now.impressions === 1 ? "once" : `${n(now.impressions)} times`}.`].filter(Boolean).join(" "))}</p>
      </div>
      ${sales.orders ? `${heading("What they bought")}${table([line("From people who found you on Google", `${n(sales.orders)} ${sales.orders === 1 ? "order" : "orders"}, ads not counted`, money(sales.sold))])}` : ""}
      ${pages.length ? `${heading("Opened most")}${table(pages.map((p) => line(p.title, against(p.opened, p.before), n(p.opened))))}` : ""}
      ${things.length ? `${heading("Worth doing next")}<ul style="margin:0;padding:0 0 0 20px;">${things.slice(0, 3).map((t) => `<li style="margin:8px 0;font-size:15px;line-height:1.45;">${esc(t.title)}</li>`).join("")}</ul>` : ""}
      <p style="margin:28px 0 0;"><a href="${esc(link("/admin#searchCheck"))}" style="display:inline-block;padding:13px 24px;border-radius:999px;background:#1d1c19;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">Open SEO</a></p>
      <p style="margin:28px 0 0;color:#66645d;font-size:13px;line-height:1.5;">Google leaves very rare searches out of its counts. Turn this email off in your shop under Settings, Emails, To you.</p>
    </div>`;
  return { subject: `${name} on Google: ${people}`, html };
}

/** Emails › To you › Google each month (on unless switched off). */
const monthlySearchEnabled = (settings) => settings?.shopAlerts?.monthlySearch !== false;

function createMonthlySearch({ db, figures, send, link = (p) => p, zone = shopTimeZone, now = () => new Date() }) {
  const mark = () => db.collection("helperSearch").doc("month");
  const isOn = () => shopHas(db, "searchtable", "searchcheck", "onesearch");

  /** `{ sent, reason?, subject? }`: "google" when it isn't connected or can't answer, "quiet" when nobody saw the shop. */
  async function make(month, beforeSending = async () => {}) {
    const { startDate, endDate, prevStartDate, prevEndDate } = month;
    const { body } = await figures({ op: "report", range: { startDate, endDate, prevStartDate, prevEndDate } });
    if (!body?.connected || !body.report) return { sent: false, reason: "google" };
    if (!body.report.totals.current.impressions) return { sent: false, reason: "quiet" };
    const shop = await require("./searchLook").createSearchLook({ db, now }).shop();
    // A day either side: the month is the shop's own, the dates are kept in one zone.
    const paid = await db.collection("orders").where("paymentStatus", "==", "paid").where("createdAt", ">=", new Date(Date.parse(startDate) - DAY).toISOString())
      .where("createdAt", "<=", new Date(Date.parse(endDate) + 2 * DAY).toISOString()).orderBy("createdAt", "desc").limit(MOST_ORDERS).get();
    const sales = soldFromGoogle(paid.docs.map((d) => d.data()), month, zone());
    const missed = await missedList({ db, now }).catch(() => []);
    const { things } = searchWeek(shop, body.report, now().toISOString(), missed);
    const email = buildMonthlySearch({ month, report: body.report, shop, sales, things, link });
    await beforeSending();
    await send(email);
    return { sent: true, subject: email.subject };
  }

  /** Each morning; does something on one of them a month. */
  async function due() {
    const day = localDay(now(), zone()), date = Number(day.slice(8));
    if (date < FROM_DAY || date > UNTIL_DAY) return { sent: false, reason: "day" };
    const month = lastMonth(day), had = await mark().get();
    if (had.exists && had.data().month === month.key) return { sent: false, reason: "done" };
    const saved = await db.collection("settings").doc("notifications").get();
    if (!monthlySearchEnabled(saved.exists ? saved.data() : {}) || !await isOn()) return { sent: false, reason: "off" };
    // Marked right before it goes, so a fault in sending never sends it twice, and one in reading (Google slow, or no
    // answer) leaves the next morning to try again.
    const done = () => mark().set({ month: month.key });
    const out = await make(month, done);
    if (out.reason === "quiet") await done();
    return out;
  }

  const sendNow = () => make(lastMonth(localDay(now(), zone())));
  return { due, sendNow };
}

module.exports = { createMonthlySearch, buildMonthlySearch, monthlySearchEnabled, lastMonth, soldFromGoogle, topPages };
