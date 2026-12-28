// Refer a shop (24 December 2026, docs/decisions/2026-12-24-refer-a-shop.md): one shop invites another, and when the new
// one starts paying each gets a month's fee free. The running cost is still billed, so the platform gives up its own fee
// and nothing else.
//
// How a free month reaches a bill: each shop's billing row keeps what it was given (`feeCredits`) and what already went
// on its bills (`feeCreditLines`). One line at a time goes on the plan's next Stripe bill as a negative invoice item,
// never more than that shop's own fee, so a bill can't go below its running cost. What is left waits for the bill after.
// A coupon would be simpler, but a "once" coupon is used up by the first invoice, which for a trial is an empty one.
//
//   welcome  the new shop's, given when its free trial starts, so its first real bill has no fee
//   reward   the inviting shop's, given once the new shop has paid a bill with money on it. That bill can come a month
//            after the trial, because the first one may be nothing at all: a shop that never pays never earns anything
//
// Everything can run twice: a credit has an id made from the other shop, a line is looked for in Stripe before another is
// made, and the daily sweep (billing.js sweepOne) finishes whatever a hiccup left.
import { SHOP_ID, settleOffer } from "./referralOffer.js";

const DAY = 86_400_000;
const YEAR = 365 * DAY;
const KIND = "free-month";

const sum = (list, key) => (list ?? []).reduce((total, one) => total + (one[key] ?? 0), 0);
/** What of a shop's free months hasn't gone on a bill yet, in cents. */
export const creditLeft = (row) => Math.max(0, sum(row?.feeCredits, "cents") - sum(row?.feeCreditLines, "cents"));

/** The credit the next line comes from: the oldest one not used up. */
function nextCredit(row) {
  let used = sum(row.feeCreditLines, "cents");
  for (const credit of row.feeCredits ?? []) {
    if (used < credit.cents) return credit;
    used -= credit.cents;
  }
  return null;
}

/** The platform's own fee inside a paid bill: every line that isn't a cost passed on (running cost, bank feed, texts, shop helper). */
export function feeInBill(invoice) {
  const passedOn = new Set(["running-cost", "bank-feed", "texts", "helper"]);
  return Math.max(0, (invoice?.lines?.data ?? []).filter((line) => !passedOn.has(line.metadata?.lmb_kind)).reduce((total, line) => total + (line.amount ?? 0), 0));
}

/**
 * `call`, `save`, `logChange`, `ownPrice`, `cur` and `money` are billing.js's own. `presses` (optional) is the front
 * door's records, for a friend who opened the invite and hasn't started a plan; `paysAsTheySell(row)` and `ended(row)`
 * say which plans have no monthly bill.
 */
