// Sales tax permit watch in the 8am email (Sales tax plan, step 8): a US shop is told once a year, per state, when its
// sales or orders shipped to a state without a permit pass the line where that state asks for one. The watch itself is
// the Tax centre's (src/shared/usNexus.ts permitWatch); this file picks the states to tell about and words the email
// part. Pure: scheduledJobs.js reads the orders (Mondays only, to keep reads low), the setup and the marks, and saves the
// marks only after the email went out.

const { permitWatch, nexusAmount } = require("./shared/usNexus");
const { salesTaxSetupOf, US_STATE_RATES } = require("./shared/salesTaxSetup");

/** Whether this shop is watched: American, by its tax setup or, without one, by its currency's country. */
function watchesPermits(websiteSettings, country) {
  const setup = salesTaxSetupOf(websiteSettings);
  return setup ? setup.country === "US" : country === "US";
}

/**
 * The states past their line that weren't told about this year yet, and the marks to save ({ [code]: year }).
 * A state whose permit is added stops being watched; its mark stays harmlessly until the year turns.
 */
function newPermitStates(orders, websiteSettings, now, marks = {}) {
  const setup = salesTaxSetupOf(websiteSettings);
  const year = String(new Date(now).getUTCFullYear());
  const over = permitWatch(orders, setup, now, (code) => US_STATE_RATES[code] === 0).filter((l) => l.over);
  const fresh = over.filter((l) => marks[l.code] !== year);
  const next = { ...marks };
  for (const l of fresh) next[l.code] = year;
  return { fresh, marks: fresh.length ? next : null };
}

/** The email's section. `money` writes cents in the shop's currency; `link` makes an admin address. */
function permitSection(fresh, { money, link, escapeHtml }) {
  if (!fresh.length) return "";
  const items = fresh.map((l) => `<li style="margin:6px 0;">${escapeHtml(l.name)}: ${escapeHtml(nexusAmount(l, money))} shipped there in a year</li>`).join("");
  return `<h3 style="margin:24px 0 8px;">Sales tax permit (${fresh.length})</h3>`
    + `<p style="margin:0 0 8px;">You've passed the line where ${fresh.length === 1 ? "this state asks" : "these states ask"} sellers like you to get a sales tax permit and charge its tax.</p>`
    + `<ul style="padding-left:18px;">${items}</ul>`
    + `<p>Once you have the permit, add it in Settings › Sales tax so checkout charges it. <a href="${link("/admin#settings/taxes")}">Open Sales tax &rarr;</a></p>`;
}

/** The orders the watch needs, from the start of last year (the busier of the two years counts). */
function permitWatchSince(now) {
  return new Date(Date.UTC(new Date(now).getUTCFullYear() - 1, 0, 1)).toISOString();
}

/** Settings › Notifications › Shop alerts › Sales tax permit (on unless turned off). */
function permitEmailEnabled(notificationSettings) {
  return notificationSettings?.shopAlerts?.salesTaxPermit !== false;
}

/** Monday in the shop's own time zone: the watch reads two years of orders, so it runs once a week. */
function isWatchDay(now, zone) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, weekday: "short" }).format(now) === "Mon";
}

module.exports = { watchesPermits, newPermitStates, permitSection, permitWatchSince, permitEmailEnabled, isWatchDay };
