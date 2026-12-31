import { physicalItems, reviewOpen } from "./fulfillment";
import { invoiceOverdue } from "./invoices";
import { labelRefundProblems } from "./labelRefunds";
import { currentRows } from "./emailLogDisplay";
import { describeBackup, type BackupRecord } from "./backupStatus";
import { waitingPreorderLines, preorderClockStart } from "../features/site/preorder";
import { CONTINUE_WITH_STRIPE, dueDateText, needsLine, type PlatformPaymentsAnswer } from "./platformPayments";
import { providerName } from "./providerWords";
import { US_SHOP } from "./moneySign";
import type { PlatformPlan } from "./platformPlan";
import type { LowRow } from "./inventoryInsights";
import type { AppInTrouble } from "./appTrouble";
// Admin-wide alerts shown above every admin page (AdminAlerts.tsx). Pure, tested.
// Payment problems come first: money that arrived but isn't recorded, or vice versa.

export type AlertTone = "danger" | "warning" | "info";
export type AdminAlert = {
  id: string;
  tone: AlertTone;
  title: string;
  detail: string;
  orderIds: string[];
  /** What the alert is about when no order is (held books…): a change brings a hidden alert back. */
  key?: string;
  action: "order" | "orders" | "webhook" | "notifications" | "payments" | "general" | "retry" | "cardAccount" | "backups" | "invoices" | "bills" | "billing" | "stock" | "apps";
  /** The app an alert is about, when it is about one: its button opens that app's page. */
  app?: string;
};

/** Where an alert's button opens: an admin page and, on pages split into sub tabs, the tab holding the fix. */
export type AlertRoute = { tab: string; settingsTab?: string; subTab?: string };
const ALERT_ROUTES: Partial<Record<AdminAlert["action"], AlertRoute>> = {
  notifications: { tab: "settings", settingsTab: "notifications", subTab: "email-deliveries" }, // Waiting to send + Recent deliveries
  webhook: { tab: "settings", settingsTab: "payments", subTab: "pay-methods" },                 // Stripe › Webhook health
  payments: { tab: "settings", settingsTab: "payments" },                                       // the test mode switch: Ready to take payments?
  general: { tab: "settings", settingsTab: "data" },                     // Backups & export
  backups: { tab: "settings", settingsTab: "data" },                     // the combined admin opens Settings › Backups instead
  cardAccount: { tab: "settings", settingsTab: "payments", subTab: "pay-methods" },            // Card payments: Continue with Stripe
  billing: { tab: "settings", settingsTab: "plan" },
  apps: { tab: "settings", settingsTab: "apps", subTab: "connected" },                          // Settings › Apps: the ones that need you
  stock: { tab: "catalog" },                                                                   // Products: Running low                                           // Running costs: where it goes, the email-me amount
};
/** The page (and sub tab) an alert's button opens; null for order, orders and retry, which aren't settings pages. */
export function alertRoute(a: Pick<AdminAlert, "action" | "app">): AlertRoute | null {
  if (a.action === "apps" && a.app) return { tab: "settings", settingsTab: "apps", subTab: a.app };
  return ALERT_ROUTES[a.action] || null;
}

export type WebhookStatus = { lastReceivedAt?: string | null; lastFailureAt?: string | null; lastFailure?: string | null } | null;

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const STRIPE_GRACE_MS = 10 * MIN;   // the webhook normally lands within seconds
const SHIP_LATE_MS = 3 * DAY;
const MANUAL_LATE_MS = 2 * DAY;