export function createShopReferrals({ call, save, logChange, ownPrice, cur, money, subscriptions, registry, settings, tax, live, presses = null, ended, paysAsTheySell, upcomingBill, now }) {
  const at = () => new Date(now()).toISOString();

  /** The offer as the control room has it now; the environment's when it can't be read. */
  async function offerNow() {
    let current = null;
    try { current = live ? (await live()).referrals : null; } catch { current = null; }
    return settleOffer({ ...settings.referrals, ...(current ?? {}) });
  }
  /** Whether shops can invite now (What shops get › Features). Off: no new invites; what was already earned still goes on. */
  async function openNow() {
    try { return (live ? (await live()).referrals : settings.referrals)?.on !== false; } catch { return settings.referrals?.on !== false; }
  }
  /** What one shop is given, in its own currency: its own fee once or twice, or the set amount. */
  const worth = (offer, row) => (offer.cents > 0 ? offer.cents : ownPrice(row).amount * offer.months);

  /** A shop that can invite: made, open for business and not on its way out. */
  async function inviter(shopId) {
    if (typeof shopId !== "string" || !SHOP_ID.test(shopId)) return null;
    const shop = await registry.getShop(shopId);
    if (!shop || shop.status !== "live" || shop.closing?.stage || shop.billing?.access === "closed") return null;
    return shop;
  }

  /** One more line on the row as it is when it's saved; a line already there (two sweeps at once) isn't added twice. */
  const addLine = (line) => (saved) => ((saved.feeCreditLines ?? []).some((one) => one.itemId === line.itemId) ? null : {
    feeCreditLines: [...(saved.feeCreditLines ?? []), line],
    // Counts every line ever made, once a cancelled bill has given one back (shopEndings.js).
    ...(saved.feeCreditTries ? { feeCreditTries: saved.feeCreditTries + 1 } : {}),
  });

  /** Puts the next free month on the shop's next bill, when there is one to put and nothing of ours is waiting already. */
  async function placeNext(shopId) {
    let row = await subscriptions.get(shopId);
    // Nothing left to give; a line placed lately is still looked at, in case its plan ended before its bill.
    const lately = new Date(now() - 45 * DAY).toISOString();
    if (!row?.subscriptionId || (!creditLeft(row) && !(row.feeCreditLines ?? []).some((line) => line.at >= lately))) return false;
    // No bill with a fee on it is coming: the free month waits until one is.
    if (ended(row) || row.testShop === true || paysAsTheySell(row) || row.seasonPause || row.cancelAtPeriodEnd) return false;
    const list = await call("GET", "/v1/invoiceitems", { params: { customer: row.customerId, pending: true, limit: 100 } });
    const waiting = (list?.data ?? []).filter((item) => item.metadata?.lmb_kind === KIND && item.metadata?.lmb_shop_id === shopId);
    let here = false;
    for (const item of waiting) {
      const on = typeof item.subscription === "string" ? item.subscription : item.subscription?.id;
      const known = (row.feeCreditLines ?? []).some((line) => line.itemId === item.id);
      if (on === row.subscriptionId) {
        here = true;
        // A line made on an earlier run whose record didn't save.
        if (!known) row = await save(shopId, addLine({ itemId: item.id, cents: -item.amount, at: at() }), null);
        continue;
      }
      // It was waiting for a plan that ended before its next bill: taken back, and given again on this one.
      await call("DELETE", `/v1/invoiceitems/${item.id}`);
      if (known) row = await save(shopId, (saved) => ({ feeCreditLines: (saved.feeCreditLines ?? []).filter((line) => line.itemId !== item.id) }), null);
    }
    const cents = Math.min(creditLeft(row), ownPrice(row).amount);
    if (here || cents <= 0) return false;
    const credit = nextCredit(row);
    // Counts every line ever made, so one that a cancelled bill gave back isn't mistaken for the next (shopEndings.js).
    const number = Math.max((row.feeCreditLines ?? []).length, row.feeCreditTries ?? 0) + 1;
    const item = await call("POST", "/v1/invoiceitems", {
      params: {
        customer: row.customerId, subscription: row.subscriptionId, amount: -cents, currency: cur(row).toLowerCase(),
        description: `Free month, ${credit.name} / Mois gratuit, ${credit.name}`, discountable: false,
        // Taxed like the fee it takes off, so the tax goes down with it.
        ...(tax ? { tax_behavior: "exclusive", tax_code: settings.taxCode } : {}),
        metadata: { lmb_shop_id: shopId, lmb_kind: KIND, lmb_credit: credit.id },
      },
      idempotencyKey: `free-month-${shopId}-${row.subscriptionId}-${number}`,
    });
    await save(shopId, addLine({ itemId: item.id, cents, at: at() }), null);
    await logChange(shopId, "free-month-on-bill", { cents, name: credit.name });
    return true;
  }

  async function give(shopId, credit) {
    const row = await subscriptions.get(shopId);
    if (!row || (row.feeCredits ?? []).some((one) => one.id === credit.id)) return;
    let given = false;
    await save(shopId, (saved) => {
      given = !(saved.feeCredits ?? []).some((one) => one.id === credit.id);
      return given ? { feeCredits: [...(saved.feeCredits ?? []), { ...credit, at: at() }] } : null;
    }, null);
    if (!given) return;
    await logChange(shopId, "free-month-given", { kind: credit.kind, cents: credit.cents, name: credit.name, ...(credit.months ? { months: credit.months } : {}) });
  }

  /** The shop that invited this one is rewarded, once, for a friend who has really paid. */
  async function reward(row) {
    const from = row.referredBy;
    if (!from?.shopId || !row.paidOnce || row.testShop === true) return;
    let settled = from.reward;
    if (!settled) {
      // What was promised when the friend joined; only the most in a year is today's.
      const current = await offerNow();
      const offer = { ...settleOffer(from.offer ?? current), yearlyCap: current.yearlyCap };
      const owner = await subscriptions.get(from.shopId);
      const shop = await registry.getShop(from.shopId);
      let why = null;
      if (!owner?.subscriptionId || ended(owner) || owner.testShop === true || !shop || shop.testShop === true || shop.closing?.stage) why = "gone";
      const since = new Date(now() - YEAR).toISOString();
      const months = offer.cents > 0 ? 1 : offer.months;
      const earned = sum((owner?.feeCredits ?? []).filter((credit) => credit.kind === "reward" && credit.at >= since), "months");
      if (!why && earned + months > offer.yearlyCap) why = "most";
      settled = { at: at(), cents: why ? 0 : worth(offer, owner), months: why ? 0 : months, currency: owner ? cur(owner) : cur(row), ...(why ? { why } : {}) };
      // Kept on the friend first: if giving it fails, tomorrow's sweep gives exactly this, not another.
      // The one kept is the one given: another run may have settled it a moment before.
      const saved = await save(row.shopId, ({ referredBy }) => (!referredBy || referredBy.reward ? null : { referredBy: { ...referredBy, reward: settled } }), null);
      settled = saved?.referredBy?.reward ?? settled;
    }
    if (settled.cents > 0) await give(from.shopId, { id: `reward-${row.shopId}`, kind: "reward", cents: settled.cents, months: settled.months, name: row.pressName || row.shopId });
  }

  /** One invited shop, as the shop that invited it sees it. */
  function friend(row) {
    const { reward: got, at: invitedAt } = row.referredBy;
    const base = { name: row.pressName || row.shopId, invitedAt };
    if (got) return { ...base, step: 3, state: got.why === "most" ? "most" : got.cents > 0 ? "paid" : "paid-only" };
    if (ended(row)) return { ...base, step: 1, state: "left" };
    if (row.status === "trialing") return { ...base, step: 2, state: "trial", until: row.trialEnd };
    if (row.status === "active") return { ...base, step: 2, state: "first-month" };
    return { ...base, step: 2, state: "waiting" };
  }

  const invitedBy = async (shopId) => (await subscriptions.list()).filter((row) => row.referredBy?.shopId === shopId);

  return {
    offerNow,
    /** One more credit on a shop's record, once per id (shopFavours.js gives months by hand). */
    give,

    /**
     * What a new plan starts with when `from` (a shop id off an invite link) really invited it: { referredBy, feeCredits },
     * or nothing. `isNew` is false for a person who already has a shop here: your own second shop isn't a referral.
     */
    async welcome({ from, row, isNew }) {
      if (!from || !isNew || from === row.shopId || row.referredBy) return {};
      const shop = (await openNow()) ? await inviter(from) : null;
      if (!shop) return {};
      const offer = await offerNow();
      const cents = worth(offer, row);
      const name = shop.pressName || from;
      return {
        referredBy: { shopId: from, name, at: at(), offer: { months: offer.months, cents: offer.cents } },
        feeCredits: [...(row.feeCredits ?? []), { id: `welcome-${from}`, kind: "welcome", cents, name, at: at() }],
      };
    },

    /** Finishes what is due for one shop: its reward to whoever invited it, and its own next free month. Never throws. */
    async settle(shopId) {
      try {
        const row = await subscriptions.get(shopId);
        if (!row) return;
        await reward(row);
        await placeNext(shopId);
        const from = row.referredBy?.shopId;
        if (from && row.paidOnce) await placeNext(from);
      } catch (failure) {
        console.warn(`The free months of ${shopId} couldn't be settled; tried again tomorrow:`, failure?.message || failure);
      }
    },

    /** A referred shop's paid bill: what of it was the platform's fee, for the control room's "paid you since". */
    paidFields(row, invoice) {
      const cents = row.referredBy && invoice?.id ? feeInBill(invoice) : 0;
      if (!cents) return {};
      return { referredBy: { ...row.referredBy, feesPaid: { ...(row.referredBy.feesPaid ?? {}), [invoice.id]: cents } } };
    },

    /** The Refer a shop page: { link, offer, bill, left, shops }. */
    async referrals(shopId) {
      const row = await subscriptions.get(shopId);
      if (!row) return null;
      const offer = await offerNow();
      const started = await invitedBy(shopId);
      const known = new Set(started.map((one) => one.shopId));
      // A friend who opened the invite and is still answering the questions. Not being able to read them hides only them.
      const opened = (await presses?.listByInvite?.(shopId).catch(() => []) ?? [])
        .filter((press) => ["setup", "opening"].includes(press.status) && !known.has(press.shopId))
        .map((press) => ({ name: press.pressName || "", invitedAt: press.createdAt, step: 1, state: "opened" }));
      return {
        link: `${settings.platformUrl}/from/${shopId}`,
        offer: { months: offer.cents > 0 ? 0 : offer.months, amount: offer.cents > 0 ? money(offer.cents, cur(row)) : "" },
        bill: await upcomingBill(shopId).catch(() => null),
        left: creditLeft(row) > 0 ? money(creditLeft(row), cur(row)) : "",
        shops: [...started.map(friend), ...opened].sort((a, b) => String(b.invitedAt).localeCompare(String(a.invitedAt))),
      };
    },

    /** Who sent an invite, for the sign-up page (public): { name, offer } or null. Only a shop's own public name. */
    async invite(from) {
      const shop = (await openNow()) ? await inviter(from) : null;
      if (!shop) return null;
      const offer = await offerNow();
      return { name: shop.pressName || from, offer: { months: offer.cents > 0 ? 0 : offer.months, cents: offer.cents } };
    },

    /** Every referral, for the control room: each pair, what it cost, and what the new shop's fees have brought. */
    async referralPairs() {
      const rows = await subscriptions.list();
      const names = new Map(rows.map((row) => [row.shopId, row.pressName || row.shopId]));
      return rows.filter((row) => row.referredBy && row.testShop !== true).map((row) => {
        const from = row.referredBy;
        const given = (row.feeCredits ?? []).find((credit) => credit.id === `welcome-${from.shopId}`)?.cents ?? 0;
        // Only what a real bill has taken off counts as spent. A trial that ends costs nothing.
        const billed = row.status !== "trialing" && row.lastPaidAt ? Math.min(given, sum(row.feeCreditLines, "cents")) : 0;
        const costs = {};
        const add = (code, cents) => { if (cents) costs[code] = (costs[code] ?? 0) + cents; };
        add(cur(row), billed);
        add(from.reward?.currency ?? cur(row), from.reward?.cents ?? 0);
        return {
          shopId: row.shopId, name: row.pressName || row.shopId, fromId: from.shopId, from: names.get(from.shopId) ?? from.name,
          at: from.at, state: ended(row) ? "left" : from.reward ? "paying" : row.status === "trialing" ? "trial" : row.status === "active" ? "first-month" : "waiting",
          trialEnd: row.trialEnd ?? null, payingSince: from.reward?.at ?? null, costs, paid: { [cur(row)]: sum(Object.values(from.feesPaid ?? {}).map((cents) => ({ cents })), "cents") },
        };
      }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    },
  };
}
