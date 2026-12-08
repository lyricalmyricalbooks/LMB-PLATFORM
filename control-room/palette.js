// The control room's 12 destinations across 4 chapters and its find bar (Ctrl K or ⌘K): every page and place,
// recent pages, common actions, and shops. Plain browser JavaScript, shared by app.js and palette.test.js.
import { shopMatches } from "./shopSearch.js";

/**
 * The menu's 12 direct destinations across 4 chapters: every page of the room belongs to one, so nothing is hidden
 * behind vague buckets. `tabs` are the pills across the top of a multi-page destination.
 */
export const GROUPS = [
  { id: "today", chapter: "Daily", name: "Today", pages: ["today"] },
  { id: "inbox", chapter: "Daily", name: "Inbox", pages: ["support", "repairs", "recovery"], tabs: [["support", "Support"], ["repairs", "Repairs"], ["recovery", "Account recovery"]] },
  { id: "test-lab", chapter: "Daily", name: "Test Lab", pages: ["test-lab"] },
  { id: "shops", chapter: "Customers", name: "All shops", pages: ["shops"] },
  { id: "onboarding", chapter: "Customers", name: "Onboarding & Sign-ups", pages: ["signups", "setting-up"], tabs: [["signups", "Sign-ups & Opening"], ["setting-up", "Setting up"]] },
  { id: "churn", chapter: "Customers", name: "Churn & At-risk", pages: ["brands-leaving"] },
  { id: "money", chapter: "Business & Features", name: "Revenue & Costs", pages: ["money", "failed-payments", "costs"], tabs: [["money", "Income"], ["failed-payments", "Failed payments"], ["costs", "Costs & Tax"]] },
  { id: "features", chapter: "Business & Features", name: "Features & Apps", pages: ["shop-types", "bookings-beta", "ways-beta", "apps", "flags"], tabs: [["shop-types", "Feature adoption"], ["bookings-beta", "Bookings (beta)"], ["ways-beta", "Ways to sell (beta)"], ["apps", "Apps & Integrations"], ["flags", "Flags & Rollouts"]] },
  { id: "pricing", chapter: "Business & Features", name: "Pricing & Rules", pages: ["settings"] },
  { id: "health", chapter: "Operations", name: "Health & Jobs", pages: ["jobs", "domains-watch", "backups"], tabs: [["jobs", "Jobs & Fleet"], ["domains-watch", "Domains & SSL"], ["backups", "Backups & Drills"]] },
  { id: "comms", chapter: "Operations", name: "Launch & Messages", pages: ["launch", "messages", "deliverability"], tabs: [["launch", "Launch checklist"], ["messages", "Messages to brands"], ["deliverability", "Email health"]] },
  { id: "security", chapter: "Operations", name: "Security & Emergency", pages: ["breaches", "activity", "runbook", "payments"], tabs: [["breaches", "Breach register"], ["activity", "Activity log"], ["runbook", "Emergency & Run book"], ["payments", "Emergency payments"]] },
];

