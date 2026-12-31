// The billing hub's extra calls (code plan 22.2), the parts of Shopify's Settings › Billing the plan didn't have yet:
//
// - saved cards: every card on the account, which one is primary (it pays this shop's plan), make another one primary,
//   remove one that pays nothing. A card is added on Stripe's own page (billing.cardLink), never typed here.
// - billing details: the business name, the email bills go to, the address, and a GST/HST (or Quebec QST) number, all
//   printed on every bill. With tax on, the address is also where Stripe Tax places the press.
// - the next bill: what Stripe will charge next and when, line by line (Stripe's preview invoice), with any discount
//   and the tax.
// - pay now: after a declined payment, try the bill again at once with the primary card (the bank may want the press to
//   confirm it on Stripe's own page; the answer says so).
// - the backup card (24 December 2026): a second saved card, tried once when the paying card is declined, before the
//   press is told anything. Kept on the billing row as `backupCard`; it never becomes the paying card by itself.
// - copies of bills: `billCopyTo` on the row (someone else who gets every receipt) and one email of chosen bills to a
//   bookkeeper (`sendBills`).
//
// Composed inside createBilling (billing.js) with its Stripe call (retries included), store and save, so every change
// is kept, copied to the registry and the shop, and logged exactly like the rest of billing.
import { cardWords } from "./cards.js";

/** Plan states with a bill that can be paid now: retrying, unpaid, or waiting for a first payment. */
const OWING = new Set(["past_due", "unpaid", "incomplete"]);
const ENDED = new Set(["canceled", "incomplete_expired"]);

/** Tax numbers Stripe can print on a Canadian bill: GST/HST (business number + RT + account) and Quebec's QST. */
export const TAX_NUMBERS = Object.freeze([
  Object.freeze({ type: "ca_gst_hst", pattern: /^\d{9}RT\d{4}$/, example: "123456789RT0001", label: "GST/HST" }),
  Object.freeze({ type: "ca_qst", pattern: /^\d{10}TQ\d{4}$/, example: "1234567890TQ0001", label: "QST" }),
]);

/** A tax number as typed ("123456789 RT 0001") -> { type, value } or null; throws on one in neither form. */
export function taxNumberOf(text, BillingError) {
  const value = String(text ?? "").toUpperCase().replace(/[\s-]/g, "");
  if (!value) return null;
  const kind = TAX_NUMBERS.find((t) => t.pattern.test(value));
  if (!kind) throw new BillingError(400, "That tax number isn't in a form we know. A GST/HST number looks like 123456789 RT 0001, and a QST number like 1234567890 TQ 0001.");
  return { type: kind.type, value };
}

/** How many bills one email to a bookkeeper carries, and how many of those emails a shop sends a day. */
export const BILLS_PER_EMAIL = 24;
export const BILL_EMAILS_A_DAY = 5;

const clip = (text, max) => String(text ?? "").trim().slice(0, max);
const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

