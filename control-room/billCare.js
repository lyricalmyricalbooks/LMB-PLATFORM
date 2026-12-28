// Looking after one shop's bill (control room, 26 December 2026): a longer free trial, free months, money back on a bill,
// keeping a plan its owner had cancelled, ending a plan, trying a card again and cancelling a bill nobody will pay. Only the owner and people with the money role; each asks once on the page,
// is written in the shop's own log by billing, and in the room's history here. The work itself is billing's
// (services/billing/shopFavours.js and shopEndings.js).
//
//   POST /api/control/bill-care             { shopId }                    -> what can be done now
//   POST /api/control/bill-care/trial       { shopId, days }
//   POST /api/control/bill-care/free-months { shopId, months }
//   POST /api/control/bill-care/money-back  { shopId, invoiceId, cents? } (left out: all that is left of the bill)
//   POST /api/control/bill-care/keep        { shopId }
//   POST /api/control/bill-care/end         { shopId, when }              "period" (the time it has paid for) or "today"
//   POST /api/control/bill-care/try-card    { shopId, invoiceId }
//   POST /api/control/bill-care/let-go      { shopId, invoiceId }
import { ControlError, adminOf, requireRole } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { BillingError } from "../services/billing/billing.js";
import { cancelEndsAt } from "../services/billing/paymentWayState.js";
import { endingsOf } from "../services/billing/shopEndings.js";
import { creditLeft } from "../services/billing/shopReferrals.js";

const MONEY_ROLES = ["super-admin", "billing"];
const DAY = 86_400_000;
const ended = (row) => ["canceled", "incomplete_expired"].includes(row.status);
/** Its plan is over and the shop hasn't been closed yet: the nightly look does it, or a press here. */
const notClosed = (shop) => !["closed", "deleted"].includes(shop?.closing?.stage);

export function createBillCare({ admins, registry, billing, subscriptions, closing = null, activity = null, now = () => new Date() }) {
  async function shopOr404(shopId) {
    const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
    if (!row) throw new ControlError(404, "There's no shop with that id.");
    return row;
  }
  async function press(claims, shopId, what, work) {
    const { email: by } = requireRole(claims, admins, MONEY_ROLES, now().getTime());
    await shopOr404(shopId);
    let done;
    try {
      done = await work();
    } catch (failure) {
      // Billing's own words are for people; anything else is Stripe being away.
      if (failure instanceof BillingError) throw new ControlError(failure.status, failure.message);
      if (failure?.type === "api_connection_error" || (failure?.statusCode ?? 0) >= 500) throw new ControlError(502, "Stripe didn’t answer, so it may or may not have gone through. Look at its bills before you press again.");
      throw new ControlError(502, `Stripe didn't take that: ${failure?.message ?? "no reason given"}`);
    }
    const at = now().toISOString();
    if (activity) await activity.record(activityEntry({ at, by, what, shopId, detail: { by, ...done } }));
    return { shopId, ...done };
  }

  return {
    /** What this shop's plan allows right now, so the page only shows what would work. */
    async read(claims, { shopId } = {}) {
      adminOf(claims, admins, now().getTime());
      const shop = await shopOr404(shopId);
      const row = await subscriptions.get(shopId);
      if (!row?.subscriptionId) return { shopId, plan: false };
      const open = ["trialing", "active", "past_due"].includes(row.status);
      const ends = endingsOf(row, { ended, nowMs: now().getTime() });
      const pays = row.paymentWay !== "payAsYouSell";
      const daysLeft = row.status === "trialing" && row.trialEnd ? Math.max(0, Math.ceil((Date.parse(row.trialEnd) - now().getTime()) / DAY)) : null;
      const given = (row.feeCredits ?? []).filter((credit) => credit.kind === "gift").reduce((sum, credit) => sum + (credit.months ?? 0), 0);
      return {
        shopId, plan: true, trialEnd: row.status === "trialing" ? row.trialEnd : null, daysLeft,
        canTrial: row.status === "trialing" && !row.cancelAtPeriodEnd, canMonths: open && pays && !row.cancelAtPeriodEnd, canKeep: open && pays && row.cancelAtPeriodEnd === true,
        leavesOn: row.cancelAtPeriodEnd ? row.endsAt ?? (row.status === "trialing" ? row.trialEnd : row.currentPeriodEnd) ?? null : null,
        // `closedByUs`: closed from this room (closure.js), which stops its sales and never its plan.
        canEnd: ends.period, canEndToday: (ends.today || (pays && ended(row) && notClosed(shop))) && Boolean(closing), closedByUs: Boolean(shop.closure), endsByUs: row.endsByUs === true, planOver: ended(row),
        card: row.hasCard === true, backup: Boolean(row.backupCard),
        paidUntil: cancelEndsAt(row, now().getTime()),
        freeCents: creditLeft(row), currency: row.currency ?? "CAD", given,
      };
    },
    trial: (claims, { shopId, days } = {}) => press(claims, shopId, "trial-longer", () => billing.extendTrial(shopId, days)),
    freeMonths: (claims, { shopId, months } = {}) => press(claims, shopId, "free-months-given", () => billing.giveMonths(shopId, months)),
    moneyBack: (claims, { shopId, invoiceId, cents = null } = {}) => press(claims, shopId, "money-back", () => billing.refundBill(shopId, { invoiceId, cents })),
    keep: (claims, { shopId } = {}) => press(claims, shopId, "plan-kept", async () => { await billing.keep({ shopId }); return { kept: true }; }),
    end: (claims, { shopId, when = "period" } = {}) => press(claims, shopId, "plan-ended", async () => billing.endPlanForShop(shopId, { when, closeNow: closing ? (id) => closing.closeNow(id) : null, stillOpen: notClosed(await registry.getShop(shopId)) })),
    tryCard: (claims, { shopId, invoiceId } = {}) => press(claims, shopId, "card-tried-again", () => billing.tryCardAgain(shopId, { invoiceId })),
    letGo: (claims, { shopId, invoiceId } = {}) => press(claims, shopId, "bill-let-go", () => billing.letBillGo(shopId, { invoiceId })),
  };
}

export function billCareRoutes(care) {
  const post = (path, name) => [`POST /api/control/bill-care${path}`, (claims, request) => care[name](claims, request.body && typeof request.body === "object" ? request.body : {})];
  return Object.fromEntries([post("", "read"), post("/trial", "trial"), post("/free-months", "freeMonths"), post("/money-back", "moneyBack"), post("/keep", "keep"), post("/end", "end"), post("/try-card", "tryCard"), post("/let-go", "letGo")]);
}