/** Every page of the 12 destinations, and the places on a page worth jumping to. `go` is the address's #. */
export const PLACES = Object.freeze([
  { words: "Today", go: "today", group: "Today", keywords: "home overview needs urgent queue verdict" },
  { words: "All shops", go: "shops", group: "All shops", keywords: "brands search filter dns domain custom address ssl stripe square" },
  { words: "Onboarding & Sign-ups", go: "signups", group: "Onboarding & Sign-ups", keywords: "waitlist invite signup new shop" },
  { words: "Opening Doctor and stuck sign-ups", go: "opening-doctor", group: "Onboarding & Sign-ups", keywords: "stuck signup opening doctor rescue resume welcome email" },
  { words: "Setting up", go: "setting-up", group: "Onboarding & Sign-ups", keywords: "funnel starter websites themes dns domain setup" },
  { words: "Feature adoption", go: "shop-types", group: "Features & Apps", keywords: "shop types products bookings google shopping merchant seo" },
  { words: "Bookings (beta)", go: "bookings-beta", group: "Features & Apps", keywords: "appointments services calendar beta" },
  { words: "Ways to sell (beta)", go: "ways-beta", group: "Features & Apps", keywords: "digital downloads subscriptions bundles wholesale beta" },
  { words: "App store and integrations", go: "apps", group: "Features & Apps", keywords: "apps review integrations chitchats mailchimp quickbooks" },
  { words: "Feature flags and kill switches", go: "flags", group: "Features & Apps", keywords: "flags kill switch rollout canary plaid sms signup toggle" },
  { words: "Test Lab (your 4 test shops)", go: "test-lab", group: "Test Lab", keywords: "test shop day-1 onboarding billing preview emails sandbox scenario" },
  { words: "Test shops", go: "test-shop", group: "Test Lab", keywords: "test shop sandbox sample data reset" },
  { words: "Support", go: "support", group: "Inbox", keywords: "tickets questions replies saved inbox" },
  { words: "Repairs", go: "repairs", group: "Inbox", keywords: "self-check broken errors fix queue inbox" },
  { words: "Account recovery", go: "recovery", group: "Inbox", keywords: "lost email 2fa mfa lock security access" },
  { words: "Income over time", go: "money", group: "Revenue & Costs", keywords: "revenue mrr arr fees payouts stripe" },
  { words: "Fair till by month", go: "fair-months", group: "Revenue & Costs", keywords: "pos fair till sales checkout" },
  { words: "Failed plan payments", go: "failed-payments", group: "Revenue & Costs", keywords: "past due card declined billing retry paused" },
  { words: "Churn & At-risk", go: "brands-leaving", group: "Churn & At-risk", keywords: "churn risk leaving cancel drifting" },
  { words: "Brands at risk", go: "at-risk", group: "Churn & At-risk", keywords: "drifting snooze retention" },
  { words: "Still time to talk", go: "save-list", group: "Churn & At-risk", keywords: "ending soon save cancel paused" },
  { words: "Costs & Tax", go: "costs", group: "Revenue & Costs", keywords: "google bill usage budget credits" },
  { words: "Tax lines", go: "tax-watch", group: "Revenue & Costs", keywords: "tax hst gst vat threshold registration" },
  { words: "Legacy plan moves", go: "apps-closing", group: "Revenue & Costs", keywords: "legacy plan move migration closing download" },
  { words: "Pricing & Rules", go: "settings", group: "Pricing & Rules", keywords: "price trial fee plan signup rules security" },
  { words: "Launch checklist", go: "launch", group: "Launch & Messages", keywords: "launch checklist preflight walkthrough domain google" },
  { words: "Health & Jobs", go: "jobs", group: "Health & Jobs", keywords: "platform slo health speed availability p95 errors cron releases" },
  { words: "Domains & SSL watch", go: "domains-watch", group: "Health & Jobs", keywords: "dns domain ssl certificate expiry registrar custom address" },
  { words: "Backups & restore drills", go: "backups", group: "Health & Jobs", keywords: "backup restore drill disaster recovery compliance export" },
  { words: "Messages to brands", go: "messages", group: "Launch & Messages", keywords: "announcement banner email notice 30 days terms" },
  { words: "Email deliverability & reputation", go: "deliverability", group: "Launch & Messages", keywords: "email bounce spam complaint newsletter paused reputation gmail" },
  { words: "Emergency & Run book", go: "runbook", group: "Security & Emergency", keywords: "outage rollback pause status page incident emergency" },
  { words: "Breach register", go: "breaches", group: "Security & Emergency", keywords: "breach pipeda gdpr 72h privacy commissioner" },
  { words: "Activity log", go: "activity", group: "Security & Emergency", keywords: "audit log history who changed what" },
  { words: "Emergency payments", go: "payments", group: "Security & Emergency", keywords: "stripe square move all payments outage paused" },
]);

/** The things you do often, each a place to go or a named job the page runs. */
export const ACTIONS = Object.freeze([
  { words: "Open Test Lab", go: "test-lab", keywords: "test shop day-1 billing preview" },
  { words: "Run Opening Doctor", go: "opening-doctor", keywords: "stuck signup rescue" },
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
