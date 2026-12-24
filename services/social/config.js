// The social service's settings, from its own environment only (Secret Manager in the platform project). The platform's
// app keys for each network are read here and nowhere else; no shop project ever holds them. **Off unless
// SOCIAL_ENABLED is "true"** (code plan 27.9 waits on Julian: each network's developer app and its review).
//
//   SOCIAL_ENABLED                          "true" turns social channels on for every shop
//   META_APP_ID / META_APP_SECRET           the Meta app (Facebook Login for Business): Facebook & Instagram
//   META_GRAPH_VERSION                      optional, e.g. "v27.0" (endpoints.js has the default)
//   PINTEREST_APP_ID / PINTEREST_APP_SECRET the Pinterest app
//   TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET the TikTok app
//   TIKTOK_ADS_APP_ID / TIKTOK_ADS_APP_SECRET the TikTok for Business app (product catalogs), not the one above
//   SNAPCHAT_CLIENT_ID / SNAPCHAT_CLIENT_SECRET the app in Snapchat's Business Manager
//   REDDIT_APP_ID / REDDIT_APP_SECRET       the Reddit app
//   EBAY_APP_ID / EBAY_CERT_ID              the eBay app (its App ID and Cert ID)
//   EBAY_RUNAME                             that app's redirect name; eBay wants the name where others want the address
//   AMAZON_CLIENT_ID / AMAZON_CLIENT_SECRET the Amazon app's sign-in keys
//   AMAZON_APP_ID                           that app's own number (amzn1.sp.solution...), which opens Amazon's yes page
//   AMAZON_APP_DRAFT                        "true" while the app isn't listed in Amazon's app store yet
//   SOCIAL_REDIRECT_BASE                    this service's https address; each network's sign-in answer comes back to
//                                           <base>/<network>/oauth, listed exactly so in that network's app
//   SOCIAL_TOKEN_KEY                        32 random bytes in Base64: seals each press's tokens (../payments/tokenSeal.js)
//
//   ADS_PLACES                              the ads service's own setting (../ads/config.js): a network named there is
//                                           asked for its ads permissions too, when a shop connects
//
// A network whose two keys are missing is simply not offered; one key without the other is a mistake and stops start-up.
import { sealingKey } from "../payments/tokenSeal.js";

const text = (value) => (typeof value === "string" ? value.trim() : "");

const KEYS = Object.freeze({
  meta: ["META_APP_ID", "META_APP_SECRET"],
  pinterest: ["PINTEREST_APP_ID", "PINTEREST_APP_SECRET"],
  tiktok: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
  tiktokads: ["TIKTOK_ADS_APP_ID", "TIKTOK_ADS_APP_SECRET"],
  snapchat: ["SNAPCHAT_CLIENT_ID", "SNAPCHAT_CLIENT_SECRET"],
  reddit: ["REDDIT_APP_ID", "REDDIT_APP_SECRET"],
  ebay: ["EBAY_APP_ID", "EBAY_CERT_ID"],
  amazon: ["AMAZON_CLIENT_ID", "AMAZON_CLIENT_SECRET"],
});

function app(env, network) {
  const [idName, secretName] = KEYS[network];
  const id = text(env[idName]);
  const secret = text(env[secretName]);
  if (!id && !secret) return null;
  if (!id || !secret) throw new Error(`${idName} and ${secretName} go together`);
  if (network === "amazon") {
    const appId = text(env.AMAZON_APP_ID);
    if (!/^amzn1\.[A-Za-z0-9.-]{10,120}$/.test(appId)) throw new Error("AMAZON_APP_ID is needed with Amazon's keys: the app's number in Amazon's Solution Provider Portal");
    return Object.freeze({ id, secret, appId, draft: text(env.AMAZON_APP_DRAFT).toLowerCase() === "true" });
  }
  if (network !== "ebay") return Object.freeze({ id, secret });
  const ruName = text(env.EBAY_RUNAME);
  if (!/^[A-Za-z0-9_-]{5,120}$/.test(ruName)) throw new Error("EBAY_RUNAME is needed with eBay's keys: the redirect name in eBay's developer page");
  return Object.freeze({ id, secret, ruName });
}

/** The secrets the platform's server reads (server/deploy.js): every one optional, so the server starts without them. */
export const SOCIAL_SECRETS = Object.freeze([
  { env: "META_APP_ID", secret: "meta-app-id", api: true, jobs: true },
  { env: "META_APP_SECRET", secret: "meta-app-secret", api: true, jobs: true },
  { env: "PINTEREST_APP_ID", secret: "pinterest-app-id", api: true, jobs: true },
  { env: "PINTEREST_APP_SECRET", secret: "pinterest-app-secret", api: true, jobs: true },
  { env: "TIKTOK_CLIENT_KEY", secret: "tiktok-client-key", api: true, jobs: true },
  { env: "TIKTOK_CLIENT_SECRET", secret: "tiktok-client-secret", api: true, jobs: true },
  { env: "TIKTOK_ADS_APP_ID", secret: "tiktok-ads-app-id", api: true, jobs: true },
  { env: "TIKTOK_ADS_APP_SECRET", secret: "tiktok-ads-app-secret", api: true, jobs: true },
  { env: "SNAPCHAT_CLIENT_ID", secret: "snapchat-client-id", api: true, jobs: true },
  { env: "SNAPCHAT_CLIENT_SECRET", secret: "snapchat-client-secret", api: true, jobs: true },
  { env: "REDDIT_APP_ID", secret: "reddit-app-id", api: true, jobs: true },
  { env: "REDDIT_APP_SECRET", secret: "reddit-app-secret", api: true, jobs: true },
  { env: "EBAY_APP_ID", secret: "ebay-app-id", api: true, jobs: true },
  { env: "EBAY_CERT_ID", secret: "ebay-cert-id", api: true, jobs: true },
  { env: "AMAZON_CLIENT_ID", secret: "amazon-client-id", api: true, jobs: true },
  { env: "AMAZON_CLIENT_SECRET", secret: "amazon-client-secret", api: true, jobs: true },
  { env: "SOCIAL_TOKEN_KEY", secret: "social-token-key", api: true, jobs: true },
]);

export function readSocialConfig(env = {}) {
  const enabled = text(env.SOCIAL_ENABLED).toLowerCase() === "true";
  const apps = Object.freeze(Object.fromEntries(Object.keys(KEYS).map((network) => [network, app(env, network)])));
  const any = Object.values(apps).some(Boolean);
  const base = text(env.SOCIAL_REDIRECT_BASE).replace(/\/+$/, "");
  if (base && !/^https:\/\/[^/\s]+(\/\S*)?$/.test(base)) throw new Error("SOCIAL_REDIRECT_BASE must be an https address");
  const keyText = text(env.SOCIAL_TOKEN_KEY);
  if (any && !keyText) throw new Error("SOCIAL_TOKEN_KEY is needed with social app keys");
  if (any && !base) throw new Error("SOCIAL_REDIRECT_BASE is needed with social app keys");
  const metaVersion = text(env.META_GRAPH_VERSION);
  if (metaVersion && !/^v\d{1,3}\.\d$/.test(metaVersion)) throw new Error("META_GRAPH_VERSION looks like v27.0");
  return Object.freeze({
    enabled,
    apps,
    metaVersion: metaVersion || null,
    adsPlaces: Object.freeze(text(env.ADS_PLACES).split(",").map((p) => p.trim().toLowerCase()).filter(Boolean)),
    redirectUrl: (network) => (base ? `${base}/${network}/oauth` : null),
    tokenKey: keyText ? sealingKey(keyText, "SOCIAL_TOKEN_KEY") : null,
  });
}