const age = (o: any, now: number) => now - Date.parse(o?.createdAt || "");
const paidAge = (o: any, now: number) => now - Date.parse(o?.paidAt || o?.createdAt || "");
// A pre-order can't ship before its release, so its shipping clock starts when the printed
// pre-orders were released (by date or "Ready to ship now"); digital pre-orders don't count.
const shipAge = (o: any, now: number) => Math.min(paidAge(o, now), now - preorderClockStart(o, o?.operations || {}));
const label = (o: any) => o?.orderId || o?.id;
const list = (orders: any[]) => {
  const names = orders.slice(0, 3).map(label).join(", ");
  return orders.length > 3 ? `${names} and ${orders.length - 3} more` : names;
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const hasStripePayment = (o: any) =>
  /^(pi|sqpay)_/.test(String(o?.stripePaymentIntentId || "")) || /^(cs|sqlink)_/.test(String(o?.stripeCheckoutSessionId || ""));
const isFinished = (o: any) => ["cancelled", "completed"].includes(o?.status)
  || ["shipped", "out_for_delivery", "delivered", "cancelled", "refunded", "picked_up"].includes(o?.fulfillmentStatus);

function alert(id: string, tone: AlertTone, title: string, detail: string, orders: any[], action?: AdminAlert["action"]): AdminAlert {
  return { id, tone, title, detail, orderIds: orders.map((o) => o.id), action: action || (orders.length === 1 ? "order" : "orders") };
}

export function buildAdminAlerts(allOrders: any[], webhook: WebhookStatus = null, now = Date.now(), emailLog: any[] = []): AdminAlert[] {
  const orders = (allOrders || []).filter((o) => o && o.isTest !== true);
  const out: AdminAlert[] = [];

  const mismatch = orders.filter((o) => o.paymentMismatch && !o.paymentMismatch.resolvedAt && o.paymentStatus !== "paid" && o.paymentStatus !== "refunded");
  if (mismatch.length) out.push(alert("mismatch", "danger", `${plural(mismatch.length, "payment doesn't", "payments don't")} match the order total`,
    `${providerName()} or PayPal took a different amount than the order expected: ${list(mismatch)}. Review and refund in ${providerName()} before shipping.`, mismatch));

  const reconciliation = orders.filter(o => o.reconciliationPending && o.paymentStatus !== "paid" && o.paymentStatus !== "refunded");
  if (reconciliation.length) out.push(alert("payment-reconciliation", "danger", `${plural(reconciliation.length, "payment awaits", "payments await")} confirmation`, `The payment still needs to be confirmed: ${list(reconciliation)}. Check these orders again before packing.`, reconciliation));

  // A payment that looked risky is held back from dispatch until the owner clears it (orderReview.js), so say so up front.
  const held = orders.filter((o) => reviewOpen(o) && !isFinished(o));
  if (held.length) out.push(alert("review-held", "warning", `${plural(held.length, "order is", "orders are")} held for review`,
    `${providerName()} flagged ${held.length === 1 ? "this payment" : "these payments"} as risky, so ${held.length === 1 ? "it" : "they"} can't ship until you clear ${held.length === 1 ? "it" : "them"}: ${list(held)}. Open the order to see why.`, held));

  // A trade account's invoice past its due date: the books shipped, the money hasn't come (invoices.ts).
  const unpaidInvoices = orders.filter((o) => invoiceOverdue(o, now));
  if (unpaidInvoices.length) out.push(alert("invoice-overdue", "warning", `${plural(unpaidInvoices.length, "invoice is", "invoices are")} overdue`,
    `A trade account hasn't paid by the due date: ${list(unpaidInvoices)}. Contact them, then open the order and record the payment once it arrives.`, unpaidInvoices));

  const requests = orders.filter((o) => o.customerRequest?.status === "open");
  if (requests.length) out.push(alert("customer-request", "warning", `${plural(requests.length, "customer is", "customers are")} waiting on a cancel or return request`,
    `Answer before packing: ${list(requests)}. Open the order to cancel, refund or mark the request handled.`, requests));

  const paidTwice = orders.filter((o) => Array.isArray(o.duplicatePayments) && o.duplicatePayments.length && o.paymentStatus === "paid" && !isFinished(o));
  if (paidTwice.length) out.push(alert("paid-twice", "danger", `${plural(paidTwice.length, "order was", "orders were")} paid twice`,
    `${providerName()} took a second payment for an order that was already paid: ${list(paidTwice)}. Refund the extra payment in the ${providerName()} Dashboard.`, paidTwice));

  const usedUp = orders.filter((o) => o.paymentStatus === "paid" && o.downloadLimitReached && Object.keys(o.downloadLimitReached).length > 0);
  if (usedUp.length) out.push(alert("downloads-used-up", "warning", `${plural(usedUp.length, "buyer has", "buyers have")} used up their downloads`,
    `They can't download their files again until you open the order and choose Reset download limits: ${list(usedUp)}.`, usedUp));

  const overLimit = orders.filter((o) => o.discountOverLimit && o.paymentStatus === "paid" && !isFinished(o));
  if (overLimit.length) out.push(alert("discount-over-limit", "warning", `${plural(overLimit.length, "order used", "orders used")} a discount code past its limit`,
    `Two shoppers used the last copy of a limited code at the same moment: ${list(overLimit)}. Decide whether to honour it before shipping.`, overLimit));

  const stuck = orders.filter((o) => o.paymentStatus === "unpaid" && hasStripePayment(o) && age(o, now) >= STRIPE_GRACE_MS && age(o, now) <= 7 * DAY && !o.paymentMismatch);
  if (stuck.length) out.push(alert("unpaid-stripe", "danger", `${plural(stuck.length, "order is", "orders are")} unpaid after starting a card payment`,
    `The customer may have paid but ${providerName()} hasn't confirmed it to the shop: ${list(stuck)}. Open the order to check the payment. Only a confirmed payment can mark it paid.`, stuck));

  const disputes = orders.filter((o) => o.disputeStatus && ["needs_response", "warning_needs_response"].includes(o.disputeStatus));
  if (disputes.length) out.push(alert("dispute", "danger", `${plural(disputes.length, "customer's bank wants", "customers' banks want")} your side`,
    `Open the order and answer before the date on it, or the customer keeps the money: ${list(disputes)}.`, disputes));

  const refundFailedOrders = orders.filter((o) => o.paymentStatus === "paid" && o.refund?.status === "failed");
  if (refundFailedOrders.length) out.push(alert("refund-failed", "danger", `${plural(refundFailedOrders.length, "refund was", "refunds were")} rejected by the bank`,
    `The customer was told they were refunded but the money did not go back: ${list(refundFailedOrders)}. Refund again or contact the customer before packing.`, refundFailedOrders));

  if (webhook?.lastFailureAt && (!webhook.lastReceivedAt || webhook.lastFailureAt > webhook.lastReceivedAt) && now - Date.parse(webhook.lastFailureAt) <= 7 * DAY) {
    out.push(alert("webhook", "danger", `${providerName()}'s payment messages are being rejected`,
      `The last ${providerName()} payment message failed its security check, so paid orders may stay unpaid. Open payment checks for the next step.`, [], "webhook"));
  }

  const partial = orders.filter((o) => o.partiallyRefunded && o.paymentStatus === "paid" && !isFinished(o));
  if (partial.length) out.push(alert("partial-refund", "warning", `${plural(partial.length, "order was", "orders were")} partly refunded in ${providerName()}`,
    `Check what still needs to ship before packing: ${list(partial)}.`, partial));

  const inventoryConflict = orders.filter((o) => o.inventoryConflict && !isFinished(o));
  if (inventoryConflict.length) out.push(alert("inventory-conflict", "danger", `${plural(inventoryConflict.length, "captured payment needs", "captured payments need")} inventory reconciliation`,
    `Payment was captured after its stock hold expired: ${list(inventoryConflict)}. Review the provider payment and contact the customer.`, inventoryConflict));

  // A card/PayPal payment arrived but a gift card could no longer cover its share, so the order was
  // NOT marked paid. Refund the payment or settle the difference with the customer.
  const giftCardConflict = orders.filter((o) => o.giftCardConflict && !o.giftCardConflict.resolvedAt && o.paymentStatus !== "paid" && !isFinished(o));
  if (giftCardConflict.length) out.push(alert("gift-card-conflict", "danger", `${plural(giftCardConflict.length, "payment needs", "payments need")} gift card reconciliation`,
    `A payment arrived but the gift card could no longer cover its part, so the order wasn't marked paid: ${list(giftCardConflict)}. Check the gift card in Gift cards, then refund the payment or contact the customer.`, giftCardConflict));

  // Paid gift-card purchases whose cards were never created (the issuing step failed): the buyer has no code.
  const paidAt = (o: any) => Date.parse(o.paidAt || o.updatedAt || o.createdAt || "") || now;
  const giftCardsMissing = orders.filter((o) => o.paymentStatus === "paid" && !o.isTest && !o.giftCardsIssuedAt
    && (o.items || []).some((item: any) => item && item.giftCard === true) && now - paidAt(o) >= 10 * 60 * 1000);
  if (giftCardsMissing.length) out.push(alert("gift-cards-not-issued", "danger", `${plural(giftCardsMissing.length, "paid gift card order has", "paid gift card orders have")} no gift card yet`,
    `The buyer paid but no gift card code was created: ${list(giftCardsMissing)}. Make the card in Gift cards › Give a gift card and email it, then note it on the order.`, giftCardsMissing));

  const oversold = orders.filter((o) => o.oversold && o.paymentStatus === "paid" && !isFinished(o));
  if (oversold.length) out.push(alert("oversold", "warning", `${plural(oversold.length, "paid order was", "paid orders were")} oversold`,
    `More copies were sold than were in stock: ${list(oversold)}. Restock or contact the customer.`, oversold));

  const late = orders.filter((o) => o.paymentStatus === "paid" && !isFinished(o) && !o.isTest && (!o.items?.length || physicalItems(o).length > 0) && !waitingPreorderLines(o, o.operations || {}, new Date(now)).length && shipAge(o, now) >= SHIP_LATE_MS);
  if (late.length) out.push(alert("ship-late", "warning", `${plural(late.length, "paid order has", "paid orders have")} waited over 3 days to ship`,
    `Oldest first: ${list(late.sort((a, b) => shipAge(b, now) - shipAge(a, now)))}.`, late));

  const manual = orders.filter((o) => o.paymentStatus === "pending" && age(o, now) >= MANUAL_LATE_MS && o.status !== "cancelled");
  if (manual.length) out.push(alert("manual-pending", "info", `${plural(manual.length, "order is", "orders are")} still waiting for a manual payment`,
    `${US_SHOP ? "Bank transfer" : "e-Transfer"} / cash orders with no payment after 2 days: ${list(manual)}. Confirm the payment or cancel the order.`, manual));

  const uncertain = orders.filter(o => o.operations?.labelPurchasePending === true);
  if (uncertain.length) out.push(alert("label-purchase-uncertain", "danger", `${plural(uncertain.length, "label purchase needs", "label purchases need")} reconciliation`, `Check the existing transaction in Shippo before retrying: ${list(uncertain)}. An uncertain purchase may already have charged for a label.`, uncertain));
  // Shippo label refunds asked for from Order detail (followed by the server every 15 minutes).
  const labelRefund = labelRefundProblems(orders, now);
  if (labelRefund.rejected.length) out.push(alert("label-refund-rejected", "warning", `Shippo rejected ${plural(labelRefund.rejected.length, "label refund", "label refunds")}`,
    `The carrier scanned or used the label, so Shippo won't refund it: ${list(labelRefund.rejected)}. Contact Shippo support if the parcel never went out.`, labelRefund.rejected));
  if (labelRefund.stale.length) out.push(alert("label-refund-stale", "info", `${plural(labelRefund.stale.length, "label refund is", "label refunds are")} still pending after 30 days`,
    `Check them in Shippo: ${list(labelRefund.stale)}.`, labelRefund.stale));
  // A queued email's newest row is its outcome: one later sent (or stopped) by the retry queue no longer alarms.
  const current = currentRows(emailLog);
  const queuedEmails = current.filter(e => e.status === "queued");
  if (queuedEmails.length) out.push({ id: "email-queued", tone: "warning", title: `${plural(queuedEmails.length, "email is", "emails are")} waiting to be sent again`, detail: "The shop keeps trying by itself. Check Emails, then press Retry now.", orderIds: queuedEmails.map(e => String(e.outboxId)), action: "notifications" });
  const failedEmails = current.filter(e => ["failed", "bounced", "complained"].includes(e.status) && now - Date.parse(e.at || "") <= 7 * DAY);
  // One job, one alert (calmer admin plan): emails that failed and ones waiting to go again both open Email deliveries.
  if (queuedEmails.length && failedEmails.length) {
    const queued = out.pop()!;
    const total = queuedEmails.length + failedEmails.length;
    out.push({ id: "email-problems", tone: "warning", title: `${total} emails need a look`,
      detail: `${failedEmails.length} didn't go through and ${queuedEmails.length} ${queuedEmails.length === 1 ? "is" : "are"} waiting to go again. Check Emails.`,
      orderIds: [...failedEmails.map(e => String(e.id || e.at)), ...queued.orderIds], action: "notifications" });
  } else if (failedEmails.length) out.push({ id: "email-failed", tone: "warning", title: `${plural(failedEmails.length, "email", "emails")} didn't go through`, detail: "See which ones, fix what stopped them, then send them again.", orderIds: failedEmails.map(e => String(e.id || e.at)), action: "notifications" });
  return out;
}

// The nightly backup failed or is overdue (systemStatus/backup, written by nightlyFirestoreBackup).
// "Not recorded yet" is not an alarm: the first run after deploying records it.
export function backupAlert(record: BackupRecord | undefined, now = Date.now(), weekly?: boolean): AdminAlert | null {
  if (!record) return null;
  const view = describeBackup(record, now, weekly);
  if (view.tone !== "danger" && view.tone !== "warning") return null;
  return { id: "backup", tone: view.tone === "danger" ? "danger" : "warning", title: view.label, detail: view.detail, orderIds: [], action: "backups" };
}

// A refresh that could not read part of what the alerts need must say so: an empty list would
// otherwise look like "nothing is wrong".
export function checkFailedAlert(failedParts: string[]): AdminAlert | null {
  if (!failedParts.length) return null;
  return { id: "alerts-check-failed", tone: "warning", title: "Couldn't finish checking for problems",
    detail: `The alerts could not read ${failedParts.join(" and ")}, so a problem there may not be shown. Check your connection and try again.`, orderIds: [], action: "retry" };
}

// Alerts from the saved store settings (not orders): test mode left on refuses real cards.
export function settingsAlerts(settings: any): AdminAlert[] {
  if (settings?.payments?.testMode !== true) return [];
  return [{ id: "test-mode", tone: "warning", title: "Test mode is on, so real cards are refused",
    detail: `Customers can't pay you yet, and every order is marked as a test. Switch it off before you sell.`, orderIds: [], action: "payments" }];
}

// The inventory app link (systemStatus/inventoryLink, written by functions inventoryLinkSweep): only
// once the owner switched sales on. Plain words; the Inventory page's link panel has the detail.
/**
 * A shop whose cards go through Colophon (plan 7.9): a banner on every admin page while something on the press's
 * Stripe account is past its deadline, which means Stripe has paused cards or payouts. Hiding it lasts until what is
 * missing changes. Nothing for Square, or when the account couldn't be read.
 */
export function cardAccountAlert(answer: PlatformPaymentsAnswer | null | undefined): AdminAlert | null {
  if (!answer || answer.provider === "square") return null;
  // Not late yet: say so while there is still time. Only for an account that already takes cards; before that, Set up
  // your shop asks for the same details.
  if (answer.pastDue !== true) {
    const line = answer.chargesEnabled === true ? needsLine(answer) : null;
    if (!line) return null;
    return {
      id: "card-account-needs", tone: "warning", title: answer.deadline ? `Stripe needs details by ${dueDateText(answer.deadline)}` : "Stripe needs a few details", // Stripe shops only
      detail: `${line} Send them in time so your payments aren't paused. Open Payments and press ${CONTINUE_WITH_STRIPE}.`,
      orderIds: [], key: [...(answer.needs ?? []).map((n) => n.words), answer.deadline || ""].join("|"), action: "cardAccount",
    };
  }
  const late = (answer.needs ?? []).filter((n) => n.pastDue).map((n) => n.words);
  return {
    id: "card-account-past-due",
    tone: "danger",
    title: "Stripe has paused your payments", // Stripe shops only
    detail: `${needsLine(answer) ?? "Stripe needs a few more details, and the deadline has passed."} Open Payments and press ${CONTINUE_WITH_STRIPE}.`, // Stripe shops only
    orderIds: [],
    key: late.join("|") || "past-due",
    action: "cardAccount",
  };
}

/**
 * This month's Colophon bill looks set to pass the owner's amount (the platform's daily check, which emails them too):
 * an alert until the month ends, or until they raise the amount past where the month is heading (the platform then
 * takes the heads-up off the plan document). Hiding it lasts the month. `now` picks the month (UTC, as billing counts).
 */
export function billHeadsUpAlert(plan: Pick<PlatformPlan, "headsUp"> | null | undefined, now = Date.now()): AdminAlert | null {
  const h = plan?.headsUp;
  if (!h || h.month !== new Date(now).toISOString().slice(0, 7)) return null;
  return {
    id: "bill-heads-up",
    tone: "warning",
    title: `This month's bill may pass ${h.limit}`,
    detail: `It's heading for about ${h.projected} before tax. See where the cost goes, or change the amount, in Billing.`,
    orderIds: [],
    key: `${h.month}|${h.limit}`,
    action: "billing",
  };
}

/**
 * The files note (Digital D3b): this month the shop's photos and files cost more than $5 to keep. Shown for the rest of
 * that month; big download files and videos are the usual cause.
 */
export function storageCostAlert(plan: Pick<PlatformPlan, "storageNote"> | null | undefined, now = Date.now()): AdminAlert | null {
  const n = plan?.storageNote;
  if (!n || n.month !== new Date(now).toISOString().slice(0, 7)) return null;
  return {
    id: "storage-cost",
    tone: "info",
    title: `Your files cost ${n.amount} to keep this month`,
    detail: `You keep ${n.size} of photos and files. Big download files and videos add up: remove versions you no longer sell, or see where the cost goes in Billing.`,
    orderIds: [],
    key: `${n.month}|${n.amount}`,
    action: "billing",
  };
}

/** An app that stopped, or orders an app never got (appTrouble.ts). Hiding it lasts until which apps, or how many orders, change. */
export function appAlert(apps: AppInTrouble[]): AdminAlert | null {
  if (!apps.length) return null;
  const stopped = apps.filter((a) => a.why === "stopped");
  const [one] = apps;
  const key = apps.map((a) => `${a.id}:${a.why}:${a.why === "left" ? a.left : ""}`).join("|");
  const waiting = (n: number) => (n ? ` ${plural(n, "order is", "orders are")} still to go.` : "");
  const common = { id: "app-trouble", tone: "warning" as const, orderIds: [], key, action: "apps" as const };
  if (apps.length > 1) {
    return { ...common, title: stopped.length === apps.length ? `${apps.length} apps have stopped` : `${apps.length} apps need you`, detail: `${apps.slice(0, 3).map((a) => a.name).join(", ")}${apps.length > 3 ? ` and ${apps.length - 3} more` : ""}. Each one's page says what to do.` };
  }
  if (one.why === "stopped") return { ...common, app: one.id, title: `${one.name} has stopped`, detail: `${one.problem || "Connect it again to carry on."}${waiting(one.left)}` };
  return { ...common, app: one.id, title: `${plural(one.left, "order", "orders")} didn't reach ${one.name}`, detail: "Everything else went. Open it to see why, and send them again." };
}

/** Labels bought in the stockroom that the website refused for an order (the link's `shipmentIssues`). */
export function inventoryLinkAlerts(state: any): AdminAlert[] {
  if (!state || typeof state.startDay !== "string" || !state.startDay) return [];
  const out: AdminAlert[] = [];
  for (const issue of Array.isArray(state.shipmentIssues) ? state.shipmentIssues : []) {
    if (!issue?.orderId) continue;
    out.push({ id: `inventory-label-${issue.orderId}`, tone: "warning", title: `A label bought in the stockroom wasn't used for order ${issue.orderId}`,
      detail: `${issue.reason || "The website refused it."} Sort it out on the order, then mark the parcel shipped again in the stockroom.`, orderIds: [issue.orderId], action: "order" });
  }
  return out;
}

// Changes whenever the set of problems changes, so a dismissed alert comes back
// when a new order (or, for alerts about books, a new change) joins it.
export function alertSignature(a: AdminAlert): string {
  return `${a.id}:${[...a.orderIds].sort().join(",")}${a.key ? `:${a.key}` : ""}`;
}

/**
 * Running low, size by size (products round two, step 16): one alert listing every size, colour or product at or
 * below its low point (`runningLow` in inventoryInsights.ts). Hiding it lasts until the list changes.
 */
export function lowStockAlert(rows: LowRow[]): AdminAlert | null {
  if (!rows.length) return null;
  const name = (r: LowRow) => `${r.title}${r.edition ? ` (${r.edition})` : ""}: ${r.state === "out" ? "sold out" : `${r.stock} left`}`;
  const shown = rows.slice(0, 3).map(name).join(", ");
  const out = rows.filter((r) => r.state === "out").length;
  return {
    id: "low-stock", tone: "warning", action: "stock", orderIds: [],
    title: rows.length === 1 ? "1 item is running low" : `${rows.length} items are running low${out ? ` (${out} sold out)` : ""}`,
    detail: rows.length > 3 ? `${shown} and ${rows.length - 3} more.` : `${shown}.`,
    key: rows.map((r) => `${r.key}=${r.state}`).join(","),
  };
}