/** Canada's provinces and territories, by their two-letter codes. */
export const CA_PROVINCES = Object.freeze(["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]);
/** The US states, Washington DC and Puerto Rico, by their two-letter codes: Stripe Tax places a US press by its state. */
export const US_STATES = Object.freeze(["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "PR", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"]);

/**
 * The address as Stripe takes it, checked: street, city, province or state, postal code and a two-letter country. The
 * tax on each bill is worked out from it (Stripe Tax), so a Canadian address needs its province (GST, HST, PST, QST)
 * and a US one its state and ZIP code (12 November 2026).
 */
export function addressOf(raw, BillingError) {
  if (!raw || typeof raw !== "object") return null;
  const address = {
    line1: clip(raw.line1, 200), line2: clip(raw.line2, 200), city: clip(raw.city, 100),
    state: clip(raw.state, 60).toUpperCase(), postal_code: clip(raw.postal_code ?? raw.postalCode, 20).toUpperCase(), country: clip(raw.country || "CA", 2).toUpperCase(),
  };
  if (!Object.values(address).some(Boolean) || (!address.line1 && !address.city && !address.postal_code)) return null;
  if (!address.line1 || !address.city || !address.postal_code) throw new BillingError(400, "Fill in the street, the city and the postal code, or leave the whole address empty.");
  if (!/^[A-Z]{2}$/.test(address.country)) throw new BillingError(400, "Choose the country from the list.");
  if (address.country === "CA" && !/^[A-Z]\d[A-Z] ?\d[A-Z]\d$/.test(address.postal_code)) throw new BillingError(400, "That postal code doesn't look Canadian. It should look like M5V 2T6.");
  if (address.country === "CA" && !CA_PROVINCES.includes(address.state)) throw new BillingError(400, "Choose your province or territory. The tax on your bill depends on it.");
  if (address.country === "US" && !/^\d{5}(-\d{4})?$/.test(address.postal_code)) throw new BillingError(400, "That ZIP code doesn't look right. It should look like 10001 or 10001-1234.");
  if (address.country === "US" && !US_STATES.includes(address.state)) throw new BillingError(400, "Choose your state. The tax on your bill depends on it.");
  return Object.fromEntries(Object.entries(address).filter(([, v]) => v));
}

/**
 * The tax on a Stripe invoice or preview: `total_taxes` summed (Stripe API 2025-03-31.basil and later, which the
 * platform pins), else the older `tax` field.
 */
export function invoiceTax(invoice) {
  if (Array.isArray(invoice?.total_taxes)) return invoice.total_taxes.reduce((sum, t) => sum + (t?.amount ?? 0), 0);
  return invoice?.tax ?? 0;
}

const https = (url) => (typeof url === "string" && url.startsWith("https://") ? url : null);

export function createBillingHub({ call, rowFor, save, logChange, subscriptions, settings, tax, BillingError, money, iso, nowIso, refresh, cardNowPays, syncInvoiceLanguage = async () => {}, currencyOf = () => settings.currency, bills = null, sendTo = null }) {
  const cardOf = (method) => ({
    id: method.id, brand: method.card?.brand ?? "card", last4: method.card?.last4 ?? "", expMonth: method.card?.exp_month ?? null, expYear: method.card?.exp_year ?? null,
  });

  /** The account's saved cards, straight from Stripe (the customer is the account's). */
  async function cards(row) {
    const list = await call("GET", `/v1/customers/${row.customerId}/payment_methods`, { params: { type: "card", limit: 20 } });
    return (list?.data ?? []).map(cardOf);
  }

  /** Is this card paying another running plan of the same account, or its backup? Then it can't be removed. */
  async function payingElsewhere(row, cardId) {
    return (await subscriptions.list()).some((other) => other.shopId !== row.shopId && other.customerId === row.customerId && (other.card?.id === cardId || other.backupCard?.id === cardId) && !ENDED.has(other.status));
  }

  /**
   * The province of the account's billing address (one Stripe customer), on every shop it pays for: it says which
   * language the platform's emails go in when the press hasn't chosen one (Quebec: French first, templatesFr.js).
   * Only a Canadian address has one that counts; null means "known, not in a province".
   */
  async function setProvince(row, address) {
    const province = address?.country === "CA" ? address.state || null : null;
    const shops = (await subscriptions.list()).filter((other) => other.customerId === row.customerId).map((other) => other.shopId);
    for (const id of new Set([row.shopId, ...shops])) await save(id, { province }, null);
    // A Quebec address with no language chosen: invoices go in French too (billing.js invoiceLocales).
    await syncInvoiceLanguage(row.shopId);
  }

  return {
    /**
     * A shop billed before the province was kept (or whose address was typed on Stripe's own page): read it once from
     * Stripe's customer. The daily dropped-apps sweep calls it before any closing email; once known it isn't read again.
     */
    async fillProvince(row) {
      if (!row?.customerId || row.province !== undefined) return row?.province ?? null;
      const customer = await call("GET", `/v1/customers/${row.customerId}`);
      await setProvince(row, customer?.address ?? null);
      return customer?.address?.country === "CA" ? customer.address.state || null : null;
    },

    /** Saved cards, the primary one first: { cards: [{ id, words, brand, last4, expMonth, expYear, primary, expired }] }. */
    async paymentMethods(shopId) {
      const row = await rowFor(shopId);
      const nowDate = new Date(Date.parse(nowIso()));
      const month = nowDate.getUTCFullYear() * 12 + nowDate.getUTCMonth();
      const list = (await cards(row)).map((card) => ({
        ...card, words: cardWords(card), primary: card.id === row.card?.id, backup: card.id === row.backupCard?.id && card.id !== row.card?.id,
        expired: Number.isInteger(card.expYear) && Number.isInteger(card.expMonth) && card.expYear * 12 + (card.expMonth - 1) < month,
      }));
      list.sort((a, b) => Number(b.primary) - Number(a.primary) || Number(b.backup) - Number(a.backup));
      return { cards: list };
    },

    /** Makes a saved card the one that pays this shop's plan (and the account's default for new bills). */
    async makePrimary({ shopId, cardId }) {
      const row = await rowFor(shopId);
      const card = (await cards(row)).find((c) => c.id === cardId);
      if (!card) throw new BillingError(404, "That card isn't saved on your account any more. Reload the page.");
      if (row.card?.id === cardId && row.hasCard) return { changed: false };
      // The same path as adding a card: a paused plan reopens and a first card makes the press a paying one (billing.js).
      await cardNowPays(shopId, card, { key: `primary-${shopId}-${cardId}-${row.cardChanges ?? 0}`, what: "card-made-primary" });
      if (row.backupCard?.id === cardId) await save(shopId, { backupCard: null }, null);
      await logChange(shopId, "card-made-primary", { card: cardWords(card) });
      return { changed: true };
    },

    /** A saved card becomes the backup (`cardId`), or there is none any more (`cardId` empty). The paying card can't be both. */
    async setBackup({ shopId, cardId }) {
      const row = await rowFor(shopId);
      if (!cardId) {
        if (!row.backupCard) return { changed: false };
        await save(shopId, { backupCard: null }, null);
        await logChange(shopId, "backup-card-removed", { card: cardWords(row.backupCard) });
        return { changed: true };
      }
      if (row.card?.id === cardId) throw new BillingError(409, "This card already pays your bills. Pick another one as the backup.");
      if (row.backupCard?.id === cardId) return { changed: false };
      const card = (await cards(row)).find((c) => c.id === cardId);
      if (!card) throw new BillingError(404, "That card isn't saved on your account any more. Reload the page.");
      await save(shopId, { backupCard: card }, null);
      await logChange(shopId, "backup-card-chosen", { card: cardWords(card) });
      return { changed: true };
    },

    /**
     * The paying card was declined: tries the backup card on that bill, once a bill. True when it paid. The try is
     * written down before Stripe is asked, so an event delivered twice can't charge or ask twice; a decline of the
     * backup is no error here, the caller tells the press about the bill as always.
     */
    async tryBackup(row, invoiceId, eventId) {
      const backup = row.backupCard;
      if (!backup?.id || !invoiceId || backup.id === row.card?.id || row.backupTried?.invoiceId === invoiceId) return false;
      let first = false;
      await save(row.shopId, (saved) => { first = saved.backupTried?.invoiceId !== invoiceId; return first ? { backupTried: { invoiceId, eventId, at: nowIso() } } : null; }, null);
      if (!first) return false;
      try {
        const paid = await call("POST", `/v1/invoices/${invoiceId}/pay`, { params: { payment_method: backup.id }, idempotencyKey: `backup-${invoiceId}` });
        if (paid?.status !== "paid") return false;
      } catch (error) {
        await logChange(row.shopId, "backup-card-declined", { card: cardWords(backup), code: error?.code ?? null });
        return false;
      }
      await logChange(row.shopId, "backup-card-paid", { card: cardWords(backup), invoice: invoiceId });
      return true;
    },

    /** Removes a saved card that pays nothing. The primary card of a running plan stays until another is primary. */
    async removeCard({ shopId, cardId }) {
      const row = await rowFor(shopId);
      const card = (await cards(row)).find((c) => c.id === cardId);
      if (!card) return { removed: false };
      if (row.card?.id === cardId && !ENDED.has(row.status)) throw new BillingError(409, "This card pays your plan. Make another card primary first, then remove this one.");
      // Stripe's own answer too, so a "make primary" in another tab that hasn't saved yet can't lose the plan its card.
      if (row.subscriptionId && !ENDED.has(row.status)) {
        const sub = await call("GET", `/v1/subscriptions/${row.subscriptionId}`);
        const paying = typeof sub?.default_payment_method === "string" ? sub.default_payment_method : sub?.default_payment_method?.id;
        if (paying === cardId) throw new BillingError(409, "This card pays your plan. Make another card primary first, then remove this one.");
      }
      if (await payingElsewhere(row, cardId)) throw new BillingError(409, "Another shop on your account pays with this card, or keeps it as a backup. Change that shop's card first.");
      await call("POST", `/v1/payment_methods/${cardId}/detach`, { idempotencyKey: `detach-${cardId}` });
      if (row.backupCard?.id === cardId) await save(shopId, { backupCard: null }, null);
      await logChange(shopId, "card-removed", { card: cardWords(card) });
      return { removed: true };
    },

    /** The details printed on every bill: { name, email, address, taxNumber, taxLabel, plusTax }. */
    async billingDetails(shopId) {
      const row = await rowFor(shopId);
      const customer = await call("GET", `/v1/customers/${row.customerId}`);
      const ids = await call("GET", `/v1/customers/${row.customerId}/tax_ids`, { params: { limit: 10 } });
      const taxId = (ids?.data ?? []).find((t) => TAX_NUMBERS.some((k) => k.type === t.type));
      return {
        name: customer?.name ?? "", email: customer?.email ?? row.billingEmail ?? "", copyTo: row.billCopyTo ?? "", bookkeeper: row.bookkeeperEmail ?? "",
        address: customer?.address && customer.address.line1 ? { line1: customer.address.line1 ?? "", line2: customer.address.line2 ?? "", city: customer.address.city ?? "", state: customer.address.state ?? "", postalCode: customer.address.postal_code ?? "", country: customer.address.country ?? "CA" } : null,
        taxNumber: taxId?.value ?? "", taxLabel: TAX_NUMBERS.find((k) => k.type === taxId?.type)?.label ?? "", plusTax: tax,
        // The currency the press pays in, and the country a new address starts in (a press billed in US dollars: US).
        currency: String(currencyOf(row)).toUpperCase(), country: customer?.address?.country ?? (String(currencyOf(row)).toUpperCase() === "USD" ? "US" : "CA"),
      };
    },

    /** Saves the details on the account's Stripe customer; the email is also where Colophon's billing emails go. */
    async saveBillingDetails({ shopId, name, email, address, taxNumber, copyTo }) {
      const row = await rowFor(shopId);
      const cleanName = clip(name, 120);
      const cleanEmail = clip(email, 200).toLowerCase();
      if (!cleanEmail || !EMAIL.test(cleanEmail)) throw new BillingError(400, "Give the email address your bills should go to.");
      // Left out by an older page: the one saved stays. Empty takes it off.
      const cleanCopy = copyTo === undefined ? row.billCopyTo ?? "" : clip(copyTo, 200).toLowerCase();
      if (cleanCopy && !EMAIL.test(cleanCopy)) throw new BillingError(400, "The second email address doesn't look right. Check it, or leave it empty.");
      const cleanAddress = addressOf(address, BillingError);
      const number = taxNumberOf(taxNumber, BillingError);
      // Counted before the first Stripe call: a save that fails halfway gets fresh keys next time, never a key Stripe
      // already holds with other details (it refuses those for a day).
      const { detailChanges: changes } = await save(shopId, (saved) => ({ detailChanges: (saved.detailChanges ?? 0) + 1 }), null);
      await call("POST", `/v1/customers/${row.customerId}`, {
        params: { email: cleanEmail, name: cleanName || null, ...(cleanAddress ? { address: cleanAddress } : {}) },
        idempotencyKey: `details-${row.customerId}-${shopId}-${changes}`,
      });
      // One tax number: an old one that differs is taken off, the new one put on.
      const ids = (await call("GET", `/v1/customers/${row.customerId}/tax_ids`, { params: { limit: 10 } }))?.data ?? [];
      for (const old of ids.filter((t) => TAX_NUMBERS.some((k) => k.type === t.type) && !(number && t.type === number.type && t.value === number.value))) {
        // Already gone (a retried save) is what we wanted.
        await call("DELETE", `/v1/customers/${row.customerId}/tax_ids/${old.id}`).catch((error) => { if (error?.statusCode !== 404) throw error; });
      }
      if (number && !ids.some((t) => t.type === number.type && t.value === number.value)) {
        await call("POST", `/v1/customers/${row.customerId}/tax_ids`, { params: number, idempotencyKey: `taxid-${row.customerId}-${number.value}-${changes}` });
      }
      // With tax on, an address on file lets Stripe Tax work from the next bill (a card alone used to be the only way).
      if (tax && cleanAddress && row.hasCard && !ENDED.has(row.status)) {
        await call("POST", `/v1/subscriptions/${row.subscriptionId}`, { params: { automatic_tax: { enabled: true } }, idempotencyKey: `tax-on-${row.subscriptionId}-${changes}` });
      }
      // The province says which language the platform's emails go in when the press hasn't chosen one (Quebec: French
      // first, templatesFr.js mailLanguage). Only a Canadian address has one that counts.
      await save(shopId, { billingEmail: cleanEmail, billCopyTo: cleanCopy && cleanCopy !== cleanEmail ? cleanCopy : null }, null);
      if (cleanAddress) await setProvince(row, cleanAddress);
      await logChange(shopId, "billing-details-changed", { taxNumber: number ? number.type : null, address: Boolean(cleanAddress) });
      return { saved: true };
    },

    /**
     * Emails chosen bills to the press's bookkeeper: { sent, to }. Only this shop's own bills, by id; each is a link to
     * Stripe's copy. At most five of these emails a day.
     */
    async sendBills({ shopId, email, invoiceIds }) {
      const row = await rowFor(shopId);
      const to = clip(email, 200).toLowerCase();
      if (!EMAIL.test(to)) throw new BillingError(400, "Type your bookkeeper's email address.");
      const wanted = new Set((Array.isArray(invoiceIds) ? invoiceIds : []).filter((id) => typeof id === "string").slice(0, BILLS_PER_EMAIL));
      if (!wanted.size) throw new BillingError(400, "Pick at least one bill to send.");
      const today = nowIso().slice(0, 10);
      const sentToday = row.billEmails?.day === today ? row.billEmails.count : 0;
      if (sentToday >= BILL_EMAILS_A_DAY) throw new BillingError(429, "That's enough for today. You can send more bills tomorrow.");
      const found = [];
      let after = null;
      for (let page = 0; page < 3 && found.length < wanted.size; page += 1) {
        const list = await bills(shopId, { after, limit: 48 });
        found.push(...list.invoices.filter((bill) => wanted.has(bill.id) && (bill.pdfUrl || bill.pageUrl)));
        if (!list.more) break;
        after = list.after;
      }
      if (!found.length) throw new BillingError(404, "Those bills aren't here any more. Reload the page.");
      await save(shopId, { bookkeeperEmail: to, billEmails: { day: today, count: sentToday + 1 } }, null);
      await sendTo(shopId, to, "bills-for-bookkeeper", {
        bills: found.map((bill) => ({ date: bill.date, number: bill.number, amount: bill.amount, tax: bill.tax, url: bill.pdfUrl ?? bill.pageUrl })),
      }, `bills-copy/${shopId}/${today}/${sentToday + 1}`);
      await logChange(shopId, "bills-sent", { bills: found.length });
      return { sent: found.length, to };
    },

    /**
     * The next bill, or null when none is coming (cancelled, ended, or paying as they sell):
     * { date, lines: [{ words, amount }], subtotal, discount, tax, total }.
     */
    async upcomingBill(shopId) {
      const row = await subscriptions.get(shopId);
      if (!row?.subscriptionId || ENDED.has(row.status) || row.cancelAtPeriodEnd || row.paymentWay === "payAsYouSell") return null;
      const preview = await call("POST", "/v1/invoices/create_preview", { params: { customer: row.customerId, subscription: row.subscriptionId } });
      if (!preview) return null;
      const currency = preview.currency ?? currencyOf(row);
      const discount = (preview.total_discount_amounts ?? []).reduce((sum, d) => sum + (d.amount ?? 0), 0);
      const taxAmount = invoiceTax(preview);
      return {
        date: iso(preview.next_payment_attempt ?? preview.period_end) ?? row.currentPeriodEnd ?? row.trialEnd,
        lines: (preview.lines?.data ?? []).map((line) => ({ words: clip(line.description ?? `${settings.platformName} plan`, 200), amount: money(line.amount ?? 0, currency), kind: line.metadata?.lmb_kind ?? "fee", cents: line.amount ?? 0 })),
        subtotal: money(preview.subtotal ?? preview.amount_due ?? 0, currency),
        discount: discount ? money(discount, currency) : "",
        tax: taxAmount ? money(taxAmount, currency) : "",
        total: money(preview.total ?? preview.amount_due ?? 0, currency),
        // The same bill in cents, so the running-cost tracker can tax its estimate at this bill's rate (costTracker.js taxOn).
        cents: { beforeTax: (preview.total ?? preview.amount_due ?? 0) - taxAmount, tax: taxAmount },
      };
    },

    /**
     * Tries the unpaid bill again now with the primary card: { paid: true } or, when the bank wants the press to
     * confirm it, { needsConfirming: true, url } (Stripe's own bill page). A decline answers in plain words.
     */
    async payNow({ shopId }) {
      const row = await rowFor(shopId);
      if (!OWING.has(row.status)) throw new BillingError(409, "There's nothing to pay right now.");
      if (!row.hasCard) throw new BillingError(409, "Add a card first, then pay the bill.");
      const open = await call("GET", "/v1/invoices", { params: { subscription: row.subscriptionId, status: "open", limit: 1 } });
      const invoice = open?.data?.[0];
      if (!invoice) throw new BillingError(409, "There's nothing to pay right now. It can take a minute to show here.");
      const { payNowTries: tries } = await save(shopId, (saved) => ({ payNowTries: (saved.payNowTries ?? 0) + 1 }), null);
      try {
        await call("POST", `/v1/invoices/${invoice.id}/pay`, { params: { payment_method: row.card?.id ?? undefined }, idempotencyKey: `pay-now-${invoice.id}-${tries}` });
      } catch (error) {
        if (error.code === "invoice_payment_intent_requires_action" || error.code === "authentication_required") {
          await logChange(shopId, "pay-now-needs-confirming", {});
          return { needsConfirming: true, url: https(invoice.hosted_invoice_url) };
        }
        if (error.statusCode === 402 || error.type === "card_error") {
          await logChange(shopId, "pay-now-declined", { code: error.code ?? null });
          throw new BillingError(402, "Your bank declined the payment again. Add another card, or make another card primary, then try again.");
        }
        throw error;
      }
      await logChange(shopId, "pay-now-paid", { invoice: invoice.id });
      await refresh(shopId);
      return { paid: true };
    },
  };
}
