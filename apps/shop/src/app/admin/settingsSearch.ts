// Plain-word keyword index for Settings › "Find a setting…" (Round 3):
// lets shop owners search by what they want to do ("refund", "domain", "Stripe", "tax", "backup")
// without guessing which Settings page holds it. Pure; no React, no side effects.

import { looseFit, wordsThatMatter } from "./looseSearch";

export const SETTINGS_KEYWORDS: Record<string, string[]> = {
  "settings/general": [
    "name", "logo", "address", "location", "hours", "vacation", "holiday", "phone", "email", "domain", "web address",
    "url", "pause", "open", "close", "under construction", "stock holds", "downloads", "ai", "french",
  ],
  "settings/shipping": [
    "rates", "postage", "parcel", "shippo", "carrier", "labels", "pickup", "local delivery",
    "zones", "free shipping", "returns", "customs", "weight",
  ],
  "settings/payments": [
    "stripe", "paypal", "cards", "apple pay", "google pay", "manual", "etransfer", "e-transfer",
    "cash", "currency", "cad", "usd", "eur", "refund", "test mode", "payouts",
  ],
  "settings/taxes": [
    "gst", "hst", "pst", "qst", "vat", "sales tax", "tax number", "rates", "nexus", "tax inclusive",
  ],
  "settings/notifications": [
    "emails", "gmail", "smtp", "sender", "reply-to", "order confirmation", "templates", "alerts",
    "receipt", "delivery log", "newsletter",
  ],
  "settings/google": [
    "analytics", "ga4", "search console", "merchant center", "google", "sign in", "visitors", "sitemap",
    "in stock near you", "nearby", "google maps", "store code", "local inventory",
  ],
  "stockroom/sheets": [
    "google sheet", "spreadsheet", "export", "sales log", "sync",
  ],
  "settings/apps": [
    "quickbooks", "mailchimp", "klaviyo", "mailerlite", "slack", "discord", "stallion", "make", "tawk", "live chat", "zapier", "shippo", "chit chats", "integrations", "connected apps", "webhooks", "app store", "clarity", "pinterest", "tiktok",
  ],
  "settings/data": [
    "export", "csv", "json", "privacy", "gdpr", "casl", "data request", "delete customer", "backups",
  ],
  "settings/team": [
    "staff", "members", "invite", "permissions", "roles", "owner", "access",
  ],
  "settings/security": [
    "password", "two-step", "2fa", "authenticator", "mfa", "sessions", "sign in",
  ],
  "settings/plan": [
    "billing", "subscription", "trial", "card", "backup card", "invoices", "bills", "bookkeeper", "running costs", "limit", "pause", "break", "bank feed", "upgrade", "downgrade", "plan",
  ],
  "settings/accounts": [
    "account", "sign in", "log in", "login", "code", "customer", "saved", "wishlist", "address", "cancel", "add to order", "review",
  ],
  "settings/questions": [
    "question", "ask", "delivery date", "delivery day", "engraving", "custom field", "gift wrap", "checkout", "extra field",
  ],
  "settings/rules": [
    "rule", "automatic", "automation", "big order", "first order", "regulars", "sold out", "hide", "late", "abroad", "reminder", "hold",
  ],
  "settings/refer": [
    "refer", "referral", "invite", "friend", "recommend", "free month", "share",
  ],
  "settings/close": [
    "cancel", "close shop", "delete shop", "shut down", "leave", "pause",
  ],
};

export function matchesSettingsQuery(page: { id: string; label: string }, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (page.label.toLowerCase().includes(q)) return true;
  const keywords = SETTINGS_KEYWORDS[page.id] || [];
  // "change my password": every word that matters is one of this page's own. One word on its own is matched as typed.
  return keywords.some((k) => k.includes(q)) || (q.includes(" ") && looseFit(page.label, keywords, wordsThatMatter(q)) > 0);
}
