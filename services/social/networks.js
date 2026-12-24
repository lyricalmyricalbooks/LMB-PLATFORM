// The networks' clients, each with the same shape, so the service (social.js) never spells a network's call:
//
//   authorizeUrl({ state, redirectUrl })              the press's browser goes here to say yes
//   exchangeCode({ code, redirectUrl })               -> tokens { accessToken, refreshToken?, accessExpiresAt?, refreshExpiresAt? }
//   refresh(tokens)                                   -> fresh tokens (Pinterest, TikTok); Meta's Page tokens don't end
//   places(tokens)                                    -> { accountName, places: [{ id, kind, name }], placeTokens: { id: token } }
//   sendCatalog(tokens, { feedUrl, name, currency, country, locale, place, existing, keep })  -> { catalogId, feedId }
//                                                     (all but the TikTok that posts). `existing` holds what was made
//                                                     before; `keep(catalogId)` saves a new catalog before its feed is
//                                                     made, so a try that stops half-way never makes a second one
//   publish(tokens, place, post, extra)               -> { remoteId } (Meta, Pinterest, TikTok)
//   api(tokens, path, options)                        one call as the shop, for the ads service (all but TikTok posting)
//   revoke(tokens)                                    gives the press's permission back (best effort)
//
// Every address comes from endpoints.js. `fetch` is injected; tests use fakes.js. A network's refusal is a
// SocialApiError; `lost` marks a token that no longer works (the press must connect again).
import { AMAZON, EBAY, META, META_VERSION, PINTEREST, REDDIT, SNAPCHAT, TIKTOK, TIKTOK_ADS } from "./endpoints.js";

export class SocialApiError extends Error {
  constructor(network, status, message, { lost = false, code = null } = {}) {
    super(message);
    this.name = "SocialApiError";
    this.network = network;
    this.status = status;
    this.lost = lost;
    this.code = code;
  }
}

const form = (fields) => new URLSearchParams(Object.entries(fields).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])).toString();
const withQuery = (url, query = {}) => {
  const u = new URL(url);
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null) u.searchParams.set(k, String(v));
  return u.toString();
};
const secondsFrom = (now, seconds) => (Number.isFinite(Number(seconds)) && Number(seconds) > 0 ? now + Number(seconds) * 1000 : null);

/** A network saying no to a sign-in, as against being down for a moment: only a no ends the connection. */
const refused = (status) => status >= 400 && status < 500 && status !== 429;

async function send(fetch, network, url, { method = "GET", headers = {}, body, timeoutMs = 20000 } = {}) {
  let response;
  try {
    response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    throw new SocialApiError(network, 503, `${network} didn't answer: ${err?.message || err}`);
  }
  let answer = null;
  try { answer = await response.json(); } catch { answer = null; }
  return { status: response.status, ok: response.ok, answer: answer ?? {} };
}

// ── Meta: Facebook Pages and their Instagram accounts ─────────────────────────────────────────────────────────────

