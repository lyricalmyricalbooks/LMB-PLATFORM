/** Every app with its own page under Settings › Apps (`#settings/apps/<id>`), in catalog.ts's order. Small on purpose: the admin's address reader loads it. */
export const APP_IDS = [
  "klaviyo", "mailerlite", "mailchimp", "discord", "chitchats", "stallion", "googlesheets", "tawk", "google", "clarity",
  "facebook", "pinterest", "tiktok", "make", "zapier", "quickbooks", "anyapp",
] as const;
export type AppId = (typeof APP_IDS)[number];
