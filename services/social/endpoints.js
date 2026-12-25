// Every network address, scope and field name the social service uses, in one place (code plan 27; the last three
// networks from the ads and channels plan, 24 December 2026).
// Nothing else in this folder spells a network's path; add one here, with where it was confirmed, or not at all.
//
// Where these were confirmed (4 November 2026):
//   [MI]  developers.facebook.com/docs/instagram-platform/content-publishing: POST /<IG_ID>/media (image_url, caption,
//         alt_text) then POST /<IG_ID>/media_publish (creation_id) on graph.facebook.com for Facebook Login for
//         Business; permissions instagram_basic, instagram_content_publish, pages_read_engagement; 100 posts a day.
//   [MT]  developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/product-tagging:
//         `product_tags` on the image container ([{ product_id, x, y }]), catalog products only.
//   [MF]  Meta's Graph API reference (Facebook Login dialog and code exchange, long-lived tokens through
//         `fb_exchange_token`, /me/accounts with each Page's own token, /<page>/photos, /me/businesses,
//         /<business>/owned_product_catalogs, /<catalog>/product_feeds with a `schedule`, /<catalog>/products with a
//         `retailer_id` filter, DELETE /me/permissions). Checked again in Meta's app review before SOCIAL_ENABLED.
//   [P]   developers.pinterest.com/docs/work-with-organic-content-and-users/create-boards-and-pins/: POST /v5/pins with
//         board_id, link, title, description and media_source { source_type: "image_url", url }; scopes boards:read,
//         boards:write, pins:read, pins:write. The sign-in, token (Basic client authentication, form-encoded), boards
//         list, user account and catalog feed addresses are from Pinterest's v5 reference; checked again at approval.
//   [T]   developers.tiktok.com/doc/content-posting-api-reference-photo-post: POST /v2/post/publish/content/init/ with
//         media_type PHOTO, post_mode DIRECT_POST, post_info (title ≤ 90, description ≤ 4000, privacy_level from the
//         creator info query), source_info { source: "PULL_FROM_URL", photo_images, photo_cover_index }; scope
//         video.publish; the photo's site must be verified with TikTok; unaudited apps post privately only.
//         Sign-in, token, revoke, user info and creator info addresses from TikTok's Login Kit and Content Posting
//         references; checked again in TikTok's audit.
//
// Confirmed on 24 December 2026:
//   [TA]  business-api.tiktok.com/portal/docs, v1.3 pages "Marketing API Authorization", "Marketing API Authentication",
//         "Get Business Centers", "Create a catalog", "Create a feed", "Return codes", and TikTok's own SDK on GitHub for "Update a
//         feed". A separate app from [T]: the answer comes back as `auth_code`, the token goes in `Access-Token` and
//         doesn't end, every answer carries `code` (0 is fine). The product file may be CSV or XML.
//   [S]   developers.snap.com/api/marketing-api/Ads-API: "Authentication", "Organizations", "Dynamic Product Ads". One
//         feed per catalog, so a changed address updates the feed (PUT) instead of making another. Making a catalog needs
//         an organization admin.
//   [R]   ads-api-reddit.netlify.app/docs/v3 (Reddit's Ads API pages): "Set Up a Catalog", "Fetch Ad Accounts", "Update
//         Product Feed". Open to every developer, no approval; asks for a plain, honest User-Agent.
//   [E]   developer.ebay.com/develop: "Authorization guide" (the sign-in page, the token address, the redirect named by a
//         "RuName" and not by its address), and the published API contracts of Inventory v1, Account v1, Fulfillment v1,
//         Taxonomy v1, Identity v1 and Notification v1. What services/marketplaces/ebay.js calls is confirmed there too.
// Microsoft is left out on purpose: its Merchant Center reads a file from a link daily already, and its API can't find a
// shop's store ("closed-beta participants only", learn.microsoft.com/advertising/shopping-content/store-resource).

/**
 * Meta's Graph API version. A new app can't use an older one, and the ads calls stop working about a year after a version
 * comes out (v25's on 23 February 2027), much sooner than the rest: move this forward every autumn. [MF], 24 December 2026
 */
export const META_VERSION = "v27.0";

export const META = Object.freeze({
  authorize: (version = META_VERSION) => `https://www.facebook.com/${version}/dialog/oauth`, // [MF]
  graph: (version = META_VERSION) => `https://graph.facebook.com/${version}`, // [MF] [MI]
  // Pages and their Instagram accounts, posting to both, and the catalog. [MI] [MF]
  scopes: Object.freeze([
    "pages_show_list", "pages_read_engagement", "pages_manage_posts",
    "instagram_basic", "instagram_content_publish",
    "business_management", "catalog_management",
  ]),
  /** Asked for as well while shops can make ads there (ADS_PLACES): the ads, and speaking as the shop's Page in them. */
  adsScopes: Object.freeze(["ads_management", "pages_manage_ads"]),
  /** The error code Meta gives for a token that no longer works (expired, changed password, app removed). [MF] */
  lostTokenCode: 190,
});

