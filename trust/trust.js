// The trust page (plan 14.2): where a press's data lives, who can see it, who handles it, backups, and what happens if
// Colophon closes, in plain words. Every promise names a `proof`: a place in this repository where the promise is kept
// (a file and the words that must be in it), and trust.test.js fails when the place or the words are gone. So the page
// cannot promise something the code stopped doing. Every company that handles data is listed with what it handles.
//
// The terms page (terms/terms.js) holds the legal words; this page is the short, friendly answer to "can I trust this?".
import { BACKUP_KEEP_DAYS, PRIVACY_CONTACT, SHUTDOWN_NOTICE_DAYS } from "../terms/terms.js";

export const DRAFT = false;

export const PROMISES = Object.freeze([
  {
    id: "own-copy",
    title: "Your shop is walled off from every other",
    words: "Every shop's products, orders and customers sit in their own walled-off space. They are never mixed with another shop's, and nobody signed in to another shop can reach them.",
    proof: { file: "apps/shop/firestore.rules", pattern: "match /shops/{shopId}" },
  },
  {
    id: "canada",
    title: "Your shop is stored mostly in Canada",
    words: "Each shop's orders, customers and photos are kept in Montréal. Sign-in details and some stockroom records are kept in the United States. Some companies that help us, such as those that send email or run the AI, work in the United States or other countries. They get only what their job needs.",
    proof: { file: "setup/steps.js", pattern: 'REGION = "northamerica-northeast1"' },
  },
  {
    id: "cards",
    title: "We never see your customers' card numbers",
    words: "Card details go straight to the payment company. Colophon's own code never receives or stores them.",
    proof: { file: "help/articles.js", pattern: "never sees a card number" },
  },
  {
    id: "backups",
    title: "Your shop is backed up every night",
    words: `A copy of your shop is saved every night and kept for ${BACKUP_KEEP_DAYS} days. Once a month we restore one to a scratch copy to prove it works, then delete the scratch copy.`,
    proof: { file: "services/health/restoreDrill.js", pattern: "runRestoreDrill" },
  },
  {
    id: "keep-times",
    title: "We don't keep records longer than we need them",
    words: "Old logs and requests are deleted on a schedule. Orders and billing records are kept for at least six years, because the tax office can ask for them.",
    proof: { file: "docs/keep-times.md", pattern: "at least six years" },
  },
  {
    id: "sales-count",
    title: "We count your orders, never your customers",
    words: "We see how many orders your shop gets, the amount of each card payment and two totals for the day, so we can offer help when a shop goes quiet. Who bought and what they bought is never part of it.",
    proof: { file: "control-room/sales.js", pattern: "Two numbers a day, never who" },
  },
  {
    id: "staff-sign-in",
    title: "Only our own team can look inside a shop",
    words: "They look to help you, to fix a problem, or to check a shop is safe and follows the rules. They sign in with Google again every 12 hours, and changing anything needs your yes first. Every visit is written in your shop's log.",
    proof: { file: "control-room/supportAccess.js", pattern: "logged the visit" },
  },
  {
    id: "closing",
    title: "If Colophon ever closes, you get a way out",
    words: `You get at least ${SHUTDOWN_NOTICE_DAYS} days' notice, your shop keeps working meanwhile, you can download every book, order and customer, and you can take over your own copy of the shop.`,
    proof: { file: "terms/terms.js", pattern: "SHUTDOWN_NOTICE_DAYS = 90" },
  },
]);

/**
 * How we keep shops running (legal protection plan part 6): what we do so a shop keeps selling, each kept somewhere in
 * the repository like the promises above. A goal, never a promise of money back (terms/terms.js).
 */
