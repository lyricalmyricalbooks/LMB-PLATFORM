// The control room's 14 destinations across 4 chapters (Daily, Customers, Business, Operations; mockup of 8 December 2026) and its find bar (Ctrl K or ⌘K): every page and place,
// recent pages, common actions, and shops. Plain browser JavaScript, shared by app.js and palette.test.js.
import { shopMatches } from "./shopSearch.js";

/**
 * The menu's 14 direct destinations across 4 chapters: every page of the room belongs to one, so nothing is hidden
 * behind vague buckets. `tabs` are the pills across the top of a multi-page destination.
 */
export const GROUPS = [
  { id: "today", chapter: "Daily", name: "Today", pages: ["today"] },
  { id: "inbox", chapter: "Daily", name: "Inbox", pages: ["support", "recovery"], tabs: [["support", "Support"], ["recovery", "Account recovery"]] },
  { id: "shops", chapter: "Customers", name: "Shops", pages: ["shops", "failed-payments"] },
  { id: "onboarding", chapter: "Customers", name: "Sign-ups", pages: ["signups", "setting-up"], tabs: [["signups", "Sign-ups & opening"], ["setting-up", "Setting up"]] },
  { id: "churn", chapter: "Customers", name: "At-risk", pages: ["brands-leaving"] },
  // Websites (control room Starter websites and Search plan, 8 December 2026): the starters shops pick from.
  { id: "websites", chapter: "Customers", name: "Websites", pages: ["starters", "search"], tabs: [["starters", "Starter websites"], ["search", "Search"]] },
  { id: "money", chapter: "Business", name: "Money", pages: ["money", "costs"], tabs: [["money", "Income"], ["costs", "Costs & tax"]] },
  { id: "features", chapter: "Business", name: "Features & flags", pages: ["shop-types", "bookings-beta", "ways-beta", "apps", "flags"], tabs: [["shop-types", "Feature adoption"], ["bookings-beta", "Bookings (beta)"], ["ways-beta", "Ways to sell (beta)"], ["apps", "Apps"], ["flags", "Flags & rollouts"]] },
  { id: "pricing", chapter: "Business", name: "Pricing & rules", pages: ["settings"] },
  { id: "health", chapter: "Operations", name: "Health & jobs", pages: ["jobs", "repairs", "domains-watch", "backups"], tabs: [["jobs", "Overview"], ["repairs", "Repairs"], ["domains-watch", "Domains & SSL"], ["backups", "Backups"]] },
  // Emails (control room Emails plan, 8 December 2026): every automatic email, Colophon's and the shops', and their health.
  { id: "emails", chapter: "Operations", name: "Emails", pages: ["emails", "shop-emails", "deliverability"], tabs: [["emails", "From Colophon"], ["shop-emails", "From shops"], ["deliverability", "Email health"]] },
  { id: "comms", chapter: "Operations", name: "Messages", pages: ["messages", "launch"], tabs: [["messages", "Messages to brands"], ["launch", "Launch checklist"]] },
  { id: "security", chapter: "Operations", name: "Security", pages: ["runbook", "breaches", "activity", "payments"], tabs: [["runbook", "Emergency"], ["breaches", "Breach register"], ["activity", "Activity log"], ["payments", "Emergency payments"]] },
  { id: "test-lab", chapter: "Operations", name: "Test lab", pages: ["test-lab"] },
];

