// Gift cards the owner asked to send on a later day (Admin > Gift cards > Issue > "On a day"). The card is made at once
// with `sendOn` ("YYYY-MM-DD"); the shop's 8am run (scheduledJobs.js dailyOrderDigest) emails the ones whose day has
// come. emailGiftCard clears `sendOn` once the email is accepted; one that fails is tried again the next mornings.
const { shopCalendarDay } = require("./shared/shopTimeZone");

const TRY_FOR_DAYS = 7;
const MAX_AHEAD_DAYS = 366;
const PER_RUN = 100;

const dayMs = (day) => Date.parse(`${day}T00:00:00Z`);
const addDays = (day, n) => new Date(dayMs(day) + n * 86400000).toISOString().slice(0, 10);

/** Why a card can't be sent on this day, or "". */
function sendDayProblem(sendOn, { expiresOn = "", today = shopCalendarDay() } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sendOn) || !Number.isFinite(dayMs(sendOn)) || addDays(sendOn, 0) !== sendOn) return "Use a real date to send the card on.";
  if (sendOn <= today) return "Pick a day after today to send it on, or send it now.";
  if (sendOn > addDays(today, MAX_AHEAD_DAYS)) return "Pick a day within the next year.";
  if (expiresOn && expiresOn < sendOn) return "The card would expire before it is sent.";
  return "";
}

/** Emails every card whose day has come. One card's failure never stops the rest. */
async function sendDueGiftCards({ db, emailGiftCard, today = shopCalendarDay() }) {
  const snap = await db.collection("giftCards").where("sendOn", ">=", addDays(today, -TRY_FOR_DAYS)).where("sendOn", "<=", today).limit(PER_RUN).get();
  const out = { sent: 0, failed: 0 };
  for (const doc of snap.docs) {
    const card = doc.data();
    // Turned off, or already spent: there is nothing to send.
    if (card.enabled === false || !(Number(card.balanceMinor) > 0)) continue;
    try {
      await emailGiftCard(doc.id, card);
      out.sent++;
    } catch (err) {
      out.failed++;
      console.warn(`Gift card ${doc.id} wasn't sent on its day:`, err?.message || err);
      await doc.ref.update({ sendError: String(err?.message || "The email couldn't be sent.").slice(0, 300) }).catch(() => {});
    }
  }
  return out;
}

module.exports = { sendDayProblem, sendDueGiftCards };
