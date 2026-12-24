// Which reminder about a cart left at checkout is due (Marketing › Bring people back › Left in the cart). Pure.
// The first is on unless switched off; the second and last are off until the owner turns them on, so a shop that never
// touched the page sends one reminder an hour after someone leaves, as it always did. Waits: shared/cartReminders.ts.
const { CART_REMINDERS, CART_GAP_HOURS, cartReminderOn, cartWaitHours } = require("./shared/cartReminders");

const HOUR_MS = 60 * 60 * 1000;
const MAX_CART_AGE_MS = 7 * 24 * HOUR_MS;
const MIN_GAP_BETWEEN_STEPS_MS = CART_GAP_HOURS * HOUR_MS;

/** The last reminder this cart had, 0 for none. */
const stepSent = (cart) => Math.max(0, Math.floor(Number(cart?.recoveryStepSent || (cart?.notified ? 1 : 0)) || 0));

/** Whether any reminder is on. `settings` is the whole of settings/notifications. */
const anyReminderOn = (settings) => CART_REMINDERS.some((r) => cartReminderOn(r.id, settings?.[r.id]));

/** The reminder due for this cart now, `{ step, template }`, or null. */
function nextRecoveryStep(cart, settings = {}, nowMs = Date.now()) {
  // A cart whose address has had its reminders already is left alone for good.
  if (!cart || cart.recovered === true || cart.notifySkipped) return null;
  const leftAt = Date.parse(cart.updatedAt || cart.createdAt || "");
  const ageMs = nowMs - leftAt;
  if (!(ageMs >= 0) || ageMs > MAX_CART_AGE_MS) return null;
  const sent = stepSent(cart);
  const next = CART_REMINDERS.find((r) => r.step > sent && cartReminderOn(r.id, settings?.[r.id]));
  if (!next || ageMs < cartWaitHours(next.id, settings[next.id]) * HOUR_MS) return null;
  if (sent && nowMs - Date.parse(cart.notifiedAt || "") < MIN_GAP_BETWEEN_STEPS_MS) return null;
  return { step: next.step, template: next.id };
}

module.exports = { nextRecoveryStep, stepSent, anyReminderOn, HOUR_MS, MIN_GAP_BETWEEN_STEPS_MS, MAX_CART_AGE_MS };