/** Every page of the 14 destinations, and the places on a page worth jumping to. `go` is the address's #. */
export const PLACES = Object.freeze([
  { words: "Today", go: "today", group: "Today", keywords: "home overview needs urgent queue verdict" },
  { words: "Shops", go: "shops", group: "Shops", keywords: "brands search filter dns domain custom address ssl stripe square" },
  { words: "Onboarding & Sign-ups", go: "signups", group: "Sign-ups", keywords: "waitlist invite signup new shop" },
  { words: "Shop setup check and stuck sign-ups", go: "opening-doctor", group: "Sign-ups", keywords: "stuck signup opening doctor rescue resume welcome email" },
  { words: "Setting up", go: "setting-up", group: "Sign-ups", keywords: "funnel looks dns domain setup" },
  { words: "Starter websites", go: "starters", group: "Websites", keywords: "starters themes templates looks styles versions release notes preview new tag order" },
  { words: "Search", go: "search", group: "Websites", keywords: "seo google robots sitemap noindex indexed found ready for google products search console" },
  { words: "Feature adoption", go: "shop-types", group: "Features & flags", keywords: "shop types products bookings collections launches" },
  { words: "Bookings (beta)", go: "bookings-beta", group: "Features & flags", keywords: "appointments services calendar beta" },
  { words: "Ways to sell (beta)", go: "ways-beta", group: "Features & flags", keywords: "digital downloads subscriptions bundles wholesale beta" },
  { words: "App store and integrations", go: "apps", group: "Features & flags", keywords: "apps review integrations chitchats mailchimp quickbooks" },
  { words: "Feature rollouts and emergency switches", go: "flags", group: "Features & flags", keywords: "flags kill switch emergency rollout canary bookings ways bank plaid sms texts receipts domains bulk email new shops toggle" },
  { words: "Test Lab (your 4 test shops)", go: "test-lab", group: "Test lab", keywords: "test shop day-1 onboarding billing preview emails sandbox scenario" },
  { words: "Test shops", go: "test-shop", group: "Test lab", keywords: "test shop sandbox sample data reset" },
  { words: "Support", go: "support", group: "Inbox", keywords: "tickets questions replies saved inbox" },
  { words: "Repairs", go: "repairs", group: "Health & jobs", keywords: "self-check broken errors fix queue inbox" },
  { words: "Account recovery", go: "recovery", group: "Inbox", keywords: "lost email 2fa mfa lock security access" },
  { words: "Income over time", go: "money", group: "Money", keywords: "revenue mrr arr fees payouts stripe" },
  { words: "Fair till by month", go: "fair-months", group: "Money", keywords: "pos fair till sales checkout" },
  { words: "Failed plan payments", go: "failed-payments", group: "Shops", keywords: "past due card declined billing retry paused" },
  { words: "Churn & At-risk", go: "brands-leaving", group: "At-risk", keywords: "churn risk leaving cancel drifting" },
  { words: "Brands at risk", go: "at-risk", group: "At-risk", keywords: "drifting snooze retention" },
  { words: "Still time to talk", go: "save-list", group: "At-risk", keywords: "ending soon save cancel paused" },
  { words: "Costs & Tax", go: "costs", group: "Money", keywords: "google bill usage budget credits" },
  { words: "Tax lines", go: "tax-watch", group: "Money", keywords: "tax hst gst vat threshold registration" },
  { words: "Legacy plan moves", go: "apps-closing", group: "Money", keywords: "legacy plan move migration closing download" },
  { words: "Pricing & Rules", go: "settings", group: "Pricing & rules", keywords: "price trial fee plan signup rules security" },
  { words: "Launch checklist", go: "launch", group: "Messages", keywords: "launch checklist preflight walkthrough domain google" },
  { words: "Health & Jobs", go: "jobs", group: "Health & jobs", keywords: "platform slo health speed availability p95 errors cron releases" },
  { words: "Domains & SSL watch", go: "domains-watch", group: "Health & jobs", keywords: "dns domain ssl certificate expiry registrar custom address" },
  { words: "Backups & restore drills", go: "backups", group: "Health & jobs", keywords: "backup restore drill disaster recovery compliance export" },
  { words: "Messages to brands", go: "messages", group: "Messages", keywords: "announcement banner email notice 30 days terms" },
  { words: "Emails from Colophon", go: "emails", group: "Emails", keywords: "automatic emails templates welcome trial bill receipt sign-in code preview test send pause tips weekly summary french" },
  { words: "Emails from shops", go: "shop-emails", group: "Emails", keywords: "shop emails order confirmed shipped refund booking reminder notifications own words turned off retry outbox" },
  { words: "Email health", go: "deliverability", group: "Emails", keywords: "email deliverability reputation bounce spam complaint newsletter paused gmail" },
  { words: "Emergency & Run book", go: "runbook", group: "Security", keywords: "outage rollback pause status page incident emergency" },
  { words: "Breach register", go: "breaches", group: "Security", keywords: "breach pipeda gdpr 72h privacy commissioner" },
  { words: "Activity log", go: "activity", group: "Security", keywords: "audit log history who changed what" },
  { words: "Emergency payments", go: "payments", group: "Security", keywords: "stripe square move all payments outage paused" },
]);

