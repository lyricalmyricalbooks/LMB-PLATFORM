// Every automatic email Colophon sends (control room › Emails, plan of 8 December 2026): each kind in templates.js with
// its plain name, the section it sits in, when it goes, who gets it, and sample words so the control room can draw it.
// `catalog.test.js` fails when a template has no entry here, or an entry no template, or a sample doesn't draw, so the
// Emails page can never fall behind the app.
//
// `to`: "owner" (the shop's owner or the person on the account), "person" (someone who isn't an owner yet: a sign-in,
// an invite, the waitlist), "you" (the platform's own address). `pausable`: a friendly extra the control room may pause;
// anything about money, signing in, safety or the terms always sends.
import { TEMPLATES, withIdentity } from "./templates.js";
import { TEMPLATES_FR } from "./templatesFr.js";

/** Emails whose words carry a way in, or everything held about somebody: only the subject is ever kept (the sent log), and they never wait (waiting.js). */
export const NO_COPY = Object.freeze(new Set(["sign-in-link", "sign-in-code", "invite", "waitlist-invite", "data-export-ready", "recovery-approved", "recovery-applied", "support-access-request", "privacy-answer"]));

export const SECTIONS = Object.freeze([
  ["signing-up", "Signing up"],
  ["bills", "Trial & bills"],
  ["address", "Web address"],
  ["closing", "Closing & data"],
  ["safety", "Account safety"],
  ["notices", "Notices"],
  ["tips", "Help & tips"],
  ["you", "To you"],
]);

export const TO_WORDS = Object.freeze({ owner: "Owner", person: "The person", you: "You" });

const L = "https://colophon.example/account";
// The times a job writes down reach an email as the computer wrote them, so the samples do too.
const moment = (n, time) => `${new Date(Date.UTC(2026, 11, 8 + n)).toISOString().slice(0, 10)}T${time}:00.000Z`;
// Dates in the samples read the way the real emails write them (services/billing dateText), not as 2026-12-08.
const day = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(Date.UTC(2026, 11, 8 + n, 12)));

// A letter as the writer sends it (control-room/letters.js).
const LETTER = {
  subject: "Send a gift card by email, on the day", line: "New in your shop, and it takes a minute to try.", stop: L,
  blocks: [
    { kind: "tile", title: "Send a gift card by email", tint: "sky", picture: "https://colophon.example/mail/art-gift-sky.png" },
    { kind: "words", text: "Hello Sam,\n\nYour customers can now pick the day a gift card arrives." },
    { kind: "button", words: "Try it in your shop", link: L },
  ],
};