export const RUNNING = Object.freeze([
  {
    id: "target",
    title: "We aim for 99.5% of the time",
    words: "That's our goal for every month. The status page shows how we're doing and every past problem, with a short note on what happened.",
    proof: { file: "terms/terms.js", pattern: "99.5% of the time each month" },
  },
  {
    id: "checks",
    title: "Every shop is checked every 15 minutes",
    words: "We check your pages, your checkout, your payments and last night's backup. A failing check reaches a person by email.",
    proof: { file: "services/health/runner.js", pattern: "CONFIRM_RUNS" },
  },
  {
    id: "updates",
    title: "Updates go to our test shop first",
    words: "A new version reaches our own test shop before yours. If shops start having trouble right after an update, updates stop by themselves until a person looks.",
    proof: { file: "services/health/releaseGuard.js", pattern: "RELEASE_STOPPED" },
  },
  {
    id: "outages",
    title: "When something breaks, we tell you",
    words: "If a problem touches your shop, you get an email when we start fixing it and another when it's fixed. The status page says the same.",
    proof: { file: "services/email/pressTemplates.js", pattern: "\"problem-fixed\"" },
  },
  {
    id: "paid-orders",
    title: "No paid order slips through",
    words: "If a card was charged but the order didn't finish, your shop emails you within 15 minutes, and we check every shop again each day.",
    proof: { file: "services/health/paidNoOrder.js", pattern: "dailyPaidNoOrder" },
  },
  {
    id: "bring-back",
    title: "You can bring things back yourself",
    words: "Deleted products, customers or orders by mistake? Pick a night in Backups and bring them back. Nothing you added since is removed.",
    proof: { file: "apps/shop/functions/backupRestore.js", pattern: "restoreFromBackup" },
  },
]);

/** Everyone who handles press data for Colophon, and exactly what they handle. */
export const COMPANIES = Object.freeze([
  { name: "Google", handles: "Your shop's website, records and photos, kept in Montréal. Sign-in details and some stockroom records, kept in the United States." },
  { name: "Stripe", handles: "Your customers' card payments, into your own Stripe account. Colophon does not hold your money." },
  { name: "Google's AI service (only while AI is on for your shop)", handles: "Your question to the Helper and what the job needs, such as a product, a photo, a receipt or a message to answer. Never used to train AI." },
  { name: "Our email sender", handles: "Order and account emails sent in your shop's name: the recipient's address and the message." },
  { name: "Twilio (only if you turn on text reminders)", handles: "The client's mobile number and the reminder text." },
  { name: "Shippo (only if you turn on shipping labels)", handles: "The delivery address of the order being shipped." },
  { name: "Chit Chats (only if you turn on Chit Chats shipping)", handles: "The recipient's name, delivery address and parcel details." },
  { name: "Plaid (only if you turn on bank feed)", handles: "Read-only bank account transactions you choose to connect for bookkeeping." },
  { name: "Intuit QuickBooks (only if you turn on bookkeeping sync)", handles: "Daily sales, refunds, card fees and payout totals." },
  { name: "Mailchimp (only if you connect it)", handles: "Subscribers' email addresses, opt-out changes and what those subscribers bought." },
  { name: "Klaviyo or MailerLite (only if you connect one)", handles: "Subscribers' email addresses and opt-out changes. Klaviyo also gets what those subscribers bought." },
  { name: "Stallion Express (only if you connect it)", handles: "The name, address and items of orders you post." },
  { name: "Make, or another app you choose (only if you connect one)", handles: "Your orders, with the customer's name, contact details and address." },
  { name: "Discord or Slack (only if you connect one)", handles: "Each order's number, items and total. Never your customers' details." },
  { name: "tawk.to (only if you add live chat)", handles: "The page a visitor is on and what they type, once they've accepted cookies." },
  { name: "Meta, Pinterest or TikTok (only if you turn on social channels)", handles: "Your public product catalogue and posts you choose to publish." },
  { name: "Zapier (only if you connect Zapier)", handles: "Your orders, with the customer's name, contact details and address, for the steps you set up there." },
]);

export const CONTACT = PRIVACY_CONTACT;
