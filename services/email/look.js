// What each platform email looks like at a glance: the colour of its top tile, the small round picture on it and, for
// money, the amount in large type. One table for every kind, so the words in templates.js stay words. Colours follow the
// admin: apricot needs you, mint money and good news, sky how things work, lilac people. `catalog.test.js` fails when a
// kind has no look. The pictures are site/mail/*.png (scripts: site/mail/README.md), served from the platform's own site;
// a mail app that hides pictures still shows the tile and its words.
export const TILES = Object.freeze({ mint: "#a9e8c6", apricot: "#ffcca2", sky: "#b0dcff", lilac: "#f0c7f9" });

const price = (d) => d.price;
/** kind: [tile, picture, the amount in large type] */
export const LOOKS = Object.freeze({
  "owner-welcome": ["mint", "shop"], "app-added": ["mint", "shop"], "sign-in-link": ["sky", "key"], "sign-in-code": ["sky", "key"],
  "shop-starting": ["mint", "shop"], "setup-ending": ["apricot", "clock"], "waitlist-invite": ["lilac", "gift"], invite: ["lilac", "people"],

  "trial-ending": ["apricot", "clock"], "card-needed": ["apricot", "card"], "payment-failed": ["apricot", "card", price],
  "payment-needs-confirming": ["apricot", "card", price], "payment-received": ["mint", "check", price], "bill-paid": ["mint", "receipt", price],
  "bills-for-bookkeeper": ["mint", "receipt"], "card-changed": ["sky", "card"], "helper-limit": ["apricot", "chat"], "card-expiring": ["apricot", "card"],
  "bill-heads-up": ["apricot", "receipt", (d) => d.projected], "shop-reopened": ["mint", "shop"], "cancel-undone": ["mint", "check"],
  "trial-longer": ["mint", "clock"], "free-months": ["lilac", "gift"], "money-back": ["mint", "card", (d) => d.amount], "bill-let-go": ["mint", "receipt", (d) => d.amount],
  "season-pause-started": ["sky", "clock"], "season-pause-ended": ["mint", "shop"], "subscription-cancelled": ["apricot", "clock"],
  "subscription-ended": ["apricot", "shop"], "payments-past-due": ["apricot", "alert"], "plan-changed": ["mint", "check"],

  "domain-live": ["mint", "globe"], "free-address-live": ["mint", "globe"], "domain-expiring": ["apricot", "globe"],
  "domain-not-pointing": ["apricot", "globe"], "domain-unfinished": ["apricot", "globe"], "domain-bought": ["lilac", "globe"], "domain-ready-to-switch": ["mint", "globe"], "own-email-paused": ["apricot", "mail"],

  "app-closing-soon": ["apricot", "clock"], "app-closed": ["sky", "download"], "app-download-ending": ["apricot", "download"],
  "app-records-deleted": ["sky", "bin"], "shop-closed": ["apricot", "download"], "shop-deletion-warning": ["apricot", "alert"],
  "shop-deleted": ["sky", "bin"], "data-export-ready": ["mint", "download"], "account-deleted": ["sky", "bin"],

  "new-device": ["sky", "shield"], "recovery-asked": ["apricot", "shield"], "recovery-received": ["sky", "shield"],
  "recovery-stopped": ["apricot", "shield"], "recovery-approved": ["mint", "shield"], "recovery-denied": ["apricot", "shield"],
  "recovery-applied": ["mint", "shield"], "support-access-request": ["lilac", "people"],

  "terms-changed": ["sky", "page"], "platform-fee-changing": ["sky", "receipt"], "press-message": ["sky", "mail"], "shop-card": ["apricot", "gift"], "story-ask": ["lilac", "chat"], "shop-news": ["sky", "mail"], "waitlist-news": ["mint", "mail"], "shop-notice": ["apricot", "mail"],
  "problem-started": ["apricot", "alert"], "problem-fixed": ["mint", "check"], "work-planned": ["sky", "clock"], "work-off": ["mint", "check"], "newsletter-paused": ["apricot", "mail"],
  "payments-moved": ["sky", "card"], "payments-switched": ["mint", "card"], "payout-schedule-changed": ["sky", "clock"], "cards-work": ["mint", "card"],
  "chitchats-waiting": ["apricot", "parcel"],

  "support-received": ["lilac", "chat"], "report-received": ["sky", "shield"], "report-decided": ["sky", "shield"], "privacy-answer": ["sky", "shield"], "support-reply": ["lilac", "chat"], "support-note": ["lilac", "chat"],
  "quiet-shop": ["lilac", "chat"], "first-sale-tips": ["mint", "gift"], "trial-tip": ["sky", "check"], "shop-checkup": ["mint", "check"],

  "support-new": ["lilac", "chat"], "recovery-new": ["apricot", "shield"], "health-alert": ["apricot", "alert"],
  "paid-no-order": ["apricot", "card"], "release-stopped": ["apricot", "alert"], "job-late": ["apricot", "clock"],
  "backup-access-used": ["apricot", "key"], "apps-deleting-soon": ["apricot", "bin"], "banned-scan": ["apricot", "shield"],
  "weekly-summary": ["mint", "receipt"], "morning-note": ["apricot", "receipt"], "campaign-limit": ["apricot", "card"], "chitchats-late": ["apricot", "parcel"], "switch-stuck": ["apricot", "card"],
});

/** The kinds whose good news and bad news share one name: the look follows the news. */
const TURNED = {
  "health-alert": (d) => (d.state === "recovered" ? ["mint", "check"] : null),
  "shop-checkup": (d) => (d.lines?.some((l) => l.state === "fix") ? ["apricot", "shop"] : null),
};

/** What `layout` needs to draw a kind: { tile, picture, figure }. An unknown kind keeps the plain mint tile. */
export function lookFor(kind, data = {}, settings = {}) {
  const [tile = "mint", picture = "", figure] = TURNED[kind]?.(data ?? {}) ?? LOOKS[kind] ?? [];
  const home = String(settings.platformUrl ?? "").replace(/\/+$/, "");
  return {
    tile: TILES[tile],
    picture: picture && /^https:\/\/[^\s<>"']+$/.test(home) ? `${home}/mail/${picture}.png` : "",
    figure: String(figure?.(data ?? {}) ?? "").slice(0, 40),
  };
}

const TILE = /<!--colophon-tile-->[\s\S]*?<!--\/colophon-tile-->/g;
/** Every template in `templates`, dressed for its kind: the top tile takes its colour, picture and amount. */
export function dressed(templates, tileHtml) {
  return Object.fromEntries(Object.entries(templates).map(([kind, words]) => [kind, (data, context) => {
    const parts = words(data, context);
    const look = lookFor(kind, data, context?.settings);
    return { ...parts, html: parts.html.replace(TILE, () => tileHtml(parts.subject, look)) };
  }]));
}