export const PINTEREST = Object.freeze({
  authorize: "https://www.pinterest.com/oauth/", // [P]
  token: "https://api.pinterest.com/v5/oauth/token", // [P]
  api: "https://api.pinterest.com/v5", // [P]
  scopes: Object.freeze(["user_accounts:read", "boards:read", "boards:write", "pins:read", "pins:write", "catalogs:read", "catalogs:write"]),
  /** Asked for as well while shops can make ads there (ADS_PLACES). `billing:read` only answers "is there a card". */
  adsScopes: Object.freeze(["ads:read", "ads:write", "billing:read"]),
});

export const TIKTOK = Object.freeze({
  authorize: "https://www.tiktok.com/v2/auth/authorize/", // [T]
  token: "https://open.tiktokapis.com/v2/oauth/token/", // [T]
  revoke: "https://open.tiktokapis.com/v2/oauth/revoke/", // [T]
  api: "https://open.tiktokapis.com/v2", // [T]
  scopes: Object.freeze(["user.info.basic", "video.publish"]),
  /** Title and description limits for a photo post. [T] */
  titleMax: 90,
  descriptionMax: 4000,
});

/** TikTok's product catalogs: the TikTok for Business app, a different one from the app that posts. [TA] */
export const TIKTOK_ADS = Object.freeze({
  authorize: "https://business-api.tiktok.com/portal/auth",
  api: "https://business-api.tiktok.com/open_api/v1.3",
  /** Its codes for access it no longer accepts, and for being asked too often. */
  lostTokenCodes: Object.freeze([40102, 40104, 40105]),
  busyCodes: Object.freeze([40016, 40100, 40133]),
});

export const SNAPCHAT = Object.freeze({
  authorize: "https://accounts.snapchat.com/login/oauth2/authorize", // [S]
  token: "https://accounts.snapchat.com/login/oauth2/access_token", // [S]
  api: "https://adsapi.snapchat.com/v1", // [S]
  /** Public Profiles live at an address of their own. */
  profiles: "https://businessapi.snapchat.com/v1",
  scopes: Object.freeze(["snapchat-marketing-api"]),
});

export const REDDIT = Object.freeze({
  authorize: "https://www.reddit.com/api/v1/authorize", // [R]
  token: "https://www.reddit.com/api/v1/access_token", // [R]
  api: "https://ads-api.reddit.com/api/v3", // [R]
  scopes: Object.freeze(["adsread", "adsedit"]),
  userAgent: "web:colophon-shops:v1.0",
});

/** eBay: a place where the sale itself happens (services/marketplaces lists the products and reads the orders). [E] */
export const EBAY = Object.freeze({
  authorize: "https://auth.ebay.com/oauth2/authorize",
  token: "https://api.ebay.com/identity/v1/oauth2/token",
  revoke: "https://api.ebay.com/identity/v1/oauth2/token/revoke",
  api: "https://api.ebay.com",
  /** Who signed in lives at an address of its own. */
  identity: "https://apiz.ebay.com/commerce/identity/v1/user/",
  scopes: Object.freeze([
    "https://api.ebay.com/oauth/api_scope", "https://api.ebay.com/oauth/api_scope/sell.inventory", "https://api.ebay.com/oauth/api_scope/sell.account",
    "https://api.ebay.com/oauth/api_scope/sell.fulfillment", "https://api.ebay.com/oauth/api_scope/commerce.identity.readonly",
  ]),
  /** For what the platform asks as itself, with no shop signed in. */
  appScope: "https://api.ebay.com/oauth/api_scope",
});

/** Amazon: another marketplace. North America's sellers share one address for their calls; where they sign in follows their country. [A] */
export const AMAZON = Object.freeze({
  authorize: Object.freeze({ CA: "https://sellercentral.amazon.ca/apps/authorize/consent", US: "https://sellercentral.amazon.com/apps/authorize/consent" }),
  token: "https://api.amazon.com/auth/o2/token",
  api: "https://sellingpartnerapi-na.amazon.com",
  userAgent: "Colophon/1.0 (Language=JavaScript)",
});

/**
 * The networks a shop can connect, in the order the admin lists them, and what each can do: `posts` is a place for Social
 * posts, `catalog` takes the shop's product file, `sells` is a marketplace where the sale itself happens. TikTok is two connections because TikTok runs two separate programmes.
 */
export const NETWORK_CAN = Object.freeze({
  meta: Object.freeze({ posts: true, catalog: true }),
  pinterest: Object.freeze({ posts: true, catalog: true }),
  tiktok: Object.freeze({ posts: true, catalog: false }),
  tiktokads: Object.freeze({ posts: false, catalog: true }),
  snapchat: Object.freeze({ posts: false, catalog: true }),
  reddit: Object.freeze({ posts: false, catalog: true }),
  ebay: Object.freeze({ posts: false, catalog: false, sells: true }),
  amazon: Object.freeze({ posts: false, catalog: false, sells: true }),
});
export const NETWORKS = Object.freeze(Object.keys(NETWORK_CAN));
/** What each network calls itself to a shop. */
export const NETWORK_NAMES = Object.freeze({
  meta: "Facebook & Instagram", pinterest: "Pinterest", tiktok: "TikTok", tiktokads: "TikTok product list", snapchat: "Snapchat", reddit: "Reddit", ebay: "eBay", amazon: "Amazon",
});
/** Instagram's caption limit is the shortest of the three that take posts. [MI] */
export const CAPTION_MAX = 2200;
