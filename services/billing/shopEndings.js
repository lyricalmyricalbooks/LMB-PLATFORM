// Ending a shop's plan and settling a bill it can't pay, by hand (control room, 28 December 2026,
// docs/decisions/2026-12-28-control-room-runs-everything.md). Until then each of these meant opening Stripe.
//
//   endPlanForShop  at the end of the time it has paid for, or today. Today goes through the closing sweep's own door
//                   (closing.js closeNow), so the shop closes exactly as when its owner closes it: 90 days to come back
//   tryCardAgain    the card on file, once more, on a bill that is still open. Stripe refuses a bill already paid, so two
//                   presses can never charge twice
//   letBillGo       a bill that will never be paid is cancelled in Stripe: nothing is owed on it, and nothing more is tried
//
// Only the control room calls these (control-room/billCare.js), each after a plain yes. The bill has to be this shop's own:
// one Stripe customer can pay for several shops.
import { currentPaymentWay, payAsYouSellEnds, planEnding } from "./paymentWayState.js";

const BILL_ID = /^in_\w+$/;
/** Stripe's words for a decline, in ours. Anything else says only that it didn't go through. */
const DECLINED = {
  insufficient_funds: "There isn’t enough money on it.", expired_card: "The card has run out.", lost_card: "The card was reported lost.", stolen_card: "The card was reported stolen.",
};

/** The bank wants the owner to confirm the payment (3D Secure), however Stripe files it. */
const CONFIRM = new Set(["authentication_required", "invoice_payment_intent_requires_action"]);

/** What can be ended from here, and when, from the billing row. A plan with nothing paid ahead can only end today. */
export function endingsOf(row, { ended, nowMs }) {
  const way = currentPaymentWay(row, nowMs);
  // Paying as they sell runs with no plan in Stripe, so only the end of the month it sells in can be picked (billing.js
  // cancelPayAsYouSell); part-way through a change of how it pays, neither can.
  if (way === "payAsYouSell" || row.paymentWay === "payAsYouSell") return { period: way === "payAsYouSell" && row.paymentWay === "payAsYouSell" && !payAsYouSellEnds(row), today: false };
  return { period: ["active", "trialing"].includes(row.status) && !row.cancelAtPeriodEnd, today: !ended(row) };
}

