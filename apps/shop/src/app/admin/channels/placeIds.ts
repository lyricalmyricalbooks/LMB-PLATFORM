/** Every place with its own page under Channels (`#channels/<id>`), in the page's order. Small on purpose: the admin's address reader loads it. */
export const PLACE_IDS = ["google", "meta", "pinterest", "tiktok", "snapchat", "reddit", "microsoft"] as const;
export type PlaceId = (typeof PLACE_IDS)[number];
/** Marketplaces: the sale itself happens there (channels/market.ts). */
export const MARKET_IDS = ["ebay", "amazon"] as const;
export type MarketId = (typeof MARKET_IDS)[number];