export function createMetaClient({ fetch, app, version = META_VERSION, ads = false, now = () => Date.now() }) {
  const graph = META.graph(version);
  async function gx(path, { method = "GET", token, query = {}, fields } = {}) {
    const isGet = method === "GET" || method === "DELETE";
    const params = { ...query, ...(token ? { access_token: token } : {}) };
    const url = isGet ? withQuery(`${graph}${path}`, params) : `${graph}${path}`;
    const { status, ok, answer } = await send(fetch, "meta", url, {
      method,
      ...(isGet ? {} : { headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ ...params, ...fields }) }),
    });
    if (!ok || answer.error) {
      const code = answer.error?.code ?? null;
      throw new SocialApiError("meta", status || 400, answer.error?.message || "Meta refused the call.", { lost: code === META.lostTokenCode || status === 401, code });
    }
    return answer;
  }

  return {
    network: "meta",
    authorizeUrl: ({ state, redirectUrl }) => withQuery(META.authorize(version), {
      client_id: app.id, redirect_uri: redirectUrl, state, response_type: "code", scope: [...META.scopes, ...(ads ? META.adsScopes : [])].join(","),
    }),
    async exchangeCode({ code, redirectUrl }) {
      const short = await gx("/oauth/access_token", { query: { client_id: app.id, client_secret: app.secret, redirect_uri: redirectUrl, code } });
      // A long-lived user token (about 60 days); the Page tokens read with it never end. [MF]
      const long = await gx("/oauth/access_token", { query: { grant_type: "fb_exchange_token", client_id: app.id, client_secret: app.secret, fb_exchange_token: short.access_token } });
      return { accessToken: long.access_token, accessExpiresAt: secondsFrom(now(), long.expires_in) };
    },
    /** One call as the shop, for the ads service (services/ads/meta.js). */
    api: (tokens, path, options) => gx(path, { ...options, token: tokens.accessToken }),
    async refresh(tokens) { return tokens; },
    async places(tokens) {
      const me = await gx("/me", { token: tokens.accessToken, query: { fields: "id,name" } });
      const pages = await gx("/me/accounts", { token: tokens.accessToken, query: { fields: "id,name,access_token,instagram_business_account{id,username}", limit: 100 } });
      const places = [];
      const placeTokens = {};
      for (const page of pages.data ?? []) {
        if (!page?.id || !page.access_token) continue;
        places.push({ id: `fb:${page.id}`, kind: "facebookPage", name: page.name || "Facebook Page" });
        placeTokens[`fb:${page.id}`] = page.access_token;
        const ig = page.instagram_business_account;
        if (ig?.id) {
          places.push({ id: `ig:${ig.id}`, kind: "instagram", name: ig.username ? `@${ig.username}` : "Instagram", pageId: page.id });
          placeTokens[`ig:${ig.id}`] = page.access_token;
        }
      }
      return { accountName: me.name || null, places, placeTokens };
    },
    async sendCatalog(tokens, { feedUrl, name, currency, existing = {}, keep = async () => {} }) {
      let catalogId = existing.catalogId ?? null;
      if (!catalogId) {
        const businesses = await gx("/me/businesses", { token: tokens.accessToken, query: { fields: "id,name" } });
        const business = businesses.data?.[0];
        if (!business?.id) throw new SocialApiError("meta", 409, "No business account", { code: "no_business" });
        catalogId = (await gx(`/${business.id}/owned_product_catalogs`, { method: "POST", token: tokens.accessToken, fields: { name } })).id;
        await keep(String(catalogId));
      }
      let feedId = existing.feedId ?? null;
      if (!feedId) {
        feedId = (await gx(`/${catalogId}/product_feeds`, {
          method: "POST", token: tokens.accessToken,
          fields: { name, default_currency: currency, schedule: JSON.stringify({ interval: "DAILY", url: feedUrl, hour: 3 }) },
        })).id;
      }
      return { catalogId: String(catalogId), feedId: String(feedId) };
    },
    /** The catalog's own id for a product the shop's file lists as `retailerId`, or null while Meta hasn't read it. [MF] */
    async findProduct(tokens, catalogId, retailerId) {
      const found = await gx(`/${catalogId}/products`, { token: tokens.accessToken, query: { fields: "id,retailer_id", filter: JSON.stringify({ retailer_id: { eq: retailerId } }) } });
      return found.data?.[0]?.id ?? null;
    },
    async publish(tokens, place, post, { productId = null } = {}) {
      const token = tokens.placeTokens?.[place.id];
      if (!token) throw new SocialApiError("meta", 401, "That Page is no longer shared", { lost: true });
      const caption = post.link ? `${post.caption}\n\n${post.link}` : post.caption;
      if (place.kind === "facebookPage") {
        const pageId = place.id.slice(3);
        const done = await gx(`/${pageId}/photos`, { method: "POST", token, fields: { url: post.imageUrl, message: caption } });
        return { remoteId: String(done.post_id || done.id) };
      }
      const igId = place.id.slice(3);
      const fields = { image_url: post.imageUrl, caption, ...(post.altText ? { alt_text: post.altText } : {}) };
      if (productId) fields.product_tags = JSON.stringify([{ product_id: productId, x: 0.5, y: 0.5 }]);
      const container = await gx(`/${igId}/media`, { method: "POST", token, fields });
      const done = await gx(`/${igId}/media_publish`, { method: "POST", token, fields: { creation_id: container.id } });
      return { remoteId: String(done.id) };
    },
    async revoke(tokens) { await gx("/me/permissions", { method: "DELETE", token: tokens.accessToken }); },
  };
}

// ── Pinterest ─────────────────────────────────────────────────────────────────────────────────────────────────────

