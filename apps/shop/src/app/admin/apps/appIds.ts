import type { AdCompany } from "../../lib/adPixels";

/** Every app with its own page under Settings › Apps (`#settings/apps/<id>`), in catalog.ts's order. Small on purpose: the admin's address reader loads it. */
export const APP_IDS = [
  "klaviyo", "mailerlite", "mailchimp", "discord", "slack", "chitchats", "shippo", "stallion", "googlesheets", "tawk", "google", "clarity",
  "facebook", "pinterest", "tiktok", "googleads", "snapchat", "reddit", "microsoftads", "make", "zapier", "quickbooks", "anyapp",
] as const;
export type AppId = (typeof APP_IDS)[number];

/** Each ad app's company in lib/adPixels.ts, which keeps its code. */
export const AD_APPS = { facebook: "meta", pinterest: "pinterest", tiktok: "tiktok", googleads: "google", snapchat: "snapchat", reddit: "reddit", microsoftads: "microsoft" } as const satisfies Partial<Record<AppId, AdCompany>>;
export type AdAppId = keyof typeof AD_APPS;
export const AD_APP_IDS = Object.keys(AD_APPS) as AdAppId[];
