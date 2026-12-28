// Looking after one shop's bill by hand (control room, 26 December 2026, docs/decisions/2026-12-26-run-the-platform.md):
// a longer free trial, free months, and money back on a bill it has paid. Only the control room calls these
// (control-room/billCare.js), each after a plain yes.
//
//   extendTrial   moves the trial's end in Stripe. Nothing is charged until the new day
//   giveMonths    the plan's fee free for some months, through the free months Refer a shop already puts on bills
//                 (shopReferrals.js): the running cost is still billed, one free month a bill
//   refundBill    a Stripe credit note on a paid bill, sent back to the card. Stripe splits the tax by itself when it is
//                 given the total (docs.stripe.com/tax/invoicing/refunds)
//
// A press of a button sent twice does its work once: each Stripe call's key is made from where things stood before it.
const DAY = 86_400_000;

/** How far ahead a trial can be moved, from today, and the most free months in one go. */
export const MOST_TRIAL_DAYS = 90;
export const MOST_FREE_MONTHS = 12;

/** What can still be sent back from a bill, in cents: what was paid less what went back already. */
export function refundable(invoice) {
  if (invoice?.status !== "paid") return 0;
  return Math.max(0, (invoice.amount_paid ?? 0) - (invoice.post_payment_credit_notes_amount ?? 0));
}

const wholeNumber = (value, least, most) => Number.isInteger(value) && value >= least && value <= most;