export function createPinterestClient({ fetch, app, ads = false, now = () => Date.now() }) {
  const basic = `Basic ${Buffer.from(`${app.id}:${app.secret}`).toString("base64")}`;
  async function px(path, { method = "GET", token, json, query } = {}) {
    const url = withQuery(`${PINTEREST.api}${path}`, query);
    const { status, ok, answer } = await send(fetch, "pinterest", url, {
      method, headers: { Authorization: `Bearer ${token}`, ...(json ? { "Content-Type": "application/json" } : {}) },
      body: json ? JSON.stringify(json) : undefined,
    });
    if (!ok) throw new SocialApiError("pinterest", status, answer.message || "Pinterest refused the call.", { lost: status === 401, code: answer.code ?? null });
    return answer;
  }
  async function tokenCall(fields) {
    const { status, ok, answer } = await send(fetch, "pinterest", PINTEREST.token, {
      method: "POST", headers: { Authorization: basic, "Content-Type": "application/x-www-form-urlencoded" }, body: form(fields),
    });
    if (!ok || !answer.access_token) throw new SocialApiError("pinterest", status || 400, answer.message || "Pinterest refused the sign-in.", { lost: fields.grant_type === "refresh_token" && refused(status) });
    const at = now();
    return {
      accessToken: answer.access_token,
      refreshToken: answer.refresh_token ?? fields.refresh_token ?? null,
      accessExpiresAt: secondsFrom(at, answer.expires_in),
      refreshExpiresAt: secondsFrom(at, answer.refresh_token_expires_in),
    };
  }
  return {
    network: "pinterest",
    authorizeUrl: ({ state, redirectUrl }) => withQuery(PINTEREST.authorize, {
      client_id: app.id, redirect_uri: redirectUrl, response_type: "code", scope: [...PINTEREST.scopes, ...(ads ? PINTEREST.adsScopes : [])].join(","), state,
    }),
    exchangeCode: ({ code, redirectUrl }) => tokenCall({ grant_type: "authorization_code", code, redirect_uri: redirectUrl }),
    /** One call as the shop, for the ads service (services/ads/pinterest.js). */
    api: (tokens, path, options) => px(path, { ...options, token: tokens.accessToken }),
    async refresh(tokens) {
      const fresh = await tokenCall({ grant_type: "refresh_token", refresh_token: tokens.refreshToken });
      return { ...tokens, ...fresh, refreshExpiresAt: fresh.refreshExpiresAt ?? tokens.refreshExpiresAt ?? null };
    },
    async places(tokens) {
      const me = await px("/user_account", { token: tokens.accessToken });
      const boards = await px("/boards", { token: tokens.accessToken, query: { page_size: 100 } });
      return {
        accountName: me.username || null,
        places: (boards.items ?? []).filter((b) => b?.id).map((b) => ({ id: `pin:${b.id}`, kind: "pinterestBoard", name: b.name || "Board" })),
        placeTokens: {},
      };
    },
    async sendCatalog(tokens, { feedUrl, name, currency, locale, existing = {} }) {
      if (existing.feedId) return { catalogId: existing.catalogId ?? null, feedId: existing.feedId };
      const feed = await px("/catalogs/feeds", {
        method: "POST", token: tokens.accessToken,
        json: { name, format: "CSV", location: feedUrl, default_currency: currency, default_locale: locale, catalog_type: "RETAIL" },
      });
      return { catalogId: feed.catalog_id ? String(feed.catalog_id) : null, feedId: String(feed.id) };
    },
    async publish(tokens, place, post) {
      const pin = await px("/pins", {
        method: "POST", token: tokens.accessToken,
        json: {
          board_id: place.id.slice(4), link: post.link, title: (post.title || "").slice(0, 100), description: post.caption.slice(0, 500),
          ...(post.altText ? { alt_text: post.altText.slice(0, 500) } : {}),
          media_source: { source_type: "image_url", url: post.imageUrl },
        },
      });
      return { remoteId: String(pin.id) };
    },
    async revoke() { /* Pinterest has no revoke call; the press removes the app in their settings. Tokens are deleted here. */ },
  };
}

// ── TikTok ────────────────────────────────────────────────────────────────────────────────────────────────────────

