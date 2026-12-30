// The control room's menu (eight places, December 2026; docs in control-room/README.md) and its find bar (Ctrl K or ⌘K):
// every page and place, recent pages, common actions, and shops. Plain browser JavaScript, shared by app.js and
// palette.test.js.
import { shopMatches } from "./shopSearch.js";

/**
 * The menu's eight places. Every page of the room belongs to exactly one. `tabs` are the tabs under the page title, each
 * { words, pages }: a tab that holds more than one page shows them as a row of pills, [page id, words]. In a `hub` tab
 * the first page leads to the others by itself, so they show a way back to it instead of pills. A third word names the
 * page of the row that leads to it: it has no pill, and shows a way back there.
 */
export const GROUPS = [
  { id: "today", name: "Today", tabs: [
    { words: "To do", hub: true, pages: [["today", "To do"], ["day", "Go through your day"]] },
    { words: "Coming up", pages: [["ahead"]] },
    { words: "Live", pages: [["live"]] },
    { words: "The week", pages: [["week"]] },
  ] },
  { id: "shops", name: "Shops", tabs: [
    { words: "All shops", hub: true, pages: [["shops", "All shops"], ["shop", "One shop"]] },
    { words: "People", hub: true, pages: [["people", "People"], ["person", "One person"]] },
    { words: "This morning", pages: [["morning"]] },
    { words: "Getting started", hub: true, pages: [["starting", "Getting started"], ["signups", "Joining"], ["setting-up", "Setting up"]] },
    { words: "Might leave", pages: [["brands-leaving"]] },
    { words: "Closed", pages: [["closed"]] },
    { words: "Test shops", pages: [["test-lab"]] },
  ] },
  { id: "inbox", name: "Inbox", tabs: [
    { words: "Questions", pages: [["support"]] },
    { words: "Ideas", pages: [["ideas"]] },
    { words: "Reports", pages: [["reports", "About a shop"], ["take-downs", "Taken down"]] },
    { words: "Privacy", pages: [["privacy"]] },
    { words: "Lost access", pages: [["recovery"]] },
    { words: "Help pages", pages: [["help-pages"]] },
  ] },
  { id: "messages", name: "Messages", tabs: [
    { words: "Write", pages: [["messages"]] },
    { words: "Sends by itself", pages: [["messages-auto"]] },
    { words: "Who hears from you", pages: [["messages-readers"]] },
    { words: "On your website", pages: [["messages-site"]] },
  ] },
  { id: "money", name: "Money", tabs: [
    { words: "This month", pages: [["money"]] },
    { words: "Sales", pages: [["shop-sales"]] },
    { words: "Bills", pages: [["bills"]] },
    { words: "Disputes", pages: [["disputes"]] },
    { words: "Books", pages: [["books"]] },
    { words: "Costs", pages: [["costs"]] },
    { words: "Tax", pages: [["tax"]] },
    { words: "Prices", pages: [["settings"]] },
  ] },
  { id: "marketing", name: "Marketing", tabs: [
    { words: "Growth", pages: [["growth"]] },
    { words: "Campaigns", pages: [["campaigns"]] },
    { words: "Posts and ads", pages: [["posts"]] },
    { words: "Shop stories", pages: [["shop-stories"]] },
    { words: "People to reach", pages: [["reach"]] },
    { words: "Refer a shop", pages: [["referrals"]] },
    { words: "Do shops stay?", pages: [["staying"]] },
  ] },
  { id: "offer", name: "What shops get", tabs: [
    { words: "Websites", pages: [["starters", "Starter websites"], ["phone-speed", "Speed on phones"]] },
    { words: "Features", pages: [["flags", "Switches"], ["shop-types", "How they’re used"]] },
    { words: "Apps", pages: [["apps"]] },
    { words: "Emails", pages: [["emails", "From Colophon"], ["shop-emails", "From shops"]] },
    { words: "Search", pages: [["search"]] },
  ] },
  { id: "run", name: "Behind the scenes", tabs: [
    { words: "Right now", hub: true, pages: [["jobs", "Right now"], ["repairs", "To repair"], ["deliverability", "Emails"], ["phone-alerts", "On your phone"]] },
    { words: "By itself", pages: [["autopilot", "Autopilot"], ["automatic", "Daily jobs"]] },
    { words: "Updates", pages: [["updates"]] },
    { words: "Safety", pages: [["backups", "Backups"], ["domains-watch", "Web addresses"], ["errors", "Errors"], ["runbook", "Emergency"], ["payments", "Move card payments", "runbook"], ["breaches", "Privacy breaches", "runbook"], ["activity", "History"]] },
    { words: "Set up", pages: [["launch", "Launch steps"], ["connections", "Connections"], ["email-setup", "Email"], ["team", "Your team"]] },
  ] },
].map((group) => ({ ...group, pages: group.tabs.flatMap((tab) => tab.pages.map(([id]) => id)) }));