/** `call`, `rowFor`, `save`, `sync`, `logChange`, `notify`, `ownPrice`, `cur`, `money` and `dateText` are billing.js's own. */
export function createShopFavours({ call, rowFor, sync, save, subscriptions, customers, logChange, notify, ownPrice, cur, money, dateText, refer, ended, paysAsTheySell, BillingError, settings, now }) {
  return {
    async extendTrial(shopId, days) {
      if (!wholeNumber(days, 1, MOST_TRIAL_DAYS)) throw new BillingError(400, `Pick from 1 to ${MOST_TRIAL_DAYS} days.`);
      const row = await rowFor(shopId);
      if (row.status !== "trialing" || !row.trialEnd) throw new BillingError(409, "This shop isn't on its free trial, so there is no trial to make longer.");
      if (row.cancelAtPeriodEnd) throw new BillingError(409, "This shop is leaving when its trial ends. Keep its plan first.");
      const until = Math.max(Date.parse(row.trialEnd), now()) + days * DAY;
      if (until > now() + MOST_TRIAL_DAYS * DAY) throw new BillingError(409, `A trial can end at most ${MOST_TRIAL_DAYS} days from today.`);
      const seconds = Math.floor(until / 1000);
      const sub = await call("POST", `/v1/subscriptions/${row.subscriptionId}`, {
        params: { trial_end: seconds, proration_behavior: "none" },
        idempotencyKey: `trial-longer-${row.subscriptionId}-${seconds}`,
      });
      const saved = await sync(shopId, sub, null);
      await logChange(shopId, "trial-longer", { days, from: row.trialEnd, until: saved.trialEnd });
      await notify(shopId, "trial-longer", { days, date: dateText(saved.trialEnd), hasCard: saved.hasCard }, `${shopId}/trial-longer/${seconds}`);
      return { trialEnd: saved.trialEnd, days };
    },

    /**
     * The bill now belongs to somebody else's account (accounts/moveAccount.js): who may see it, where it is sent, and the
     * address on the next one. The card, the plan and the dates stay. A bill sent elsewhere on purpose keeps going there.
     */
    async moveOwner(shopId, { from, to, accountId, fromAccountId = null }) {
      const row = await subscriptions.get(shopId);
      if (!row || (row.accountId === accountId && row.billingEmail !== from)) return { moved: false };
      const holder = row.accountId ? await customers.get(row.accountId) : null;
      // Somebody else pays this bill: it stays theirs, and so does their card.
      const theirBill = fromAccountId ? row.accountId === fromAccountId : String(holder?.email ?? "").toLowerCase() === from;
      if (row.accountId !== accountId && row.accountId && !theirBill) return { moved: false };
      if (holder?.customerId && holder.customerId === row.customerId) {
        await call("POST", `/v1/customers/${row.customerId}`, { params: { email: to }, idempotencyKey: `owner-moved-${row.customerId}-${to}` });
        const theirs = await customers.get(accountId);
        // One free trial a person: a new address doesn't earn another.
        if (!theirs?.customerId) await customers.set(accountId, { ...holder, email: to });
        else if (holder.trialUsedAt && !theirs.trialUsedAt) await customers.set(accountId, { ...theirs, trialUsedAt: holder.trialUsedAt });
      }
      await save(shopId, { accountId, ...(String(row.billingEmail ?? "").toLowerCase() === from ? { billingEmail: to } : {}) });
      await logChange(shopId, "bill-moved", { from, to });
      return { moved: true };
    },

    /**
     * The old account lets go of the card once no shop on it is left: anyone who gets into the old address later, and
     * starts a shop there, starts with a card of their own. That it had its free trial stays.
     */
    async letGoOfCard(accountId) {
      const holder = accountId ? await customers.get(accountId) : null;
      if (!holder?.customerId || (await subscriptions.list()).some((row) => row.accountId === accountId && !ended(row))) return { letGo: false };
      const { email = "", name = "", trialUsedAt = null } = holder;
      await customers.set(accountId, { email, name, customerId: null, cardLetGoAt: new Date(now()).toISOString(), ...(trialUsedAt ? { trialUsedAt } : {}) });
      return { letGo: true };
    },

    async giveMonths(shopId, months) {
      if (!wholeNumber(months, 1, MOST_FREE_MONTHS)) throw new BillingError(400, `Pick from 1 to ${MOST_FREE_MONTHS} months.`);
      const row = await rowFor(shopId);
      if (ended(row)) throw new BillingError(409, "This shop's plan has ended, so there is no bill to make free.");
      if (paysAsTheySell(row)) throw new BillingError(409, "This shop pays as it sells, so it has no monthly fee to make free.");
      if (row.cancelAtPeriodEnd) throw new BillingError(409, "This shop is leaving at the end of its month, so it has no more bills to make free.");
      const before = (row.feeCredits ?? []).filter((credit) => credit.kind === "gift").length;
      const cents = ownPrice(row).amount * months;
      const id = `gift-${before + 1}`;
      await refer.give(shopId, { id, kind: "gift", cents, months, name: settings.platformName });
      await refer.settle(shopId);
      await notify(shopId, "free-months", { months, worth: money(cents, cur(row)), trialing: row.status === "trialing" }, `${shopId}/free-months/${id}`);
      return { months, cents, currency: cur(row), worth: money(cents, cur(row)) };
    },

    /** `cents` left out sends back everything that is left of the bill. */
    async refundBill(shopId, { invoiceId, cents = null } = {}) {
      if (typeof invoiceId !== "string" || !/^in_\w+$/.test(invoiceId)) throw new BillingError(400, "Pick a bill.");
      const row = await rowFor(shopId);
      const invoice = await call("GET", `/v1/invoices/${invoiceId}`);
      const details = invoice?.parent?.subscription_details ?? invoice?.subscription_details ?? {};
      const on = invoice?.subscription ?? details.subscription;
      // One Stripe customer can pay for several shops: the bill has to be this one's.
      if (!invoice || (on !== row.subscriptionId && details.metadata?.lmb_shop_id !== shopId)) throw new BillingError(404, "That bill isn't this shop's.");
      const left = refundable(invoice);
      const code = String(invoice.currency ?? cur(row)).toUpperCase();
      if (!left) throw new BillingError(409, invoice.status === "paid" ? "All of that bill has already gone back." : "Only a bill that has been paid can be sent back.");
      const amount = cents ?? left;
      if (!wholeNumber(amount, 1, left)) throw new BillingError(400, `The most that can go back on this bill is ${money(left, code)}.`);
      const note = await call("POST", "/v1/credit_notes", {
        // Colophon's own email says it in plain words, so Stripe's isn't sent as well.
        params: { invoice: invoiceId, amount, refund_amount: amount, email_type: "none", metadata: { lmb_shop_id: shopId, lmb_kind: "money-back" } },
        idempotencyKey: `money-back-${invoiceId}-${left}-${amount}`,
      });
      const text = money(amount, code);
      await logChange(shopId, "money-back", { invoiceId, number: invoice.number ?? "", cents: amount, currency: code, creditNote: note.id });
      await notify(shopId, "money-back", { amount: text, whole: amount === left && left === (invoice.amount_paid ?? 0), billDate: dateText(new Date(invoice.created * 1000).toISOString()), number: invoice.number ?? "" }, `${shopId}/money-back/${note.id}`);
      return { invoiceId, cents: amount, amount: text, leftCents: left - amount, currency: code };
    },
  };
}