export function createTikTokClient({ fetch, app, now = () => Date.now() }) {
  const tiktokError = (status, answer, fallback) => {
    const code = answer?.error?.code ?? answer?.error ?? null;
    const lost = status === 401 || code === "access_token_invalid" || code === "invalid_grant";
    return new SocialApiError("tiktok", status || 400, answer?.error?.message || answer?.error_description || fallback, { lost, code });
  };
  async function tx(path, { token, json, query } = {}) {
    const { status, ok, answer } = await send(fetch, "tiktok", withQuery(`${TIKTOK.api}${path}`, query), {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify(json ?? {}),
    });
    if (!ok || (answer.error?.code && answer.error.code !== "ok")) throw tiktokError(status, answer, "TikTok refused the call.");
    return answer.data ?? {};
  }
  async function tokenCall(url, fields) {
    const { status, ok, answer } = await send(fetch, "tiktok", url, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form({ client_key: app.id, client_secret: app.secret, ...fields }),
    });
    if (!ok || answer.error) throw tiktokError(status, answer, "TikTok refused the sign-in.");
    return answer;
  }
  async function tokens(fields) {
    const answer = await tokenCall(TIKTOK.token, fields);
    const at = now();
    return {
      accessToken: answer.access_token, refreshToken: answer.refresh_token ?? null, openId: answer.open_id ?? null,
      accessExpiresAt: secondsFrom(at, answer.expires_in), refreshExpiresAt: secondsFrom(at, answer.refresh_expires_in),
    };
  }
  return {
    network: "tiktok",
    authorizeUrl: ({ state, redirectUrl }) => withQuery(TIKTOK.authorize, {
      client_key: app.id, scope: TIKTOK.scopes.join(","), response_type: "code", redirect_uri: redirectUrl, state,
    }),
    exchangeCode: ({ code, redirectUrl }) => tokens({ grant_type: "authorization_code", code, redirect_uri: redirectUrl }),
    async refresh(old) {
      try {
        return { ...old, ...(await tokens({ grant_type: "refresh_token", refresh_token: old.refreshToken })) };
      } catch (err) {
        if (err instanceof SocialApiError && refused(err.status)) err.lost = true;
        throw err;
      }
    },
    async places(t) {
      const { status, ok, answer } = await send(fetch, "tiktok", withQuery(`${TIKTOK.api}/user/info/`, { fields: "open_id,display_name" }), {
        headers: { Authorization: `Bearer ${t.accessToken}` },
      });
      if (!ok || (answer.error?.code && answer.error.code !== "ok")) throw tiktokError(status, answer, "TikTok refused the call.");
      const name = answer.data?.user?.display_name || null;
      return { accountName: name, places: [{ id: `tt:${t.openId || "me"}`, kind: "tiktok", name: name || "TikTok" }], placeTokens: {} };
    },
    async sendCatalog() { throw new SocialApiError("tiktok", 409, "TikTok's catalog needs TikTok Shop", { code: "no_catalog" }); },
    async publish(t, _place, post) {
      // The creator's own privacy choices come first [T]: public when allowed, otherwise the first one offered (an
      // unaudited app is offered "only me").
      const creator = await tx("/post/publish/creator_info/query/", { token: t.accessToken });
      const options = Array.isArray(creator.privacy_level_options) ? creator.privacy_level_options : [];
      const privacy = options.includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : options[0] || "SELF_ONLY";
      const done = await tx("/post/publish/content/init/", {
        token: t.accessToken,
        json: {
          media_type: "PHOTO", post_mode: "DIRECT_POST",
          post_info: {
            title: (post.title || "").slice(0, TIKTOK.titleMax),
            description: (post.link ? `${post.caption}\n\n${post.link}` : post.caption).slice(0, TIKTOK.descriptionMax),
            privacy_level: privacy, disable_comment: false, auto_add_music: true,
          },
          source_info: { source: "PULL_FROM_URL", photo_images: [post.imageUrl], photo_cover_index: 0 },
        },
      });
      return { remoteId: String(done.publish_id || ""), privacy };
    },
    async revoke(t) { await tokenCall(TIKTOK.revoke, { token: t.accessToken }); },
  };
}

// ── The product list networks: TikTok for Business, Snapchat, Reddit ──────────────────────────────────────────────
//
// Each holds catalogs in a business account and reads the shop's product file by itself every day, at three in the
// morning UTC. They take no posts.

const noPosts = (network) => async () => { throw new SocialApiError(network, 409, "This network takes no posts", { code: "no_posts" }); };
const businessPlace = (prefix, id, name, fallback) => ({ id: `${prefix}:${id}`, kind: "business", name: name || fallback });
const businessId = (network, place) => {
  if (!place?.id) throw new SocialApiError(network, 409, "No business account", { code: "no_business" });
  return place.id.slice(place.id.indexOf(":") + 1);
};