/** The group and tab a page sits in. */
export function placeOf(pageId) {
  const group = GROUPS.find((g) => g.pages.includes(pageId)) ?? GROUPS[0];
  return { group, tab: group.tabs.find((t) => t.pages.some(([id]) => id === pageId)) ?? group.tabs[0] };
}

/** Every page, and the places on a page worth jumping to. `go` is the address's #; `keywords` keep the old names findable. */
export const PLACES = Object.freeze([
  { words: "Today", go: "today", group: "Today", keywords: "home overview needs urgent queue to do" },
  { words: "What’s coming up", go: "ahead", group: "Today", keywords: "calendar dates schedule deadlines reminders trials ending renewals add a date tax return plan ahead month" },
  { words: "Go through your day", go: "day", group: "Today", keywords: "one at a time next step by step work through everything list start focus" },
  { words: "Live", go: "live", group: "Today", keywords: "orders now today sales wall screen full screen just sold card payments" },
  { words: "The week", go: "week", group: "Today", keywords: "monday weekly summary best moments first sale congratulations card shop of the week milestones" },
  { words: "All shops", go: "shops", group: "Shops", keywords: "brands search filter dns domain custom address ssl stripe square" },
  { words: "People", go: "people", group: "Shops", keywords: "person owner customer user account email address who helper staff team look up find somebody note sign out everywhere devices send an email again resend receipt" },
  { words: "Who can’t start a shop", go: "people", group: "Shops", keywords: "block blocked ban banned spam abuse domain shut out let back in" },
  { words: "Every shop this morning", go: "morning", group: "Shops", keywords: "daily health line last sale last email backup stuck waiting quiet send again" },
  { words: "Shops getting started", go: "starting", group: "Shops", keywords: "board new waitlist setting up open first sale stuck onboarding" },
  { words: "New shops joining", go: "signups", group: "Shops", keywords: "onboarding sign-ups waitlist invite signup new shop" },
  { words: "Can new shops be made?", go: "opening-doctor", group: "Shops", keywords: "stuck signup opening doctor rescue resume welcome email setup check" },
  { words: "Shops setting up", go: "setting-up", group: "Shops", keywords: "funnel looks dns domain setup getting started" },
  { words: "Shops that might leave", go: "brands-leaving", group: "Shops", keywords: "gone quiet orders sign-ins dropped churn risk at-risk leaving cancel drifting snooze retention save ending soon failed plan payments past due card declined billing retry paused" },
  { words: "Why shops leave", go: "leaving", group: "Shops", keywords: "reasons cancelled left churn answers in their words" },
  { words: "Closed shops", go: "closed", group: "Shops", keywords: "closing ended deleted delete for good left cancelled" },
  { words: "Test shops", go: "test-lab", group: "Shops", keywords: "test lab shop day-1 onboarding billing preview emails sandbox scenario" },
  { words: "Your four test shops", go: "test-shop", group: "Shops", keywords: "test shop sandbox sample data reset" },
  { words: "Questions from shops", go: "support", group: "Inbox", keywords: "support tickets replies saved" },
  { words: "Do shops stay?", go: "staying", group: "Marketing", keywords: "retention churn still here left leave months joined trial ends keep" },
  { words: "Help pages", go: "help-pages", group: "Inbox", keywords: "write answer article looked for not found search missing did not help faq guide" },
  { words: "Ideas shops ask for", go: "ideas", group: "Inbox", keywords: "feature request wish wanted vote roadmap suggestion missing feedback" },
  { words: "Reports about a shop", go: "reports", group: "Inbox", keywords: "report abuse complaint copied copyright stolen scam fake illegal banned order never arrived" },
  { words: "Connections", go: "connections", group: "Behind the scenes", keywords: "keys secrets api integrations stripe google quickbooks facebook instagram pinterest tiktok shippo klaviyo mailchimp slack discord ebay amazon plaid twilio github connected accounts" },
  { words: "Privacy requests", go: "privacy", group: "Inbox", keywords: "copy of what we hold data access delete me erase forget correct personal information 30 days gdpr law 25 pipeda ccpa officer rights unsubscribe" },
  { words: "Take a product down", go: "take-downs", group: "Inbox", keywords: "hide remove unpublish product off sale banned copied stolen fake illegal unsafe appeal warning put back can't be sold flagged" },
  { words: "Colophon’s own books", go: "books", group: "Money", keywords: "bookkeeping profit loss expenses spending income year accounts accountant insurance domain subscription export spreadsheet" },
  { words: "Payments banks took back", go: "disputes", group: "Money", keywords: "dispute chargeback bank refund fraud stripe lost won evidence" },
  { words: "People who lost access", go: "recovery", group: "Inbox", keywords: "account recovery lost email 2fa mfa lock security access" },
  { words: "Emails that send themselves", go: "messages-auto", group: "Messages", keywords: "automatic series welcome sequence drip onboarding after joins first sale quiet by itself automation" },
  { words: "Who hears from you", go: "messages-readers", group: "Messages", keywords: "news consent asked unsubscribed stopped waiting list subscribers audience opt out how often" },
  { words: "A line on Colophon’s website", go: "messages-site", group: "Messages", keywords: "announcement bar banner strip top of the public website notice visitors sale closed holiday french" },
  { words: "Write to your shops", go: "messages", group: "Messages", keywords: "emails and news question survey bar banner stop every message waiting list sent drafts unfinished results pressed month monthly write announcement banner email notice brands 30 days terms" },
  { words: "Money this month", go: "money", group: "Money", keywords: "income over time revenue mrr arr fees payouts stripe" },
  { words: "Fair till by month", go: "fair-months", group: "Money", keywords: "pos fair till sales checkout" },
  { words: "What shops sell", go: "shop-sales", group: "Money", keywords: "sales every shop gmv turnover volume orders by month year this month last month best shop top sellers growth average order revenue export spreadsheet" },
  { words: "Every bill", go: "bills", group: "Money", keywords: "invoices paid unpaid pdf receipts what shops were charged" },
  { words: "Turn AI on or off for every shop", go: "costs", group: "Money", keywords: "ai helper switch stop all off kill spending chat" },
  { words: "What shops cost", go: "costs", group: "Money", keywords: "costs google bill usage budget credits helper ceiling limit expensive" },
  { words: "Tax", go: "tax", group: "Money", keywords: "canada united states states quebec" },
  { words: "When to register for tax", go: "tax-watch", group: "Money", keywords: "tax lines hst gst vat threshold registration" },
  { words: "Shops moving off an old plan", go: "apps-closing", group: "Money", keywords: "legacy plan move migration closing download" },
  { words: "Prices", go: "settings", group: "Money", keywords: "pricing rules price trial fee plan signup security" },
  { words: "How Colophon is growing", go: "growth", group: "Marketing", keywords: "growth marketing visits website visitors funnel found google instagram sign-ups fifty 50 shops what if pace cost of a new shop" },
  { words: "Campaigns", go: "campaigns", group: "Marketing", keywords: "ads advertising advertisement flyer qr code link spend budget limit promote" },
  { words: "Make a post or an ad", go: "posts", group: "Marketing", keywords: "picture instagram story facebook linkedin google social ad design drawings" },
  { words: "Shop stories", go: "shop-stories", group: "Marketing", keywords: "testimonial quote case study customer website review ask a shop" },
  { words: "People to reach", go: "reach", group: "Marketing", keywords: "outreach contacts newsletter podcast market fair teacher press partner remind" },
  { words: "Shops that brought other shops", go: "referrals", group: "Marketing", keywords: "refer a shop referral invite friend free month offer cost" },
  { words: "Starter websites", go: "starters", group: "What shops get", keywords: "starters themes templates looks styles versions release notes preview new tag order" },
  { words: "Speed on phones", go: "phone-speed", group: "What shops get", keywords: "slow fast page speed heavy photos big images mobile pagespeed seconds" },
  { words: "How features are used", go: "shop-types", group: "What shops get", keywords: "feature adoption shop types products bookings collections launches marketing welcome offer cart reminders campaign links qr newsletter group" },
  { words: "Turn features on and off", go: "flags", group: "What shops get", keywords: "flags kill switch emergency rollout beta appointments services calendar digital downloads memberships subscriptions rentals events classes donations wholesale pay as you sell open sign-up canary bookings ways bank plaid sms texts receipts domains bulk email new shops toggle" },
  { words: "Apps", go: "apps", group: "What shops get", keywords: "connected klaviyo mailerlite discord make stallion slack zapier shippo stopped app store review integrations chitchats mailchimp quickbooks" },
  { words: "Emails from Colophon", go: "emails", group: "What shops get", keywords: "automatic emails templates welcome trial bill receipt sign-in code preview test send pause tips weekly summary french" },
  { words: "Emails from shops", go: "shop-emails", group: "What shops get", keywords: "shop emails order confirmed shipped refund booking reminder notifications own words turned off retry outbox" },
  { words: "What Google sees", go: "search", group: "What shops get", keywords: "seo search robots sitemap noindex indexed found ready for google products search console" },
  { words: "How it’s running", go: "jobs", group: "Behind the scenes", keywords: "platform health last 30 days down websites checkout right now is it us or them stripe google github outage status" },
  { words: "Updates for shops", go: "updates", group: "Behind the scenes", keywords: "send the next update release version pause resume rings behind past updates start github deploy put live test shops go back repair" },
  { words: "What Colophon does by itself", go: "autopilot", group: "Behind the scenes", keywords: "autopilot automatic automation automate by itself switch pause remind retry again" },
  { words: "What went wrong", go: "errors", group: "Behind the scenes", keywords: "errors bugs crash broken code reference something went wrong on our side fix copy for claude logs exceptions" },
  { words: "What runs by itself", go: "automatic", group: "Behind the scenes", keywords: "jobs daily nightly cron run now late slo speed availability p95 errors server" },
  { words: "Alerts on your phone", go: "phone-alerts", group: "Behind the scenes", keywords: "buzz notifications push phone iphone android quiet hours outage down stopped" },
  { words: "Things to repair", go: "repairs", group: "Behind the scenes", keywords: "self-check broken errors fix queue repairs" },
  { words: "How shops’ emails are doing", go: "deliverability", group: "Behind the scenes", keywords: "email health deliverability reputation bounce spam complaint newsletter paused gmail" },
  { words: "Web addresses", go: "domains-watch", group: "Behind the scenes", keywords: "dns domain ssl certificate expiry registrar custom address" },
  { words: "Backups", go: "backups", group: "Behind the scenes", keywords: "backup restore drill disaster recovery compliance export" },
  { words: "Emergency", go: "runbook", group: "Behind the scenes", keywords: "planned work maintenance notice downtime switches run book outage rollback take a shop back pause status page incident emergency security" },
  { words: "Move every shop’s card payments", go: "payments", group: "Behind the scenes", keywords: "emergency payments stripe square move all outage paused" },
  { words: "Privacy breaches", go: "breaches", group: "Behind the scenes", keywords: "breach register pipeda gdpr 72h privacy commissioner" },
  { words: "History", go: "activity", group: "Behind the scenes", keywords: "activity audit log who changed what since yesterday" },
  { words: "Get email going", go: "email-setup", group: "Behind the scenes", keywords: "set up email switch on gmail google workspace mailbox admin delegation spf dkim dmarc mx lines waiting didn’t go out stuck outbox failed retry codes not arriving" },
  { words: "Your team", go: "team", group: "Behind the scenes", keywords: "helpers staff people who can open the control room add somebody hire assistant role job permission access owner support viewer remove take off" },
  { words: "Launch steps", go: "launch", group: "Behind the scenes", keywords: "launch checklist preflight walkthrough domain google ready to open" },
]);