/** `call`, `rowFor`, `sync`, `save`, `logChange`, `notify`, `cur`, `money` and `dateText` are billing.js's own; so are `cancel`, `endPlan`, `publishPlan` and `settleCredits`. */
export function createShopEndings({ call, rowFor, sync, save, logChange, notify, cur, money, dateText, ended, cancel, endPlan, publishPlan, settleCredits, BillingError, now }) {
  /** One bill, once it is known to be this shop's. */
  async function billOf(shopId, invoiceId) {
    if (typeof invoiceId !== "string" || !BILL_ID.test(invoiceId)) throw new BillingError(400, "Pick a bill.");
    const row = await rowFor(shopId);
    const invoice = await call("GET", `/v1/invoices/${invoiceId}`);
    const details = invoice?.parent?.subscription_details ?? invoice?.subscription_details ?? {};
    const on = invoice?.subscription ?? details.subscription;
    if (!invoice || (on !== row.subscriptionId && details.metadata?.lmb_shop_id !== shopId)) throw new BillingError(404, "That bill isn't this shop's.");
    const code = String(invoice.currency ?? cur(row)).toUpperCase();
    return { row, invoice, on, code, amount: money(invoice.amount_remaining ?? invoice.amount_due ?? invoice.total ?? 0, code) };
  }
  /**
   * The plan as Stripe has it after a bill changed: a shop paused for not paying opens again when that was all it owed.
   * Stripe has already done its part, so a read that fails here is left to Stripe's own event and the nightly look.
   */
  async function readAgain(shopId, row) {
    if (!row.subscriptionId) return row;
    try { return await sync(shopId, await call("GET", `/v1/subscriptions/${row.subscriptionId}`), "stripe-refreshed"); } catch (failure) {
      console.warn(`${shopId}'s plan couldn't be read again:`, failure?.message || failure);
      return row;
    }
  }

  return {
    async endPlanForShop(shopId, { when = "period", closeNow = null, stillOpen = false } = {}) {
      if (!["period", "today"].includes(when)) throw new BillingError(400, "Pick when it ends.");
      const row = await rowFor(shopId);
      const can = endingsOf(row, { ended, nowMs: now() });
      if (when === "today") {
        if (row.paymentWay === "payAsYouSell" || currentPaymentWay(row, now()) === "payAsYouSell") throw new BillingError(409, "This shop pays as it sells, so its plan can only end with the month.");
        // A plan that has ended with its shop not closed yet (a press cut short): this press finishes the closing.
        if (!can.today && !stillOpen) throw new BillingError(409, "This shop's plan has ended already.");
        if (!closeNow) throw new BillingError(503, "Ending a plan today isn't switched on here.");
        await closeNow(shopId);
        // Never said to be over while a card could still be charged.
        if (!ended(await rowFor(shopId))) { await endPlan({ shopId }); await publishPlan(shopId); }
        if (!ended(await rowFor(shopId))) throw new BillingError(502, "Stripe still has this plan running. Try again in a minute.");
        await logChange(shopId, "plan-ended-by-us", { when });
        return { when, endsAt: new Date(now()).toISOString() };
      }
      if (!can.period) throw new BillingError(409, ended(row) && row.paymentWay !== "payAsYouSell" ? "This shop's plan has ended already." : planEnding(row).cancelling ? "This shop's plan is already set to end." : "Nothing is paid ahead on this plan, so it can only end today.");
      const saved = await cancel({ shopId, byUs: true });
      return { when, endsAt: planEnding(saved).endsAt };
    },

    async tryCardAgain(shopId, { invoiceId } = {}) {
      const { row, invoice, on, amount, code } = await billOf(shopId, invoiceId);
      if (invoice.status === "paid") throw new BillingError(409, "That bill has been paid.");
      if (invoice.status !== "open") throw new BillingError(409, "Only a bill that is still waiting can be tried again.");
      // One Stripe customer can pay for several shops: without a card of its own, Stripe would take another shop's.
      if (!row.hasCard || !row.card?.id || on !== row.subscriptionId) throw new BillingError(409, "This shop has no card of its own for this bill, so there is nothing to try.");
      const say = (paid, why = null) => ({ invoiceId, paid, amount, ...(why ? { why } : {}) });
      let answer;
      try {
        // One try a minute for each card: a double press is one try, and a new card added since is really tried.
        answer = await call("POST", `/v1/invoices/${invoiceId}/pay`, { params: { payment_method: row.card.id }, idempotencyKey: `try-again-${invoiceId}-${row.card.id}-${Math.floor(now() / 60_000)}` });
      } catch (failure) {
        const confirm = CONFIRM.has(failure?.code) || CONFIRM.has(failure?.declineCode);
        if (!confirm && failure?.type !== "card_error" && failure?.statusCode !== 402) throw failure;
        await logChange(shopId, confirm ? "card-needs-confirming" : "card-declined-again", { invoiceId, number: invoice.number ?? "", code: failure.declineCode ?? failure.code ?? null });
        const why = confirm ? "The bank wants its owner to confirm it. They get the link by email." : DECLINED[failure.declineCode] ?? DECLINED[failure.code] ?? "The bank didn’t say why.";
        return say(false, row.backupCard && !confirm ? `${why} Its backup card may be tried next.` : why);
      }
      const paid = answer?.status === "paid";
      await logChange(shopId, paid ? "card-tried-again-paid" : "card-tried-again", { invoiceId, number: invoice.number ?? "", cents: invoice.amount_due ?? null, currency: code });
      // The payment problem is left to Stripe's own "paid" event, which clears it and tells the owner it worked.
      if (paid) await readAgain(shopId, row);
      return paid ? say(true) : say(false, "Stripe is still working on it. Look again in a few minutes.");
    },

    async letBillGo(shopId, { invoiceId } = {}) {
      const { row, invoice, amount, code } = await billOf(shopId, invoiceId);
      // A press that stopped half way finds the bill cancelled already, and does the rest: nothing below is done twice.
      const had = (row.letGoBills ?? []).includes(invoiceId);
      if (invoice.status === "void" && had) return { invoiceId, amount, already: true, access: row.access ?? null };
      if (!["open", "uncollectible", "void"].includes(invoice.status)) throw new BillingError(409, invoice.status === "paid" ? "That bill has been paid. You can send the money back instead." : "Only a bill that hasn't been paid can be cancelled.");
      if (row.status === "incomplete") throw new BillingError(409, "This is the bill that starts its plan again, so without it there is no plan. End its plan instead.");
      if (invoice.status !== "void") await call("POST", `/v1/invoices/${invoiceId}/void`, { idempotencyKey: `let-go-${invoiceId}-${Math.floor(now() / 60_000)}` });
      const saved = await readAgain(shopId, row);
      const monthly = ["active", "past_due", "trialing"].includes(saved.status) && !planEnding(saved).cancelling;
      await notify(shopId, "bill-let-go", { amount, billDate: dateText(new Date(invoice.created * 1000).toISOString()), number: invoice.number ?? "", nextBill: monthly }, `${shopId}/let-go/${invoiceId}`, null, invoiceId);
      await logChange(shopId, "bill-let-go", { invoiceId, number: invoice.number ?? "", cents: invoice.amount_remaining ?? invoice.amount_due ?? null, currency: code });
      // Free months that were on it are to come again; a late "failed" event about it is no longer news (billing.js paidAlready).
      const items = new Set((invoice.lines?.data ?? []).map((line) => line.invoice_item ?? line.parent?.invoice_item_details?.invoice_item).filter(Boolean));
      const { access } = await save(shopId, ({ letGoBills = [], paymentProblem: problem, feeCreditLines: lines, feeCreditTries }) => ({
        letGoBills: letGoBills.includes(invoiceId) ? letGoBills : [...letGoBills, invoiceId].slice(-24),
        ...(problem && (!problem.invoiceId || problem.invoiceId === invoiceId) ? { paymentProblem: null } : {}),
        ...((lines ?? []).some((line) => items.has(line.itemId)) ? { feeCreditLines: lines.filter((line) => !items.has(line.itemId)), feeCreditTries: feeCreditTries ?? lines.length } : {}),
      }), null);
      if (monthly) await settleCredits(shopId).catch((failure) => console.warn(`${shopId}'s free months wait for the nightly run:`, failure?.message || failure));
      return { invoiceId, amount, already: false, access: access ?? null };
    },
  };
}