export function createTikTokAdsClient({ fetch, app }) {
  async function tx(path, { token, json, query } = {}) {
    const { status, ok, answer } = await send(fetch, "tiktokads", withQuery(`${TIKTOK_ADS.api}${path}`, query), {
      method: json ? "POST" : "GET",
      headers: { ...(token ? { "Access-Token": token } : {}), ...(json ? { "Content-Type": "application/json" } : {}) },
      body: json ? JSON.stringify(json) : undefined,
    });
    // TikTok answers 200 with its own code; 0 is the only good one. [TA]
    if (!ok || answer.code !== 0) {
      throw new SocialApiError("tiktokads", TIKTOK_ADS.busyCodes.includes(answer.code) ? 429 : ok ? 400 : status, answer.message || "TikTok refused the call.", { lost: status === 401 || TIKTOK_ADS.lostTokenCodes.includes(answer.code), code: answer.code ?? null });
    }
    return answer.data ?? {};
  }
  return {
    network: "tiktokads",
    /** One call as the shop, for the ads service (services/ads/tiktok.js). Lists go in an address as JSON; `asApp` adds the app's own keys. */
    api: (tokens, path, { query, json, asApp = false } = {}) => tx(path, {
      token: tokens.accessToken, json,
      query: { ...Object.fromEntries(Object.entries(query ?? {}).map(([k, v]) => [k, v !== null && typeof v === "object" ? JSON.stringify(v) : v])), ...(asApp ? { app_id: app.id, secret: app.secret } : {}) },
    }),
    authorizeUrl: ({ state, redirectUrl }) => withQuery(TIKTOK_ADS.authorize, { app_id: app.id, state, redirect_uri: redirectUrl }),
    /** The answer comes back as `auth_code`; its `code` is an older name for the same thing. [TA] */
    codeOf: (query) => query.auth_code || query.code,
    async exchangeCode({ code }) {
      const data = await tx("/oauth2/access_token/", { json: { app_id: app.id, secret: app.secret, auth_code: code } });
      if (!data.access_token) throw new SocialApiError("tiktokads", 400, "TikTok gave no access.");
      return { accessToken: data.access_token };
    },
    async refresh(tokens) { return tokens; },
    async places(tokens) {
      const data = await tx("/bc/get/", { token: tokens.accessToken, query: { page: 1, page_size: 50 } });
      const places = (data.list ?? []).map((row) => row?.bc_info).filter((b) => b?.bc_id).map((b) => businessPlace("ttb", b.bc_id, b.name, "TikTok business"));
      return { accountName: places[0]?.name ?? null, places, placeTokens: {} };
    },
    async sendCatalog(tokens, { feedUrl, name, currency, country, place, existing = {}, keep = async () => {} }) {
      if (existing.feedId && existing.feedUrl === feedUrl) return { catalogId: existing.catalogId, feedId: existing.feedId };
      const token = tokens.accessToken;
      const bc = businessId("tiktokads", place);
      let catalogId = existing.catalogId ?? null;
      if (!catalogId) {
        const made = await tx("/catalog/create/", { token, json: { bc_id: bc, name: name.slice(0, 128), catalog_type: "ECOM", catalog_conf: { region_code: country, currency } } });
        catalogId = String(made.catalog_id);
        await keep(catalogId);
      }
      const feed = {
        bc_id: bc, catalog_id: catalogId, feed_name: name.slice(0, 128), update_mode: "OVERWRITE",
        schedule_param: { source: { uri: feedUrl }, interval_type: "DAILY", timezone: "UTC", hour: 3, minute: 0 },
      };
      if (existing.feedId) {
        await tx("/catalog/feed/update/", { token, json: { ...feed, feed_id: existing.feedId } });
        return { catalogId, feedId: existing.feedId };
      }
      const made = await tx("/catalog/feed/create/", { token, json: feed });
      return { catalogId, feedId: String(made.feed_id) };
    },
    publish: noPosts("tiktokads"),
    async revoke(tokens) { await tx("/oauth2/revoke_token/", { json: { app_id: app.id, secret: app.secret, access_token: tokens.accessToken } }); },
  };
}

