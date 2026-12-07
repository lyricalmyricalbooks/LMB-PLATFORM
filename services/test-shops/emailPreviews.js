// Read-only email previews for the platform's own test shops (Pillar T3).
// Renders the exact plain-English lifecycle emails a customer receives (welcome, trial tips,
// monthly invoice, and payment declined) so they can be inspected in Control Room without sending mail.
import { currencyOf, moneyWords } from "../billing/currencies.js";
import { siteUrlOf } from "../domains/names.js";

/** Returns the 6 rendered lifecycle email previews for one test shop. */
export function buildTestShopEmailPreviews(row, { settings = null, now = new Date() } = {}) {
  if (row?.testShop !== true) throw new Error("Email previews are only available for test shops.");
  const pressName = row.pressName || row.shopId;
  const to = row.ownerEmail || "owner@example.com";
  const siteUrl = siteUrlOf(row);
  const adminUrl = `${siteUrl}/admin`;
  const currency = String(currencyOf(row, settings ?? {})).toUpperCase();
  const money = (cents) => moneyWords(cents, currency, settings ?? {});
  const monthLabel = new Intl.DateTimeFormat("en-CA", { month: "long", year: "numeric", timeZone: "America/Toronto" }).format(now);

  return [
    {
      id: "owner-welcome",
      kind: "Welcome",
      timing: "Sent right after sign-up",
      to,
      subject: `Your shop ${pressName} is ready`,
      previewText: "Open your admin to pick your look and add your first product.",
      bodyLines: [
        `Welcome to ${pressName}. Your shop and stockroom are ready.`,
        `Your free web address is ${siteUrl}, and your shop starts private until you open it.`,
        "Open your admin below to follow the setup steps at your own pace.",
      ],
      ctaLabel: "Open your admin",
      ctaUrl: adminUrl,
    },
    {
      id: "trial-day-3",
      kind: "Trial tip",
      timing: "Day 3 of 14-day free trial",
      to,
      subject: `Three quick steps to get ${pressName} ready`,
      previewText: "Add your first item, check shipping prices, and place a practice order.",
      bodyLines: [
        `You're three days into your free trial for ${pressName}.`,
        "Most shops open in under twenty minutes once their first item, shipping prices, and payout account are set.",
        "Nothing is charged until your trial ends, and you can place a practice order while your shop stays private.",
      ],
      ctaLabel: "Continue setup",
      ctaUrl: `${adminUrl}#overview`,
    },
    {
      id: "trial-day-7",
      kind: "Trial check-in",
      timing: "Day 7 of 14-day free trial",
      to,
      subject: `Halfway through your free trial for ${pressName}`,
      previewText: "Choose your web address and review your store policies before opening.",
      bodyLines: [
        `Your free trial for ${pressName} is halfway through.`,
        "When you're ready, connect a web address you own under Settings › General or keep your free address.",
        "Reply to this email any time if you'd like help moving products over.",
      ],
      ctaLabel: "Review your checklist",
      ctaUrl: `${adminUrl}#overview`,
    },
    {
      id: "trial-day-12",
      kind: "Trial ending",
      timing: "Day 12 of 14-day free trial (2 days left)",
      to,
      subject: `Two days left on your free trial for ${pressName}`,
      previewText: "Add a card or choose pay as you sell so your shop stays open.",
      bodyLines: [
        `Your 14-day free trial for ${pressName} ends in 2 days.`,
        `Choose Monthly (${money(375)} with your founding discount) or Pay as you sell (1.5% only when you make a sale).`,
        "If you're not ready yet, nothing is deleted — your shop simply pauses until you add a card.",
      ],
      ctaLabel: "Open Plan & billing",
      ctaUrl: `${adminUrl}#settings/plan`,
    },
    {
      id: "monthly-invoice",
      kind: "Monthly bill",
      timing: "Sent after each monthly charge",
      to,
      subject: `Your ${monthLabel} bill for ${pressName}`,
      previewText: `Paid ${money(1195)} for ${monthLabel}.`,
      bodyLines: [
        `Thanks — we received your ${monthLabel} payment of ${money(1195)} for ${pressName}.`,
        "Your plan fee and last month's running costs are included on one bill.",
        "You can view or print any past bill at any time from Settings › Billing.",
      ],
      ctaLabel: "View bills",
      ctaUrl: `${adminUrl}#settings/billing`,
    },
    {
      id: "payment-declined",
      kind: "Payment problem",
      timing: "Sent if a monthly card charge is declined",
      to,
      subject: `We couldn't take this month's payment for ${pressName}`,
      previewText: "Your shop stays open while we retry. Update your card to keep it open.",
      bodyLines: [
        `We tried to charge your card for ${pressName}, but the bank declined it.`,
        "Your shop stays open while we try again over the next few days.",
        "Open Billing below to update your card or press Pay now.",
      ],
      ctaLabel: "Update your card",
      ctaUrl: `${adminUrl}#settings/billing`,
    },
  ];
}