/** The things you do often, each a place to go or a named job the page runs. */
export const ACTIONS = Object.freeze([
  { words: "Ask about your shops", run: "ask", keywords: "ask question ai helper assistant" },
  { words: "Invite a shop", run: "invite", keywords: "new shop invite someone to sign up" },
  { words: "Tell your shops something new", go: "messages/new", keywords: "write to every shop email newsletter send a message to brands announcement news notice email picture" },
  { words: "Open a shop’s admin…", run: "act-as", keywords: "act as a shop impersonate view shop admin" },
  { words: "Open the test shops", go: "test-lab", keywords: "open test lab day-1 billing preview" },
  { words: "Check new shops can be made", go: "opening-doctor", keywords: "run the shop setup check stuck signup rescue opening doctor" },
  { words: "Write down a privacy breach", go: "breach-form", keywords: "register privacy pipeda gdpr" },
  { words: "Send the next update", go: "updates", keywords: "release send to all shops deploy" },
  { words: "Tell shops about a problem", go: "incidents-box", keywords: "manage active incident outage status emergency" },
  { words: "Refresh", run: "refresh", keywords: "reload sync numbers" },
  { words: "Sample shops on or off", run: "samples", keywords: "see it with sample shops demo made up example preview full" },
  { words: "Day or night", run: "appearance", keywords: "dark mode theme light" },
  { words: "Keyboard shortcuts", run: "shortcuts", keywords: "keys hotkeys help cheatsheet ?" },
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
 * `mode: "shops"` lists only shops (Open a shop’s admin…). Each result is { kind: "shop" | "recent" | "action" | "place", words, … }.
 */
export function findResults(typed, { shops = [], tags = {}, recent = [], mode = "all", max = 8 } = {}) {
  const words = String(typed ?? "").trim();
  const shopRows = shops.filter((shop) => shopMatches(shop, words, tags[shop.shopId]))
    .slice(0, words || mode === "shops" ? max : 0)
    .map((shop) => ({ kind: "shop", words: shop.pressName ?? shop.shopId, detail: [shop.ownerName, shop.ownerEmail, shop.shopId].filter(Boolean).join(", "), shopId: shop.shopId }));
  if (mode === "shops") return shopRows;
  // The code a person is shown when something goes wrong (signup/api.js errorRef) leads straight to what happened.
  const code = /^[0-9a-f]{8}$/i.test(words) ? [{ kind: "action", go: `errors/code-${words.toLowerCase()}`, words: `See what code ${words.toLowerCase()} is about`, detail: "Errors" }] : [];
  // A whole address leads to that person's page (ui/peoplePage.js), known to Colophon or not.
  const person = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(words) ? [{ kind: "action", go: `person/${encodeURIComponent(words.toLowerCase())}`, words: `Look up ${words.toLowerCase()}`, detail: "People" }] : [];
  // A question goes to the Ask panel, as it was typed.
  const question = words.length > 7 && (words.endsWith("?") || /^(who|which|what|when|why|how|is|are|did|does|has|have)\s/i.test(words)) ? [{ kind: "ask", run: "ask", words, detail: "Ask", question: words }] : [];
  if (!words) {
    const recentRows = [];
    const seen = new Set();
    for (const id of recent) {
      if (seen.has(id)) continue;
      const place = PLACES.find((p) => p.go === id);
      if (place) {
        seen.add(id);
        recentRows.push({ kind: "recent", ...place, detail: place.group });
        if (recentRows.length >= 5) break;
      }
    }
    const actions = ACTIONS.map((a) => ({ kind: "action", ...a }));
    return [...recentRows, ...actions];
  }
  const actions = ACTIONS.filter((a) => has(`${a.words} ${a.keywords ?? ""}`, words)).map((a) => ({ kind: "action", ...a }));
  const places = PLACES.filter((p) => has(`${p.words} ${p.group} ${p.keywords ?? ""}`, words)).map((p) => ({ kind: "place", ...p, detail: p.group }));
  return [...code, ...person, ...question, ...shopRows, ...actions, ...places];
}