export function createSnapchatClient({ fetch, app, now = () => Date.now() }) {
  /** Snapchat puts each answer in a list, each with its own yes or no. [S] */
  async function sx(path, { method = "GET", token, query, json, list, item, any = false, at = "api" } = {}) {
    const { status, ok, answer } = await send(fetch, "snapchat", withQuery(`${SNAPCHAT[at]}${path}`, query), {
      method, headers: { Authorization: `Bearer ${token}`, ...(json ? { "Content-Type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined,
    });
    const rows = Array.isArray(answer[list]) ? answer[list] : [];
    const no = rows.find((r) => String(r?.sub_request_status ?? "SUCCESS").toUpperCase() !== "SUCCESS");
    if (!ok || no || String(answer.request_status ?? "SUCCESS").toUpperCase() !== "SUCCESS") {
      throw new SocialApiError("snapchat", ok ? 400 : status, no?.sub_request_error_reason || answer.display_message || answer.debug_message || "Snapchat refused the call.", { lost: status === 401, code: answer.error_code ?? null });
    }
    return rows.map((r) => (item ? r?.[item] : r)).filter((r) => (any ? r : r?.id));
  }
  async function tokenCall(fields) {
    const { status, ok, answer } = await send(fetch, "snapchat", SNAPCHAT.token, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ client_id: app.id, client_secret: app.secret, ...fields }),
    });
    if (!ok || !answer.access_token) throw new SocialApiError("snapchat", ok ? 400 : status, answer.error_description || "Snapchat refused the sign-in.", { lost: fields.grant_type === "refresh_token" && refused(status) });
    return { accessToken: answer.access_token, refreshToken: answer.refresh_token ?? fields.refresh_token ?? null, accessExpiresAt: secondsFrom(now(), answer.expires_in) };
  }
  return {
    network: "snapchat",
    /** One call as the shop, for the ads service (services/ads/snapchat.js). `any`: rows that carry no id of their own; `at`: "profiles" for its other address. */
    api: (tokens, path, options) => sx(path, { ...options, token: tokens.accessToken }),
    authorizeUrl: ({ state, redirectUrl }) => withQuery(SNAPCHAT.authorize, { client_id: app.id, redirect_uri: redirectUrl, response_type: "code", scope: SNAPCHAT.scopes.join(" "), state }),
    exchangeCode: ({ code, redirectUrl }) => tokenCall({ grant_type: "authorization_code", code, redirect_uri: redirectUrl }),
    refresh: async (tokens) => ({ ...tokens, ...(await tokenCall({ grant_type: "refresh_token", refresh_token: tokens.refreshToken })) }),
    async places(tokens) {
      const found = await sx("/me/organizations", { token: tokens.accessToken, list: "organizations", item: "organization" });
      const places = found.map((o) => businessPlace("snap", o.id, o.name, "Snapchat business"));
      return { accountName: places[0]?.name ?? null, places, placeTokens: {} };
    },
    async sendCatalog(tokens, { feedUrl, name, currency, place, existing = {}, keep = async () => {} }) {
      if (existing.feedId && existing.feedUrl === feedUrl) return { catalogId: existing.catalogId, feedId: existing.feedId };
      const token = tokens.accessToken;
      const org = businessId("snapchat", place);
      let catalogId = existing.catalogId ?? null;
      if (!catalogId) {
        const [made] = await sx(`/organizations/${encodeURIComponent(org)}/catalogs`, { method: "POST", token, list: "catalogs", item: "catalog", json: { catalogs: [{ organization_id: org, name, vertical: "COMMERCE" }] } });
        if (!made) throw new SocialApiError("snapchat", 502, "Snapchat made no catalog.");
        catalogId = made.id;
        await keep(catalogId);
      }
      const feed = {
        ...(existing.feedId ? { id: existing.feedId } : {}), catalog_id: catalogId, name, default_currency: currency, status: "ACTIVE",
        schedule: { url: feedUrl, interval_type: "DAILY", timezone: "UTC", hour: 3, minute: 0 },
      };
      const [made] = await sx(`/catalogs/${encodeURIComponent(catalogId)}/product_feeds`, { method: existing.feedId ? "PUT" : "POST", token, list: "product_feeds", item: "product_feed", json: { product_feeds: [feed] } });
      if (!made) throw new SocialApiError("snapchat", 502, "Snapchat made no feed.");
      return { catalogId, feedId: made.id };
    },
    publish: noPosts("snapchat"),
    async revoke() { /* Snapchat has no revoke call; the shop removes the app in its Snapchat settings. Tokens are deleted here. */ },
  };
}

export function createRedditClient({ fetch, app, now = () => Date.now() }) {
  const basic = `Basic ${Buffer.from(`${app.id}:${app.secret}`).toString("base64")}`;
  const agent = { "User-Agent": REDDIT.userAgent };
  async function rx(path, { method = "GET", token, query, data } = {}) {
    const { status, ok, answer } = await send(fetch, "reddit", withQuery(`${REDDIT.api}${path}`, query), {
      method, headers: { ...agent, Authorization: `Bearer ${token}`, ...(data ? { "Content-Type": "application/json" } : {}) }, body: data ? JSON.stringify({ data }) : undefined,
    });
    if (!ok) throw new SocialApiError("reddit", status, answer.error?.message || answer.message || "Reddit refused the call.", { lost: status === 401, code: answer.error?.code ?? null });
    return answer.data ?? null;
  }
  async function tokenCall(fields) {
    const { status, ok, answer } = await send(fetch, "reddit", REDDIT.token, {
      method: "POST", headers: { ...agent, Authorization: basic, "Content-Type": "application/x-www-form-urlencoded" }, body: form(fields),
    });
    // Reddit can answer 200 with an `error` in it.
    if (!ok || !answer.access_token) throw new SocialApiError("reddit", ok ? 400 : status, String(answer.error || "Reddit refused the sign-in."), { lost: fields.grant_type === "refresh_token" && (ok || refused(status)) });
    return { accessToken: answer.access_token, refreshToken: answer.refresh_token ?? fields.refresh_token ?? null, accessExpiresAt: secondsFrom(now(), answer.expires_in) };
  }
  return {
    network: "reddit",
    /** One call as the shop, for the ads service (services/ads/reddit.js). */
    api: (tokens, path, options) => rx(path, { ...options, token: tokens.accessToken }),
    // "permanent" is what makes Reddit give a refresh token; without it the connection ends after an hour. [R]
    authorizeUrl: ({ state, redirectUrl }) => withQuery(REDDIT.authorize, { client_id: app.id, response_type: "code", state, redirect_uri: redirectUrl, duration: "permanent", scope: REDDIT.scopes.join(" ") }),
    exchangeCode: ({ code, redirectUrl }) => tokenCall({ grant_type: "authorization_code", code, redirect_uri: redirectUrl }),
    refresh: async (tokens) => ({ ...tokens, ...(await tokenCall({ grant_type: "refresh_token", refresh_token: tokens.refreshToken })) }),
    async places(tokens) {
      const found = (await rx("/me/businesses", { token: tokens.accessToken })) ?? [];
      const places = found.filter((b) => b?.id).map((b) => businessPlace("red", b.id, b.name, "Reddit business"));
      return { accountName: places[0]?.name ?? null, places, placeTokens: {} };
    },
    async sendCatalog(tokens, { feedUrl, name, currency, place, existing = {}, keep = async () => {} }) {
      if (existing.feedId && existing.feedUrl === feedUrl) return { catalogId: existing.catalogId, feedId: existing.feedId };
      const token = tokens.accessToken;
      const business = businessId("reddit", place);
      let catalogId = existing.catalogId ?? null;
      if (!catalogId) {
        catalogId = String((await rx(`/businesses/${encodeURIComponent(business)}/product_catalogs`, { method: "POST", token, data: { name: name.slice(0, 200), default_language: "en", default_currency: currency } })).id);
        await keep(catalogId);
      }
      if (existing.feedId) {
        await rx(`/product_feeds/${encodeURIComponent(existing.feedId)}`, { method: "PATCH", token, data: { url: feedUrl } });
        return { catalogId, feedId: existing.feedId };
      }
      const made = await rx(`/product_catalogs/${encodeURIComponent(catalogId)}/product_feeds`, {
        method: "POST", token, data: { name: name.slice(0, 200), url: feedUrl, mode: "REPLACE", schedule: { interval: "DAILY", interval_count: 1, hour: 3, minute: 0, timezone: "UTC" } },
      });
      return { catalogId, feedId: String(made.id) };
    },
    publish: noPosts("reddit"),
    async revoke() { /* The shop removes the app in its Reddit settings. Tokens are deleted here. */ },
  };
}