/** [kind, name, section, when it goes, to, sample data, pausable?] */
const ROWS = [
  ["owner-welcome", "Your shop is ready", "signing-up", "The shop is made, with links to its admin and stockroom", "owner", { links: { shopAdmin: L, stockroom: L } }],
  ["app-added", "A new app is ready", "signing-up", "A plan change adds the website or the stockroom", "owner", { links: { stockroom: L } }],
  ["sign-in-link", "Sign-in link", "signing-up", "Someone asks to sign in with a link", "person", { link: L }],
  ["sign-in-code", "Sign-in code", "signing-up", "Someone signs in at the front door", "person", { code: "418203" }],
  ["shop-starting", "Your shop is starting", "signing-up", "A sign-up waited in the day's line and its shop starts", "person", { pressName: "Moth Press", link: L }],
  ["setup-ending", "Your setup is kept until…", "signing-up", "30 and 7 days before an unfinished setup is cleared", "person", { pressName: "Moth Press", daysLeft: 7, date: day(7), link: L }],
  ["waitlist-invite", "Waitlist invite", "signing-up", "You press Invite on the waitlist", "person", { link: L, trialDays: 14 }],
  ["invite", "Invite to a shop's team", "signing-up", "An owner invites someone to their team", "person", { pressName: "Moth Press", invitedBy: "Sam Reyes", roleWords: "staff", link: L, days: 7 }],

  ["trial-ending", "Trial ending", "bills", "3 days before the free trial ends", "owner", { planName: "Shop", price: "$5.00", date: day(3), link: L, hasCard: false, estimate: "$5.62", running: "$0.62" }],
  ["card-needed", "Shop paused, card needed", "bills", "The trial ended with no card", "owner", { link: L }],
  ["payment-failed", "Payment didn't go through", "bills", "A monthly payment is declined", "owner", { price: "$7.40", nextTry: day(3), link: L }],
  ["payment-needs-confirming", "Bank wants a payment confirmed", "bills", "The bank asks the owner to confirm this month's payment", "owner", { price: "$7.40", link: L }],
  ["payment-received", "Payment went through after a problem", "bills", "A payment that had failed goes through", "owner", { price: "$7.40", link: L, bill: L }],
  ["bill-paid", "Receipt for a paid bill", "bills", "Every paid bill with money on it", "owner", { price: "$7.40", number: "C-0042", paidOn: day(0), from: day(-30), to: day(0), tax: "$0.96 HST", bill: L, link: L, planName: "Shop" }],
  ["bills-for-bookkeeper", "Bills for a bookkeeper", "bills", "The owner sends bills to their bookkeeper", "person", { bills: [{ date: day(-30), number: "C-0041", amount: "$7.40", tax: "$0.85", url: L }, { date: day(0), number: "C-0042", amount: "$8.05", tax: "$0.93", url: L }] }],
  ["card-changed", "Card that pays changed", "bills", "A card is added or made the one that pays", "owner", { card: "Visa ending 4242", link: L }],
  ["helper-limit", "Shop helper near its limit", "bills", "The month's helper use passes 80% of the owner's limit", "owner", { month: "December 2026", limit: "$5.00", link: L }],
  ["card-expiring", "Card runs out soon", "bills", "The card on file runs out within a month", "owner", { card: "Visa ending 4242", date: day(20), month: "December", link: L }],
  ["bill-heads-up", "Bill heads-up", "bills", "This month's bill looks set to pass the owner's amount", "owner", { month: "December", projected: "$31.20", limit: "$25", link: L }],
  ["shop-reopened", "Shop open again", "bills", "A card reopens a paused shop", "owner", { card: "Visa ending 4242", price: "$7.40", planName: "Shop", link: L }],
  ["cancel-undone", "Plan kept", "bills", "The owner keeps a plan they had cancelled", "owner", { price: "$7.40", planName: "Shop", link: L }],
  ["trial-longer", "Trial made longer", "bills", "You give a shop more days to try", "owner", { days: 14, date: day(17), hasCard: false, price: "$5.00", link: L }],
  ["free-months", "Free months", "bills", "You give a shop free months", "owner", { months: 2, worth: "$10.00", trialing: false, link: L }],
  ["money-back", "Money back", "bills", "You send back all or part of a bill", "owner", { amount: "$5.65", whole: true, billDate: day(-3), number: "COL-0042", link: L }],
  ["bill-let-go", "Bill cancelled", "bills", "You cancel a bill it hasn't paid", "owner", { amount: "$7.40", billDate: day(-20), number: "COL-0043", nextBill: true, link: L }],
  ["season-pause-started", "Season break started", "bills", "The owner pauses the shop for a season", "owner", { date: day(60), fee: "$1.48", link: L }],
  ["season-pause-ended", "Season break over", "bills", "A season's break ends, or the owner opens early", "owner", { price: "$7.40", link: L }],
  ["subscription-cancelled", "Shop will close", "bills", "The owner cancels; the shop stays open to the end of the paid month", "owner", { date: day(23), link: L }],
  ["subscription-ended", "Shop is closed", "bills", "The plan ended: cancelled, or payments failed for good", "owner", { link: L }],
  ["payments-past-due", "Card company paused payments", "bills", "Stripe still needs details after its deadline", "owner", { provider: "Stripe", needs: ["a photo ID"], link: L }],
  ["plan-changed", "Plan changed", "bills", "The owner changes plan", "owner", { planName: "Shop", price: "$7.40", link: L, everything: true }],

  ["domain-live", "Own web address is live", "address", "The owner's own web address opens the shop", "owner", { domain: "mothpress.example", link: L }],
  ["free-address-live", "Free address is live", "address", "The shop's free address works", "owner", { domain: "moth-press.colophon.example", link: L }],
  ["domain-expiring", "Web address expires soon", "address", "30 and 7 days before the web address runs out", "owner", { domain: "mothpress.example", daysLeft: 7, date: day(7), seller: "GoDaddy", own: "moth-press.colophon.example" }],
  ["domain-not-pointing", "Web address stopped working", "address", "The web address stops opening the shop for an hour", "owner", { domain: "mothpress.example", own: "moth-press.colophon.example", link: L }],
  ["domain-unfinished", "Web address left halfway", "address", "A day and a week after the owner started, while something is left for them to do", "owner", { domain: "mothpress.example", seller: "GoDaddy", needs: "lines", left: 2, own: "moth-press.colophon.example", link: L }],
  ["domain-bought", "Their new name is bought", "address", "An hour after the name they went to buy has an owner", "owner", { domain: "mothpress.example", link: L }],
  ["domain-ready-to-switch", "Ready to switch from the old website", "address", "The padlock is ready and the old website is still open", "owner", { domain: "mothpress.example", seller: "GoDaddy", link: L }],
  ["own-email-paused", "Emails from Colophon for now", "address", "The owner's domain stops passing the sending check", "owner", { domain: "mothpress.example" }],

  ["app-closing-soon", "An app closes soon", "closing", "A plan change drops the website or stockroom", "owner", { closing: "the stockroom", date: day(23), link: L }],
  ["app-closed", "An app is closed", "closing", "A dropped app closes; its download is kept 90 days", "owner", { closing: "the stockroom", holds: "your stock, sales and reports", date: day(90), link: L }],
  ["app-download-ending", "Last days to download", "closing", "3 days before a closed app's download ends", "owner", { closing: "the stockroom", holds: "your stock, sales and reports", date: day(3), link: L }],
  ["app-records-deleted", "Closed app's records deleted", "closing", "90 days after an app closed", "owner", { closing: "the stockroom", link: L }],
  ["shop-closed", "Shop closed, download everything", "closing", "A shop closes", "owner", { date: day(90), link: L }],
  ["shop-deletion-warning", "Shop will be deleted", "closing", "30 and 7 days before a closed shop is deleted", "owner", { date: day(7), days: 7, link: L }],
  ["shop-deleted", "Shop deleted", "closing", "A closed shop is deleted", "owner", {}],
  ["data-export-ready", "Data ready to download", "closing", "A copy of the shop's data is ready", "owner", { link: L, until: day(7) }],
  ["account-deleted", "Account deleted", "closing", "Someone deletes their account", "person", { shops: [] }],

  ["new-device", "Signed in from a new device", "safety", "The account is used from a new device", "owner", { browser: "Chrome on a Mac", at: moment(0, "15:04") }],
  ["recovery-asked", "Account move asked", "safety", "Someone asks to move the account to a new address", "owner", { newEmail: "new@example.com" }],
  ["recovery-received", "Account move: we have it", "safety", "Someone asks to move an account to them", "person", { oldEmail: "old@example.com" }],
  ["recovery-stopped", "Account move stopped", "safety", "A move is stopped by either side", "person", { requestId: "R-12", by: "the old owner" }],
  ["recovery-approved", "Account move approved", "safety", "You approve a move; it waits three days", "person", { oldEmail: "old@example.com", newEmail: "new@example.com", holdUntil: moment(3, "12:00") }],
  ["recovery-denied", "Account move refused", "safety", "You refuse a move", "person", { oldEmail: "old@example.com", reason: "We couldn't check it was you." }],
  ["recovery-applied", "Account moved", "safety", "A move goes through", "person", { oldEmail: "old@example.com", newEmail: "new@example.com" }],
  ["support-access-request", "Support asks to make changes", "safety", "Support asks to open a shop's admin", "owner", { by: "Julian", reason: "To fix your shipping rates", until: day(1), link: L }],

  ["terms-changed", "Terms are changing", "notices", "30 days before new terms apply", "owner", { changes: ["A clearer refund rule."], appliesOn: day(30), link: L, billing: L }],
  ["platform-fee-changing", "Fee on each order is changing", "notices", "Before the fee on each order changes", "owner", { fromPercent: 2, toPercent: 1.5, startsOn: day(30), refunded: true, link: L }],
  ["press-message", "Important message from Colophon", "notices", "You send an important message from Messages", "owner", { words: "Colophon will be down for ten minutes on Sunday at 6 AM.", endsOn: day(5), link: L }],
  ["shop-notice", "About their shop, or a change they must know", "notices", "You send one from Messages", "owner", { ...LETTER, subject: "Our price changes on 1 March", line: "Your fee goes from CA$5 to CA$6 a month.", stop: undefined, blocks: [{ kind: "tile", title: "Our price changes on 1 March", tint: "apricot" }, { kind: "words", text: "Hello Sam,\n\nFrom 1 March the monthly fee goes from CA$5 to CA$6." }] }],
  ["problem-started", "A problem started", "notices", "You post a problem on the status page", "owner", { title: "Slow checkout", note: "We're on it.", link: L }],
  ["work-planned", "Planned work", "notices", "You plan work under Emergency", "owner", { words: "The shop admin may be slow or closed.", wordsFr: "L’administration peut être lente ou fermée.", note: "", startsAt: "2026-12-29T11:00:00.000Z", endsAt: "2026-12-29T12:00:00.000Z", zone: "America/Vancouver", link: L }],
  ["work-off", "Planned work is called off", "notices", "You call planned work off", "owner", { words: "The shop admin may be slow or closed.", wordsFr: "L’administration peut être lente ou fermée.", note: "", startsAt: "2026-12-29T11:00:00.000Z", endsAt: "2026-12-29T12:00:00.000Z", zone: "America/Vancouver", link: L }],
  ["problem-fixed", "The problem is fixed", "notices", "You mark the problem fixed", "owner", { title: "Slow checkout", note: "Everything works again.", link: L }],
  ["newsletter-paused", "Newsletter paused", "notices", "Too many bounces or spam reports", "owner", { problems: ["3 people marked it as spam"], days: 7 }],
  ["payments-moved", "Card payments moved", "notices", "You move every shop's card payments in an emergency", "owner", { to: "own", ready: true }],
  ["payments-switched", "Card company switched", "notices", "A shop finishes moving its cards to Stripe", "owner", { from: "square", to: "stripe", link: L }],
  ["payout-schedule-changed", "Payout timing changed", "notices", "Stripe changes when it pays the shop", "owner", { before: { interval: "daily", delayDays: 2 }, after: { interval: "weekly", weeklyAnchor: "friday", delayDays: 2 }, link: L }],
  ["cards-work", "Cards work", "notices", "Stripe finishes checking a new shop's details", "owner", { provider: "Stripe", link: L }],
  ["chitchats-waiting", "Chit Chats orders waiting", "notices", "Chit Chats orders wait too long or hit a problem", "owner", { late: ["#1042"], days: 3, link: L }],

  ["support-received", "Support: we have your question", "tips", "Someone writes to support", "person", { ticketId: "T-88", subject: "Shipping to the US", body: "How do I add US shipping?" }],
  ["report-received", "Report: we have it", "tips", "Someone reports a shop", "person", {}],
  ["report-decided", "Report: what we decided", "tips", "You close a report in the Inbox", "person", { words: "We asked the shop, and it has taken the picture down." }],
  ["privacy-answer", "Privacy: our answer", "tips", "You answer a privacy request in the Inbox", "person", { words: "Here is everything we hold about you. It’s all below.", copy: ["What Colophon holds about you:", "Your account", "• An account, since 2026-02-03", "• Your name: Alex Moth"] }],
  ["support-reply", "Support: our answer", "tips", "You answer from the Inbox", "person", { ticketId: "T-88", subject: "Shipping to the US", body: "Go to Settings, then Shipping, and add a zone." }],
  ["support-note", "Support: a note from us", "tips", "You write to a shop's owner from the control room", "owner", { subject: "Your web address", body: "Your web address ran out on Monday. Renew it where you bought it and it comes back by itself." }],
  ["story-ask", "Can we show your shop?", "tips", "You ask a shop from Marketing, Shop stories", "owner", { pressName: "Moth Press", orders: 100, link: L }],
  ["shop-card", "Congratulations card", "tips", "You send a card from The week", "owner", { moment: "orders", n: 100, line: "A hundred people chose your shop. That is lovely to see.", picture: null, link: L }],
  ["shop-news", "News you write", "tips", "You send one from Messages to owners who asked for news; they can stop these", "owner", LETTER],
  ["waitlist-news", "News for the waiting list", "tips", "You send one from Messages to people still waiting; they can stop these", "person", { ...LETTER, subject: "Your place at Colophon", line: "Where things stand.", blocks: [{ kind: "tile", title: "You’re still in line", tint: "mint", picture: "https://colophon.example/mail/art-letter-mint.png" }, { kind: "words", text: "Hello,\n\nThank you for waiting. The next places open in the first week of February." }] }],
  ["quiet-shop", "Checking in on a quiet shop", "tips", "A paying shop goes quiet; at most every 60 days", "owner", { pressName: "Moth Press", link: L, helpLink: L }, true],
  ["first-sale-tips", "Tips for a first sale", "tips", "You send it to a live shop with no sale yet", "owner", {}, true],
  ["trial-tip", "Setup tip during the trial", "tips", "A few times during the free trial", "owner", { subject: "add your first product", paragraphs: ["A shop with one product can take its first order."], action: "Add a product", link: L, offLink: L }, true],
  ["shop-checkup", "Monthly shop check-up", "tips", "Once a month", "owner", { lines: [{ state: "ok", words: "Your shop opens quickly." }, { state: "fix", words: "Two products have no photo.", fix: { label: "Add photos", link: L } }], offLink: L }, true],

  ["support-new", "New support request", "you", "Someone writes to support", "you", { ticketId: "T-88", subject: "Shipping to the US", body: "How do I add US shipping?", from: "owner@example.com" }],
  ["recovery-new", "Account move to review", "you", "Someone asks to move an account", "you", { requestId: "R-12", oldEmail: "old@example.com", newEmail: "new@example.com", accountFound: true, shopCount: 1 }],
  ["health-alert", "Shop health alert", "you", "A shop's health check starts failing or recovers", "you", { shopId: "moth-press", check: "checkout", state: "failing", detail: "Checkout answered 500", since: moment(0, "09:12") }],
  ["paid-no-order", "Cards charged, no finished order", "you", "The daily check finds paid cards with unpaid orders", "you", { orders: [{ pressName: "Moth Press", shopId: "moth-press", orderId: "1042", at: moment(0, "08:00") }] }],
  ["release-stopped", "Updates paused by themselves", "you", "Shops start failing right after an update", "you", { version: "2026.12.08", reason: "Two shops' checkout failed after the update.", shops: [{ shopId: "moth-press", checks: ["checkout"] }] }],
  ["job-late", "A job stopped running on time", "you", "A scheduled job is late; sent once", "you", { job: "nightly", words: "Nightly checks", every: 1440, lastRunAt: moment(-2, "03:00") }],
  ["backup-access-used", "Backup access was used", "you", "Your backup person opens or uses their sealed access", "you", { by: "Alex", action: "opened the sealed access", at: moment(0, "10:00"), reason: "Julian unreachable" }],
  ["apps-deleting-soon", "Closed apps to delete this week", "you", "Weekly, when a closed app is due to be deleted", "you", { apps: [{ shopId: "moth-press", pressName: "Moth Press", app: "the stockroom", date: day(5), overdue: false, warned: day(2) }] }],
  ["banned-scan", "Products to look at", "you", "Weekly, when a product uses words from the can't-be-sold list", "you", { products: [{ shopId: "moth-press", pressName: "Moth Press", title: "The Gun Seller", groups: "weapons", words: "gun" }] }],
  ["campaign-limit", "A campaign reached its limit", "you", "What you spent on a campaign reaches the limit you set", "you", { title: "Potters, on Instagram", place: "Instagram", spent: 15000, limit: 15000, currency: "CAD", link: L }],
  ["weekly-summary", "Your weekly summary", "you", "Every Monday morning", "you", { income: 4440, currency: "CAD", live: 6, started: ["Moth Press"], waiting: 1, lines: ["One support request"] }, true],
  ["morning-note", "Your morning", "you", "Every morning, when something needs you or was done by itself", "you", { count: 2, lines: [{ title: "Moth Press couldn't pay", why: "Their card was declined yesterday." }, { title: "A new shop is stuck being made", why: "They signed up and are waiting." }], done: 4, did: ["Close questions that are settled: 3", "Do a job that stopped again: Nightly backups"], link: L }, true],
  ["chitchats-late", "Chit Chats parcels late", "you", "Each morning, when Chit Chats orders went wrong", "you", { shops: [{ shopId: "moth-press", pressName: "Moth Press", late: ["#1042"], lateCount: 1, problems: [], problemCount: 0 }], days: 3 }],
  ["switch-stuck", "A card switch is stuck", "you", "A move to Stripe passes its days, or payouts stay paused", "you", { shops: [{ shopId: "moth-press", pressName: "Moth Press", from: "square", to: "stripe", since: day(-5) }], days: 5 }],
];

