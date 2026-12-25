// Plain-English quick-jump topics for GlobalSearch (Settings cards, Help, Account, Stockroom shortcuts).
// Pure data + filtering so Dashboard and tests can share it without touching api.ts.

export type SearchTopicTarget =
  | { kind: "settings"; tab: string; anchor?: string; subTab?: string }
  | { kind: "page"; page: string }
  | { kind: "stockroom"; page: string }
  | { kind: "account" };

export type SearchTopic = {
  id: string;
  label: string;
  group: "Settings" | "Help" | "Account";
  keywords: readonly string[];
  target: SearchTopicTarget;
  combinedOnly?: boolean;
  servicesHide?: boolean;
};

export const SEARCH_TOPICS: readonly SearchTopic[] = [
  {
    id: "topic-domain",
    label: "Settings · Web address & custom domain",
    group: "Settings",
    keywords: ["domain", "custom domain", "url", "web address", "www", "link"],
    target: { kind: "settings", tab: "general", anchor: "custom-domain" },
  },
  {
    id: "topic-payments",
    label: "Settings · Payments (Stripe, PayPal)",
    group: "Settings",
    keywords: ["stripe", "paypal", "cards", "checkout", "bank", "pay", "test mode"],
    target: { kind: "settings", tab: "payments" },
  },
  {
    id: "topic-shipping",
    label: "Settings · Shipping zones & postage labels",
    group: "Settings",
    keywords: ["shipping", "zones", "postage", "labels", "shippo", "rates", "pickup", "delivery"],
    target: { kind: "settings", tab: "shipping" },
    servicesHide: true,
  },
  {
    id: "topic-taxes",
    label: "Settings · Tax rates & GST/HST",
    group: "Settings",
    keywords: ["tax", "taxes", "gst", "hst", "vat", "sales tax"],
    target: { kind: "settings", tab: "taxes" },
  },
  {
    id: "topic-emails",
    label: "Settings · Emails & reply-to address",
    group: "Settings",
    keywords: ["email", "emails", "gmail", "sender", "reply", "receipt", "templates"],
    target: { kind: "settings", tab: "notifications" },
  },
  {
    id: "topic-google",
    label: "Settings · Google Analytics & Search",
    group: "Settings",
    keywords: ["google", "analytics", "search console", "shopping", "seo", "visitors", "pixels", "ad tracking"],
    target: { kind: "settings", tab: "google" },
  },
  {
    id: "topic-connections",
    label: "Settings · Apps (Mailchimp, Chit Chats, ads and more)",
    group: "Settings",
    keywords: ["apps", "connections", "mailchimp", "chit chats", "chitchats", "integrations", "app store", "clarity", "pixel", "facebook ads", "instagram ads", "pinterest", "tiktok", "google ads", "snapchat", "reddit", "microsoft ads", "bing ads"],
    target: { kind: "settings", tab: "apps" },
  },
  {
    id: "topic-quickbooks",
    label: "Settings · QuickBooks bookkeeping sync",
    group: "Settings",
    keywords: ["quickbooks", "bookkeeping", "accounting", "sync"],
    target: { kind: "settings", tab: "apps", subTab: "quickbooks" },
  },
  {
    id: "topic-team",
    label: "Settings · Team & staff roles",
    group: "Settings",
    keywords: ["team", "staff", "invite", "roles", "bookkeeper", "permissions"],
    target: { kind: "settings", tab: "team" },
  },
  {
    id: "topic-security",
    label: "Settings · Two-step sign-in (Security)",
    group: "Settings",
    keywords: ["security", "two-step", "2fa", "authenticator", "password", "sign-in"],
    target: { kind: "settings", tab: "security" },
  },
  {
    id: "topic-plan",
    label: "Settings · Plan & billing",
    group: "Settings",
    keywords: ["plan", "billing", "trial", "card", "invoice", "subscription", "upgrade"],
    target: { kind: "settings", tab: "plan" },
  },
  {
    id: "topic-accounts",
    label: "Settings · Customer accounts",
    group: "Settings",
    keywords: ["customer accounts", "account", "sign in", "log in", "login", "code", "saved products", "change address", "ask to cancel"],
    target: { kind: "settings", tab: "accounts" },
  },
  {
    id: "topic-questions",
    label: "Settings · Checkout questions",
    group: "Settings",
    keywords: ["checkout questions", "ask at checkout", "delivery date", "engraving", "personalise", "personalize", "custom field", "wrapping"],
    target: { kind: "settings", tab: "questions" },
  },
  {
    id: "topic-rules",
    label: "Settings · Rules",
    group: "Settings",
    keywords: ["rules", "automation", "automatic", "when this happens", "big order", "first order", "hide sold out", "remind me", "workflow"],
    target: { kind: "settings", tab: "rules" },
  },
  {
    id: "topic-refer",
    label: "Settings · Refer a shop",
    group: "Settings",
    keywords: ["refer", "referral", "invite", "recommend", "free month"],
    target: { kind: "settings", tab: "refer" },
  },
  {
    id: "topic-backups",
    label: "Settings · Backups & data export",
    group: "Settings",
    keywords: ["backup", "backups", "export", "download", "privacy", "data", "errors"],
    target: { kind: "settings", tab: "data" },
  },
  {
    id: "topic-close",
    label: "Settings · Close or pause shop",
    group: "Settings",
    keywords: ["close shop", "pause", "maintenance", "shut down"],
    target: { kind: "settings", tab: "close" },
  },
  {
    id: "topic-ways",
    label: "Settings · Ways to sell (Bookings, Events, Classes)",
    group: "Settings",
    keywords: ["ways to sell", "bookings", "events", "classes", "donations", "memberships", "rentals"],
    target: { kind: "settings", tab: "general", anchor: "gs-ways" },
  },
  {
    id: "topic-extras",
    label: "Settings · Extra features (Repeat deliveries, Trade accounts, Points, Ads)",
    group: "Settings",
    keywords: ["extra features", "turn on", "repeat deliveries", "subscriptions", "trade accounts", "wholesale", "points", "loyalty", "rewards", "ads", "advertise"],
    target: { kind: "settings", tab: "general", anchor: "gs-extras" },
  },
  {
    id: "topic-collections",
    label: "Collections · Group products & rules",
    group: "Settings",
    keywords: ["collections", "group", "tags", "featured"],
    target: { kind: "page", page: "collections" },
  },
  {
    id: "topic-filters",
    label: "Filters · What shoppers can narrow your shop by",
    group: "Settings",
    keywords: ["filter", "filters", "colour groups", "color", "size", "brand", "author", "narrow", "facets"],
    target: { kind: "page", page: "filters" },
  },
  {
    id: "topic-countries",
    label: "Prices by country · US dollars, euros, pounds",
    group: "Settings",
    keywords: ["currency", "currencies", "country", "international", "abroad", "usd", "euro", "pounds", "exchange rate", "rounding"],
    target: { kind: "page", page: "countries" },
  },
  {
    id: "topic-languages",
    label: "Languages · your website in Spanish, French, German",
    group: "Settings",
    keywords: ["language", "translate", "translation", "spanish", "french", "german", "multilingual", "bilingual"],
    target: { kind: "page", page: "languages" },
  },
  {
    id: "topic-reports",
    label: "Analytics · your own reports, and notes on days",
    group: "Settings",
    keywords: ["report", "custom report", "saved report", "note", "annotation", "newsletter", "by country", "by month", "compare"],
    target: { kind: "page", page: "analytics" },
  },
  {
    id: "topic-launches",
    label: "Launches · Waiting lists for something new",
    group: "Settings",
    keywords: ["launch", "waitlist", "waiting list", "coming soon", "early access", "release"],
    target: { kind: "page", page: "launches" },
  },
  {
    id: "topic-fair-mode",
    label: "Stockroom · Fair mode & in-person Till",
    group: "Settings",
    keywords: ["fair", "till", "pos", "register", "in person", "market"],
    target: { kind: "stockroom", page: "pos" },
    combinedOnly: true,
    servicesHide: true,
  },
  {
    id: "topic-help",
    label: "Help · Guides & answers",
    group: "Help",
    keywords: ["help", "faq", "guide", "support", "question", "how"],
    target: { kind: "page", page: "help" },
  },
  {
    id: "topic-account",
    label: "Account · Switch shop or manage your account",
    group: "Account",
    keywords: ["account", "switch shop", "your shops", "stores", "profile"],
    target: { kind: "account" },
  },
];

export function filterSearchTopics(
  topics: readonly SearchTopic[],
  opts: { combined?: boolean; servicesOnly?: boolean; hasAccountLink?: boolean; hidden?: ReadonlySet<string> } = {},
): SearchTopic[] {
  return topics.filter((t) => {
    if (t.combinedOnly && !opts.combined) return false;
    if (t.servicesHide && opts.servicesOnly) return false;
    // A page the platform has switched off isn't offered either.
    const at = t.target.kind === "settings" ? `settings/${t.target.tab}` : t.target.kind === "account" ? "" : t.target.kind === "stockroom" ? `stockroom/${t.target.page}` : t.target.page;
    if (opts.hidden?.has(at)) return false;
    if (t.target.kind === "account" && !opts.hasAccountLink) return false;
    return true;
  });
}