export function createEbayClient({ fetch, app, now = () => Date.now() }) {
  const basic = `Basic ${Buffer.from(`${app.id}:${app.secret}`).toString("base64")}`;
  let own = null; // the platform's own access, for what needs no shop
  async function ex(url, { method = "GET", token, query, json, language } = {}) {
    const { status, ok, answer } = await send(fetch, "ebay", withQuery(url, query), {
      method, timeoutMs: 30000,
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(language ? { "Content-Language": language, "Accept-Language": language } : {}), ...(json ? { "Content-Type": "application/json" } : {}) },
      body: json ? JSON.stringify(json) : undefined,
    });
    if (ok) return answer;
    const first = answer.errors?.[0] ?? {};
    const err = new SocialApiError("ebay", status, first.longMessage || first.message || "eBay refused the call.", { lost: status === 401, code: first.errorId ?? null });
    err.errors = answer.errors ?? [];
    throw err;
  }
  async function tokenCall(fields) {
    const { status, ok, answer } = await send(fetch, "ebay", EBAY.token, {
      method: "POST", headers: { Authorization: basic, "Content-Type": "application/x-www-form-urlencoded" }, body: form(fields),
    });
    if (!ok || !answer.access_token) throw new SocialApiError("ebay", ok ? 400 : status, String(answer.error_description || answer.error || "eBay refused the sign-in."), { lost: fields.grant_type === "refresh_token" && refused(status) });
    return answer;
  }
  const kept = (answer, refreshToken) => ({
    accessToken: answer.access_token, refreshToken: answer.refresh_token ?? refreshToken ?? null, accessExpiresAt: secondsFrom(now(), answer.expires_in),
    ...(answer.refresh_token_expires_in ? { refreshExpiresAt: secondsFrom(now(), answer.refresh_token_expires_in) } : {}),
  });
  return {
    network: "ebay",
    /** One call as the shop, for the marketplaces service (services/marketplaces/ebay.js). */
    api: (tokens, path, options) => ex(`${EBAY.api}${path}`, { ...options, token: tokens.accessToken }),
    /** One call as the platform itself: checking that a notice really came from eBay. */
    async appApi(path, options) {
      if (!own || own.accessExpiresAt - now() < 60_000) own = kept(await tokenCall({ grant_type: "client_credentials", scope: EBAY.appScope }));
      return ex(`${EBAY.api}${path}`, { ...options, token: own.accessToken });
    },
    authorizeUrl: ({ state }) => withQuery(EBAY.authorize, { client_id: app.id, response_type: "code", redirect_uri: app.ruName, scope: EBAY.scopes.join(" "), state }),
    exchangeCode: async ({ code }) => kept(await tokenCall({ grant_type: "authorization_code", code, redirect_uri: app.ruName })),
    refresh: async (tokens) => ({ ...tokens, ...kept(await tokenCall({ grant_type: "refresh_token", refresh_token: tokens.refreshToken, scope: EBAY.scopes.join(" ") }), tokens.refreshToken) }),
    async places(tokens) {
      const me = await ex(EBAY.identity, { token: tokens.accessToken });
      const name = me.username || "eBay account";
      return { accountName: name, places: me.userId ? [{ id: `ebay:${me.userId}`, kind: "seller", name }] : [], placeTokens: {} };
    },
    publish: noPosts("ebay"),
    async revoke(tokens) {
      if (!tokens.refreshToken) return;
      await send(fetch, "ebay", EBAY.revoke, { method: "POST", headers: { Authorization: basic, "Content-Type": "application/x-www-form-urlencoded" }, body: form({ token: tokens.refreshToken, token_type_hint: "refresh_token" }) });
    },
  };
}

