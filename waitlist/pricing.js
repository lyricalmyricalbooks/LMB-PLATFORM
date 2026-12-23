// What the public pages do with the platform's plans answer (`GET /api/plans`, signup/api.js): the prices as words and
// bars, whether sign-up is open, closed or paused, and the founding offer. The pages are built with the default prices
// (site/pages/index.js), so nothing here runs without an answer. Plain ES module with no imports, so a page loads it as
// is. Words here are customer-facing: never a rival.

const EXAMPLES = Object.freeze(["quiet", "typical", "busy"]);
const cents = (value) => Number.isSafeInteger(value) && value >= 0;

/** Asks the platform for its plans. Any failure is null: the page stays as it was built. */
export async function loadPlans({ fetch, url }) {
  if (!url) return null;
  try {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    const answer = response.ok ? await response.json() : null;
    return answer && answer.ok !== false && typeof answer.signupOpen === "boolean" ? answer : null;
  } catch {
    return null;
  }
}

/** "open", "closed" (the waitlist) or "paused" (details can be saved, no shop is made yet), for this kind of shop. */
export function statusOf(plans, kind = "") {
  if (plans.signupOpen !== true || (kind === "services" && plans.servicesOpen === false)) return "closed";
  return plans.openingAvailable === false ? "paused" : "open";
}

/** 753 -> "$7.53" or "7,53 $"; 500 -> "$5". */
export function money(amount, french, whole = true) {
  const text = (amount / 100).toFixed(whole && amount % 100 === 0 ? 0 : 2);
  return french ? `${text.replace(".", ",")}\u00a0$` : `$${text}`;
}

const centsOf = (text) => { const n = Math.round(Number(String(text ?? "").replace(/[^\d.]/g, "")) * 100); return text && cents(n) ? n : null; };

/**
 * Every amount a page shows, from the answer: `words` by the name in data-price, and `shares` (0 to 1 of the tallest
 * bar) by the name in data-bar. Only the known example shops go through.
 */
export function amounts(plans, french = false) {
  const words = {};
  const shares = {};
  const fee = centsOf(plans.usage?.feeText);
  if (fee === null) return { words, shares };
  Object.assign(words, { fee: money(fee, french), "fee-cents": money(fee, french, false) });
  const alert = centsOf(plans.usage.alertText);
  if (alert) words.alert = money(alert, french);
  const examples = (Array.isArray(plans.usage.examples) ? plans.usage.examples : []).filter((e) => EXAMPLES.includes(e?.id) && cents(e.runningCents));
  const most = Math.max(1, ...examples.map((e) => e.runningCents + fee));
  for (const { id, runningCents } of examples) {
    words[`${id}-running`] = money(runningCents, french, false);
    words[`${id}-total`] = money(runningCents + fee, french, false);
    shares[`${id}-running`] = (runningCents / most).toFixed(3);
    shares[`${id}-fee`] = (fee / most).toFixed(3);
  }
  return { words, shares };
}

/** The founding offer in one sentence, or "" when it isn't on. */
export function foundingText(plans, french = false) {
  const [fee, founding] = [centsOf(plans.usage?.feeText), centsOf(plans.usage?.foundingFeeText)];
  const offer = plans.foundingOffer;
  if (fee === null || founding === null || !(offer?.percentOff > 0)) return "";
  const count = Number.isInteger(offer.presses) && offer.presses > 0 ? offer.presses : 0;
  return french
    ? `Les ${count || "premières"}${count ? " premières" : ""} boutiques paient ${money(founding, true)} au lieu de ${money(fee, true)}, tant qu’elles restent.`
    : `The first ${count ? `${count} shops` : "shops"} pay ${money(founding)} instead of ${money(fee)}, for as long as they stay.`;
}
