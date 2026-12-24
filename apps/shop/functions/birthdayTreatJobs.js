// The birthday treat (Points › A birthday treat): choices and words are shared/birthdayTreat.ts. A customer adds a day and
// a month in their account (customerLists/{uid}.birthday, customerAccount.js); once a year, if they ever bought here, they
// get a code of their own. A marketing email: never without the shop's postal address, never to someone who opted out.
//   customerLists/{uid}.treatAt      when their last treat went; the next is at least TREAT_GAP_DAYS later
//   customerLists/_birthdays         { day } the shop day already done, so the rest of the day's sweeps cost one read
const { birthdayChoice, birthdaysDue, birthdayValues } = require("./shared/birthdayTreat");
const { personalCode, dropOldCodes } = require("./cartReminderJobs");
const { boughtBefore } = require("./tellFriend");
const { lastDay } = require("./welcomeOfferJobs");

const LISTS = "customerLists";
const DAY = 86400000;
// Under a year, for a birthday week that starts a little earlier; long enough that changing the date earns nothing.
const TREAT_GAP_DAYS = 330;
const MAX_TREATS = 40;
const SEND_FROM_HOUR = 9;
const iso = (ms) => new Date(ms).toISOString();
const lower = (email) => String(email || "").trim().toLowerCase();
const firstName = (name) => String(name || "").trim().split(/\s+/)[0].slice(0, 60);

/** deps: { db, notificationSettings, compileEmailTemplate, sendEmail, siteLink, sign, escapeHtml, language, optOutId, footerAddress, unsubscribeUrl, shopDay(ms), shopHour(ms), now? } */
async function runBirthdayTreats(deps) {
  const { db, notificationSettings, compileEmailTemplate, sendEmail, siteLink, sign, escapeHtml, language, optOutId, footerAddress, unsubscribeUrl, shopDay, shopHour, now = Date.now() } = deps;
  const choice = birthdayChoice(notificationSettings.birthday_treat);
  if (!choice.enabled || shopHour(now) < SEND_FROM_HOUR) return { sent: 0 };
  const today = shopDay(now), marker = db.collection(LISTS).doc("_birthdays");
  if ((await marker.get()).data()?.day === today) return { sent: 0 };
  const website = (await db.collection("settings").doc("website").get()).data() || {};
  if (!footerAddress(website.location)) return { sent: 0, skipped: "no address" };

  const french = (await language(db)) === "fr";
  const due = await db.collection(LISTS).where("birthday", "in", birthdaysDue(choice, today)).limit(1000).get();
  const old = iso(now - TREAT_GAP_DAYS * DAY);
  let sent = 0, left = false;
  for (const doc of due.docs) {
    const email = lower(doc.data().email);
    if (!email || String(doc.data().treatAt || "") > old) continue;
    if (sent >= MAX_TREATS) { left = true; break; }
    const before = await db.collection("discounts").where("allowedCustomerEmails", "==", email).get();
    // A closed and reopened account is still the same person.
    if (before.docs.some((d) => d.data().madeFor === "birthday" && String(d.data().createdAt || "") > old)) continue;
    if ((await db.collection("marketing-optout").doc(optOutId(email)).get()).exists || !(await boughtBefore(db, email, ""))) continue;
    const had = doc.data().treatAt || null;
    const mine = await db.runTransaction(async (tx) => {
      const fresh = (await tx.get(doc.ref)).data();
      if (!fresh || String(fresh.treatAt || "") > old) return false;
      tx.set(doc.ref, { treatAt: iso(now) }, { merge: true });
      return true;
    }).catch(() => false);
    if (!mine) continue;
    let gift = null;
    try {
      const expiry = lastDay(choice.days, now);
      gift = await personalCode(db, { email, offer: { type: "fixed", value: choice.value }, prefix: "BDAY", madeFor: "birthday", expiry, now });
      const profile = (await db.collection("customers").doc(doc.id).get()).data() || {};
      const stop = `<p style="margin-top:28px;font-size:12px;color:#888;">${french ? "Vous recevez ce courriel parce que vous avez ajouté votre anniversaire à votre compte." : "You get this because you added your birthday to your account."} <a href="${escapeHtml(unsubscribeUrl(email))}" style="color:#888;">${french ? "Se désabonner" : "Unsubscribe"}</a></p>`;
      const mail = compileEmailTemplate("birthday_treat", notificationSettings, {
        ...birthdayValues(choice, gift.code, expiry, sign(), french), customer_name: firstName(profile.name || profile.defaultAddress?.name), button_url: siteLink(`/?discount=${gift.code}`),
      }, stop, { language: french ? "fr" : "en" });
      await sendEmail({ to: email, subject: mail.subject, html: mail.html, bulk: true, kind: "birthday-treat" });
      sent += 1;
    } catch (err) {
      console.error("A birthday treat couldn't be sent:", err?.message || err);
      // Nothing went out: the code goes and the next sweep tries again, unless the address can never work.
      if (gift) await gift.remove();
      if (err?.permanent) continue;
      await doc.ref.set({ treatAt: had }, { merge: true }).catch(() => {});
      left = true;
    }
  }
  if (!left) {
    await marker.set({ day: today });
    await dropOldCodes(db, "birthday", now).catch(() => {});
  }
  return { sent };
}

/** Send test: the choices on screen, saved or not. */
function sampleValues(saved, { siteLink, sign, french = false, now = Date.now() }) {
  const choice = birthdayChoice(saved);
  return { ...birthdayValues(choice, "BDAY-7Q3FXB", lastDay(choice.days, now), sign(), french), customer_name: "Ada", button_url: siteLink("/") };
}

module.exports = { runBirthdayTreats, sampleValues, TREAT_GAP_DAYS, SEND_FROM_HOUR };
