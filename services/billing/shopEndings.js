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
const BILL_ID = /^in_\w+$/;
/** Stripe's words for a decline, in ours. Anything else says only that it didn't go through. */
const DECLINED = {
  insufficient_funds: "There isn’t enough money on it.", expired_card: "The card has run out.", lost_card: "The card was reported lost.", stolen_card: "The card was reported stolen.",
  authentication_required: "The bank wants its owner to confirm the payment. They have the link in their email.",
};

/** `call`, `rowFor`, `sync`, `save`, `logChange`, `notify`, `cur`, `money` and `dateText` are billing.js's own; `cancel` is its cancel. */
export function createShopEndings({ call, rowFor, sync, save, logChange, notify, cur, money, dateText, ended, cancel, BillingError, now }) {
  /** One bill, once it is known to be this shop's. */
  async function billOf(shopId, invoiceId) {
    if (typeof invoiceId !== "string" || !BILL_ID.test(invoiceId)) throw new BillingError(400, "Pick a bill.");
    const row = await rowFor(shopId);
    const invoice = await call("GET", `/v1/invoices/${invoiceId}`);
    const details = invoice?.parent?.subscription_details ?? invoice?.subscription_details ?? {};
    const on = invoice?.subscription ?? details.subscription;
    if (!invoice || (on !== row.subscriptionId && details.metadata?.lmb_shop_id !== shopId)) throw new BillingError(404, "That bill isn't this shop's.");
    const code = String(invoice.currency ?? cur(row)).toUpperCase();
    return { row, invoice, code, amount: money(invoice.amount_remaining ?? invoice.amount_due ?? invoice.total ?? 0, code) };
  }
  /** The plan as Stripe has it after a bill changed: a shop paused for not paying opens again when that was all it owed. */
  async function readAgain(shopId, row) {
    if (!row.subscriptionId) return row;
    return sync(shopId, await call("GET", `/v1/subscriptions/${row.subscriptionId}`), "stripe-refreshed");
  }

  return {
    async endPlanForShop(shopId, { when = "period", closeNow = null } = {}) {
      if (!["period", "today"].includes(when)) throw new BillingError(400, "Pick when it ends.");
      const row = await rowFor(shopId);
      if (ended(row)) throw new BillingError(409, "This shop's plan has ended already.");
      if (when === "today") {
        if (!closeNow) throw new BillingError(503, "Ending a plan today isn't switched on here.");
        await closeNow(shopId);
        await logChange(shopId, "plan-ended-by-us", { when });
        return { when, endsAt: new Date(now()).toISOString() };
      }
      if (row.cancelAtPeriodEnd) throw new BillingError(409, "This shop's plan is already set to end.");
      const saved = await cancel({ shopId, byUs: true });
      const endsAt = saved.endsAt ?? saved.payAsYouSell?.until ?? (saved.status === "trialing" ? saved.trialEnd : saved.currentPeriodEnd) ?? null;
      return { when, endsAt };
    },

    async tryCardAgain(shopId, { invoiceId } = {}) {
      const { row, invoice, amount, code } = await billOf(shopId, invoiceId);
      if (invoice.status === "paid") throw new BillingError(409, "That bill has been paid.");
      if (invoice.status !== "open") throw new BillingError(409, "Only a bill that is still waiting can be tried again.");
      let answer;
      try {
        // One try a minute: a double press is one try, and a new card added since is really tried.
        answer = await call("POST", `/v1/invoices/${invoiceId}/pay`, { idempotencyKey: `try-again-${invoiceId}-${Math.floor(now() / 60_000)}` });
      } catch (failure) {
        if (failure?.type !== "card_error" && failure?.statusCode !== 402) throw failure;
        const why = DECLINED[failure.declineCode] ?? DECLINED[failure.code] ?? "The bank didn’t say why.";
        await logChange(shopId, "card-tried-again", { invoiceId, number: invoice.number ?? "", paid: false, code: failure.code ?? null });
        return { invoiceId, paid: false, amount, why };
      }
      const paid = answer?.status === "paid";
      await logChange(shopId, "card-tried-again", { invoiceId, number: invoice.number ?? "", paid, cents: invoice.amount_due ?? null, currency: code });
      if (paid) {
        const saved = await readAgain(shopId, row);
        if (saved.paymentProblem?.invoiceId === invoiceId) await save(shopId, { paymentProblem: null }, null);
      }
      return { invoiceId, paid, amount, ...(paid ? {} : { why: "Stripe is still working on it. Look again in a few minutes." }) };
    },

    async letBillGo(shopId, { invoiceId } = {}) {
      const { row, invoice, amount, code } = await billOf(shopId, invoiceId);
      if (invoice.status === "void") return { invoiceId, amount, already: true };
      if (!["open", "uncollectible"].includes(invoice.status)) throw new BillingError(409, invoice.status === "paid" ? "That bill has been paid. You can send the money back instead." : "Only a bill that hasn't been paid can be cancelled.");
      await call("POST", `/v1/invoices/${invoiceId}/void`, { idempotencyKey: `let-go-${invoiceId}` });
      const saved = await readAgain(shopId, row);
      if (saved.paymentProblem && (!saved.paymentProblem.invoiceId || saved.paymentProblem.invoiceId === invoiceId)) await save(shopId, { paymentProblem: null }, null);
      await logChange(shopId, "bill-let-go", { invoiceId, number: invoice.number ?? "", cents: invoice.amount_remaining ?? invoice.amount_due ?? null, currency: code });
      await notify(shopId, "bill-let-go", { amount, billDate: dateText(new Date(invoice.created * 1000).toISOString()), number: invoice.number ?? "" }, `${shopId}/let-go/${invoiceId}`);
      return { invoiceId, amount, already: false, access: saved.access ?? null };
    },
  };
}
