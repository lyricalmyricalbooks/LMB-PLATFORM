// Tax date reminders in the 8am job (Tax & Bookkeeping round two, 24 December 2026): one email a week before a tax date and
// one the day before, unless the owner ticked it or sent the return in the Tax centre. The dates are the Tax centre's own
// (src/shared/taxDates.ts). Never an amount: the email goes to a mailbox, the figures stay in the admin. Pure apart from
// sendTaxDateReminders, which scheduledJobs.js calls with its readers; marks are saved only after the email went out.
const { featureOn } = require("./shared/featureSwitches");
const { taxDates } = require("./shared/taxDates");
const { salesTaxSetupOf } = require("./shared/salesTaxSetup");

/** Settings › Notifications › Shop alerts › Tax dates (on unless turned off). */
const taxDateEmailEnabled = (notificationSettings) => notificationSettings?.shopAlerts?.taxDates !== false;

/**
 * The dates to write about today, and the marks to save ({ [date id]: "week" | "day" }). A morning the job missed is made
 * up the next one: anything 2 to 7 days off that had no reminder gets its first, anything due today or tomorrow its last.
 */
function dueReminders(dates, marks = {}) {
  const near = dates.filter((d) => d.daysLeft >= 0 && d.daysLeft <= 7);
  const step = (d) => (d.daysLeft <= 1 ? "day" : "week");
  const fresh = near.filter((d) => marks[d.id] !== step(d) && marks[d.id] !== "day");
  // Only dates still ahead keep a mark, so the record never grows.
  const next = Object.fromEntries(near.filter((d) => marks[d.id] || fresh.includes(d)).map((d) => [d.id, fresh.includes(d) ? step(d) : marks[d.id]]));
  return { fresh, marks: fresh.length ? next : null };
}

const longDay = (iso) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${iso}T12:00:00Z`));
const when = (d) => (d.daysLeft <= 0 ? "today" : d.daysLeft === 1 ? "tomorrow" : `in ${d.daysLeft} days`);

function reminderEmail(fresh, { link, escapeHtml }) {
  const first = fresh[0], sales = fresh.every((d) => d.kind === "sales");
  const items = fresh.map((d) => `<li style="margin:10px 0;"><strong>${escapeHtml(d.title)}</strong><br>${escapeHtml(longDay(d.due))}, ${when(d)}.${d.detail ? ` ${escapeHtml(d.detail)}` : ""}</li>`).join("");
  return {
    subject: fresh.length === 1 ? `[TAX] ${first.title}, due ${when(first)}` : `[TAX] ${fresh.length} tax dates coming up`,
    html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
          <h2 style="margin-top:0;">${fresh.length === 1 ? "A tax date is coming up" : "Tax dates coming up"}</h2>
          <ul style="padding-left:18px;">${items}</ul>
          <p>${sales ? "The figures are ready in your Tax centre. Mark the return as filed there once you've sent it, and we stop reminding you." : "Tick each one off in your Tax centre once it's done, and we stop reminding you."}</p>
          <p style="margin-top:24px;"><a href="${link("/admin#stockroom/taxcenter")}">Open the Tax centre &rarr;</a></p>
        </div>`,
  };
}

/** Reads, decides, sends, marks. Three small reads a day; a shop with no stockroom or nothing near sends nothing. */
async function sendTaxDateReminders({ db, readTaxCenter, country, now, send, link, escapeHtml, stamp }) {
  const taxCenter = await readTaxCenter();
  // No stockroom, no Tax centre to tick a date off in.
  if (taxCenter === undefined) return 0;
  const websiteSnap = await db.collection("settings").doc("website").get();
  // Tax and bookkeeping is switched off: no Tax centre to open either.
  if (!featureOn(websiteSnap.exists ? websiteSnap.data() : null, "tax")) return 0;
  const salesTax = salesTaxSetupOf(websiteSnap.exists ? websiteSnap.data() : {});
  if (!taxCenter && !salesTax?.registered) return 0;
  // Someone paid royalties or for their work needs a year-end slip (yearSlips.ts); makers paid only for goods don't.
  const slips = Object.values(taxCenter?.makers || {}).some((m) => m?.kind === "royalty" || m?.kind === "work");
  const near = taxDates({ country: country === "US" ? "US" : "CA", taxCenter, salesTax, slips, now });
  if (!near.some((d) => d.daysLeft >= 0 && d.daysLeft <= 7)) return 0;
  const ref = db.collection("systemStatus").doc("taxDates");
  const snap = await ref.get();
  const { fresh, marks } = dueReminders(near, snap.exists ? snap.data()?.dates || {} : {});
  if (!fresh.length) return 0;
  await send(reminderEmail(fresh, { link, escapeHtml }));
  await ref.set({ dates: marks, updatedAt: stamp() }).catch(() => {});
  return fresh.length;
}

module.exports = { taxDateEmailEnabled, dueReminders, reminderEmail, sendTaxDateReminders };