/** Amazon. Its answer names the seller beside the code, and every call about a listing needs that name, so it is kept with the tokens. */
export function createAmazonClient({ fetch, app, now = () => Date.now() }) {
  async function ax(path, { method = "GET", token, query, json } = {}) {
    const { status, ok, answer } = await send(fetch, "amazon", withQuery(`${AMAZON.api}${path}`, query), {
      method, timeoutMs: 30000, headers: { "x-amz-access-token": token, "User-Agent": AMAZON.userAgent, Accept: "application/json", ...(json ? { "Content-Type": "application/json" } : {}) },
      body: json ? JSON.stringify(json) : undefined,
    });
    if (ok) return answer;
    const first = answer.errors?.[0] ?? {};
    throw new SocialApiError("amazon", status, first.message || "Amazon refused the call.", { lost: status === 401, code: first.code ?? null });
  }
  async function tokenCall(fields) {
    const { status, ok, answer } = await send(fetch, "amazon", AMAZON.token, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form({ ...fields, client_id: app.id, client_secret: app.secret }),
    });
    if (!ok || !answer.access_token) throw new SocialApiError("amazon", ok ? 400 : status, String(answer.error_description || answer.error || "Amazon refused the sign-in."), { lost: fields.grant_type === "refresh_token" && refused(status) });
    return { accessToken: answer.access_token, refreshToken: answer.refresh_token ?? fields.refresh_token ?? null, accessExpiresAt: secondsFrom(now(), answer.expires_in) };
  }
  return {
    network: "amazon",
    /** One call as the shop, for the marketplaces service (services/marketplaces/amazon.js). */
    api: (tokens, path, options) => ax(path, { ...options, token: tokens.accessToken }),
    authorizeUrl: ({ state, country }) => withQuery(AMAZON.authorize[country] ?? AMAZON.authorize.US, { application_id: app.appId, state, ...(app.draft ? { version: "beta" } : {}) }),
    codeOf: (query) => query.spapi_oauth_code,
    async exchangeCode({ code, redirectUrl, query }) {
      const sellerId = String(query?.selling_partner_id ?? "");
      if (!/^[A-Z0-9]{8,20}$/.test(sellerId)) throw new SocialApiError("amazon", 400, "Amazon's answer didn't name the seller.");
      return { ...(await tokenCall({ grant_type: "authorization_code", code, redirect_uri: redirectUrl })), sellerId };
    },
    refresh: async (tokens) => ({ ...tokens, ...(await tokenCall({ grant_type: "refresh_token", refresh_token: tokens.refreshToken })) }),
    async places(tokens) {
      const found = (await ax("/sellers/v1/marketplaceParticipations", { token: tokens.accessToken })).payload ?? [];
      const name = found.find((p) => p?.participation?.isParticipating && p.storeName)?.storeName || "Amazon account";
      return { accountName: name, places: [{ id: `amazon:${tokens.sellerId}`, kind: "seller", name }], placeTokens: {} };
    },
    publish: noPosts("amazon"),
    async revoke() { /* The seller takes the app away in Seller Central. The tokens are deleted here. */ },
  };
}

const MAKERS = {
  meta: (deps, config) => createMetaClient({ ...deps, version: config.metaVersion || undefined }),
  pinterest: createPinterestClient, tiktok: createTikTokClient, tiktokads: createTikTokAdsClient, snapchat: createSnapchatClient, reddit: createRedditClient,
  ebay: createEbayClient, amazon: createAmazonClient,
};

/** One client for each network whose keys are set. */
export function createNetworkClients({ fetch, config, now }) {
  return Object.fromEntries(Object.entries(MAKERS).filter(([network]) => config.apps[network])
    .map(([network, make]) => [network, make({ fetch, app: config.apps[network], ads: Boolean(config.adsPlaces?.includes(network)), now }, config)]));
}