/** The things you do often, each a place to go or a named job the page runs. */
export const ACTIONS = Object.freeze([
  { words: "Open Test Lab", go: "test-lab", keywords: "test shop day-1 billing preview" },
  { words: "Run the shop setup check", go: "opening-doctor", keywords: "stuck signup rescue opening doctor" },
  { words: "Check stuck sign-ups", go: "signups", keywords: "onboarding waitlist" },
  { words: "Invite someone to sign up", go: "invite-form", keywords: "new shop invite" },
  { words: "Send a message to brands", go: "message-form", keywords: "announcement notice email" },
  { words: "Act as a shop…", run: "act-as", keywords: "impersonate view shop admin" },
  { words: "Write a breach in the register", go: "breach-form", keywords: "privacy pipeda gdpr" },
  { words: "Manage active incident", go: "incidents-box", keywords: "incident outage status emergency" },
  { words: "Refresh the numbers", run: "refresh", keywords: "reload sync" },
  { words: "Day or night", run: "appearance", keywords: "dark mode theme light" },
  { words: "Keyboard shortcuts (?)", run: "shortcuts", keywords: "keys hotkeys help cheatsheet" },
  { words: "Sign out", run: "sign-out", keywords: "logout" },
]);

const has = (text, typed) => {
  const words = String(typed ?? "").trim().toLowerCase();
  if (!words) return true;
  const hay = String(text).toLowerCase();
  return words.split(/\s+/).every((word) => hay.includes(word));
};

/**
 * What the find bar shows for `typed`: shops first when something is typed (at most `max`), then actions and places.
 * When `typed` is empty in `mode: "all"`, shows recent pages (last 5) followed by quick actions instead of a wall of places.
 * `mode: "shops"` lists only shops (Act as a shop…). Each result is { kind: "shop" | "recent" | "action" | "place", words, … }.
 */
export function findResults(typed, { shops = [], tags = {}, recent = [], mode = "all", max = 8 } = {}) {
  const words = String(typed ?? "").trim();
  const shopRows = shops.filter((shop) => shopMatches(shop, words, tags[shop.shopId]))
    .slice(0, words || mode === "shops" ? max : 0)
    .map((shop) => ({ kind: "shop", words: shop.pressName ?? shop.shopId, detail: [shop.ownerEmail, shop.shopId].filter(Boolean).join(" · "), shopId: shop.shopId }));
  if (mode === "shops") return shopRows;
  if (!words) {
    const recentRows = [];
    const seen = new Set();
    for (const id of recent) {
      if (seen.has(id)) continue;
      const place = PLACES.find((p) => p.go === id);
      if (place) {
        seen.add(id);
        recentRows.push({ kind: "recent", ...place, detail: `Recent · ${place.group}` });
        if (recentRows.length >= 5) break;
      }
    }
    const actions = ACTIONS.map((a) => ({ kind: "action", ...a }));
    return [...recentRows, ...actions];
  }
  const actions = ACTIONS.filter((a) => has(`${a.words} ${a.keywords ?? ""}`, words)).map((a) => ({ kind: "action", ...a }));
  const places = PLACES.filter((p) => has(`${p.words} ${p.group} ${p.keywords ?? ""}`, words)).map((p) => ({ kind: "place", ...p, detail: p.group }));
  return [...shopRows, ...actions, ...places];
}