export const PLATFORM_EMAILS = Object.freeze(ROWS.map(([kind, name, section, when, to, sample, pausable = false]) => Object.freeze({
  kind, name, section, when, to, sample, pausable, french: Boolean(TEMPLATES_FR[kind]),
})));

/** The friendly extras the control room may pause. */
export const PAUSABLE_KINDS = Object.freeze(new Set(PLATFORM_EMAILS.filter((e) => e.pausable).map((e) => e.kind)));

export const emailEntry = (kind) => PLATFORM_EMAILS.find((e) => e.kind === kind) ?? null;

/**
 * One platform email drawn with its sample words, as it would go out: { subject, html, text }. `language` "fr" gives the
 * French twin where there is one. The sample shop is Moth Press, a books shop. `own` puts the owner's own words in
 * (ownWords.js), as a send does.
 */
export function previewEmail(kind, { settings, language = "en", own = (parts) => parts } = {}) {
  const entry = emailEntry(kind);
  if (!entry || !TEMPLATES[kind]) throw new Error(`There is no platform email called ${kind}`);
  const words = { settings, pressName: "Moth Press", w: (text) => text, wFr: (text) => text };
  const body = language === "fr" && entry.french ? TEMPLATES_FR[kind](entry.sample, words) : TEMPLATES[kind](entry.sample, words);
  return withIdentity(own(body), settings);
}
