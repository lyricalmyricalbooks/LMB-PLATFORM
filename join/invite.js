// "Fern & Kiln invited you" (Refer a shop, 24 December 2026): someone who opened a shop's invite link (/from/<shopId>, which
// lands on /join/?from=<shopId>). The invite is kept on this device for 60 days, as people often look first and sign up
// later. The server decides whether it counts (services/billing/shopReferrals.js); nothing here can stop a sign-up.
const KEEP = "colophon-from";
const KEEP_MS = 60 * 86_400_000;
const SHOP_ID = /^[a-z][a-z0-9-]{2,62}$/;

/** The shop whose link was opened, now or in the last 60 days, or "". */
export function invitedFrom(search, storage, now = Date.now()) {
  const asked = new URLSearchParams(search).get("from") ?? "";
  if (SHOP_ID.test(asked)) {
    try { storage.setItem(KEEP, JSON.stringify({ from: asked, at: now })); } catch { /* storage is off: it holds for this page */ }
    return asked;
  }
  try {
    const kept = JSON.parse(storage.getItem(KEEP) || "null");
    return SHOP_ID.test(kept?.from ?? "") && now - kept.at < KEEP_MS ? kept.from : "";
  } catch { return ""; }
}
export function forgetInvite(storage) {
  try { storage.removeItem(KEEP); } catch { /* storage is off */ }
}

/** An amount as this page says it: "CA$5", or "5 $ CA" in French. */
export function amountWords(cents, currency, french) {
  const digits = cents % 100 ? 2 : 0;
  const number = (cents / 100).toLocaleString(french ? "fr-CA" : "en-CA", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const land = currency === "USD" ? ["US", "US"] : ["CA", "CA"];
  return french ? `${number}\u00a0$\u00a0${land[1]}` : `${land[0]}$${number}`;
}

/** The line under "Start your shop": the trial, then what the invite adds. `feeCents` is that country's monthly fee. */
export function inviteWords({ offer, days, feeCents, currency, french }) {
  const t = (en, fr) => (french ? fr : en);
  const fee = feeCents > 0 ? amountWords(feeCents, currency, french) : "";
  const trial = t(`Free for ${days} days, no card needed.`, `Gratuit pendant ${days} jours, sans carte.`);
  if (offer.cents > 0) {
    const off = amountWords(offer.cents, currency, french);
    return `${trial} ${t(`If you stay, ${off} comes off your monthly fee too.`, `Si vous restez, ${off} seront aussi déduits de vos frais mensuels.`)}`;
  }
  if (offer.months > 1) return `${trial} ${t(`If you stay, the ${fee ? `${fee} ` : ""}fee is free for your first ${offer.months} months too.`, `Si vous restez, les frais${fee ? ` de ${fee}` : ""} sont aussi gratuits pendant vos ${offer.months} premiers mois.`)}`;
  return `${trial} ${t(`If you stay, your first month's ${fee ? `${fee} ` : ""}fee is free too.`, `Si vous restez, les frais${fee ? ` de ${fee}` : ""} de votre premier mois sont aussi gratuits.`)}`;
}

/** The pill above a first screen's title: who invited them. */
export function drawInvited(doc, name, french) {
  for (const view of ["view-in", "view-closed"]) {
    const title = doc.querySelector(`#${view} h1`);
    if (!title || title.previousElementSibling?.classList.contains("invited")) continue;
    const pill = Object.assign(doc.createElement("p"), { className: "invited" });
    const mark = Object.assign(doc.createElement("i"), { textContent: [...name][0]?.toUpperCase() ?? "" });
    mark.setAttribute("aria-hidden", "true");
    pill.append(mark, Object.assign(doc.createElement("span"), { textContent: french ? `${name} vous invite` : `${name} invited you` }));
    title.before(pill);
  }
  const note = doc.getElementById("invite-note");
  note.textContent = french ? `${name} verra le nom de votre boutique, les dates de votre essai et si vous restez.` : `${name} will see your shop's name, your trial dates and whether you stay.`;
}
