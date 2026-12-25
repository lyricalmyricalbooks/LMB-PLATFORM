// Ads on TikTok: the shop's chosen products as a row of photos people swipe through, with TikTok's own music, posted by
// the shop's own TikTok account, with the owner's words. This is TikTok's current way to make them (Upgraded Smart+);
// its older addresses stop on 1 January 2027.
//
//   new    TikTok finds the people itself in the shop's country
//   back   people who looked at the shop's products or put them in a cart in the last 30 days and didn't buy. TikTok
//          knows them from the shop's own TikTok code (Settings › Apps), which is linked to the catalog first
//
// The whole ad's limit is the ad group's total budget with its end time; the campaign has none of its own. Only the
// campaign is switched on and off. TikTok says nothing about a missing card until an ad is made, so it is told as a
// refusal then. Each part is saved as it is made and looked for by name before a retry makes it.
//
// Checked 24 December 2026, business-api.tiktok.com/portal/docs v1.3: Create an Upgraded Smart+ Campaign, Ad Group and
// Ad, Identities, Get products, Search music, Get recommended CTAs, Create a portfolio, Run a synchronous report, Bind
// an event source. Not yet tried with a real account.
import { AdPlaceError } from "./ads.js";
import { campaignName } from "./google.js";
import { answering, businessOf, itemIdsOf, partsOf, placeCalls } from "./social.js";
import { aboutUsd, addDays, dayEdge, dayIn, money } from "./money.js";

/** "2026-12-24 15:00:00", in UTC. */
const moment = (iso) => iso.slice(0, 19).replace("T", " ");
/** A row of photos holds this many products, and needs two. */
const MOST_ITEMS = 20;
/** Figures by day come this many days at a time. */
const FIGURE_DAYS = 30;
const CLOSED = /DISABLE|PUNISH|FAIL|CLOSED|LIMIT/;
/** Its code for something the shop never agreed to. */
const NO_RIGHTS = 40001;

export function createTikTokAds({ social, now = () => Date.now() }) {
  const withTikTok = placeCalls(social, "tiktok", { network: "tiktokads", noRights: (err) => err.status === 403 || err.code === NO_RIGHTS });
  const missing = (code) => new AdPlaceError("tiktok", 409, `no ${code}`, { code });
  /** A new number for each request, which TikTok uses to drop an accidental double. */
  const requestId = () => `${now()}${Math.floor(Math.random() * 1e5).toString().padStart(5, "0")}`;

  async function accountOf(call, conn) {
    const bc = businessOf(conn);
    const ids = ((await call("/oauth2/advertiser/get/", { asApp: true })).list ?? []).map((a) => String(a.advertiser_id)).slice(0, 100);
    if (!bc || !ids.length) return null;
    const found = ((await call("/advertiser/info/", { query: { advertiser_ids: ids, fields: ["advertiser_id", "name", "currency", "timezone", "display_timezone", "status", "owner_bc_id"] } })).list ?? [])
      .filter((a) => a.currency && !CLOSED.test(String(a.status ?? "")));
    return found.find((a) => String(a.owner_bc_id) === bc) ?? found[0] ?? null;
  }
  /** The shop's own TikTok account, which posts the ad: linked to its business, or to the ad account itself. */
  async function posterOf(call, conn, account) {
    for (const query of [{ identity_type: "BC_AUTH_TT", identity_authorized_bc_id: businessOf(conn) }, { identity_type: "TT_USER" }]) {
      const found = ((await call("/identity/get/", { query: { advertiser_id: account, ...query, page: 1, page_size: 100 } })).identity_list ?? []).find((i) => i.identity_id && (i.available_status ?? "AVAILABLE") === "AVAILABLE");
      if (found) return { identity_id: found.identity_id, identity_type: query.identity_type, ...(query.identity_authorized_bc_id ? { identity_authorized_bc_id: found.identity_authorized_bc_id ?? query.identity_authorized_bc_id } : {}) };
    }
    return null;
  }
  /** TikTok's own ids for the ad's products: the first line of each, then more lines while there is room. */
  async function itemsOf(call, conn, ad) {
    const wanted = itemIdsOf(ad);
    const there = new Map();
    for (let i = 0; i < wanted.length; i += 500) {
      for (const p of (await call("/catalog/product/get/", { query: { bc_id: businessOf(conn), catalog_id: conn.catalog.catalogId, sku_ids: wanted.slice(i, i + 500), page: 1, page_size: 500 } })).list ?? []) {
        if (p.product_id && (p.ad_creation_eligible ?? "AVAILABLE") === "AVAILABLE") there.set(p.sku_id, String(p.product_id));
      }
    }
    const lines = ad.products.map((p) => p.itemIds.filter((id) => there.has(id)));
    const longest = Math.max(0, ...lines.map((l) => l.length));
    const order = [];
    for (let i = 0; i < longest; i += 1) for (const line of lines) if (line[i]) order.push(line[i]);
    const skus = [...new Set(order)].slice(0, MOST_ITEMS);
    if (skus.length < 2) throw missing("products");
    return { skus, products: skus.map((sku) => there.get(sku)) };
  }
  /** One of the ad's parts by the name we gave it. */
  const named = async (call, kind, account, name, filtering) => {
    const found = ((await call(`/smart_plus/${kind}/get/`, { query: { advertiser_id: account, filtering, page: 1, page_size: 100 } })).list ?? []).find((x) => x[kind === "ad" ? "ad_name" : `${kind}_name`] === name);
    return found?.[kind === "ad" ? "smart_plus_ad_id" : `${kind}_id`] ?? null;
  };

  return {
    place: "tiktok",
    audiences: Object.freeze(["new", "back"]),
    takesWords: true,
    wordsMax: 100,
    maxProducts: MOST_ITEMS,
    minDaily: (currency) => aboutUsd(20, currency),

    ready: answering((row) => withTikTok(row, async ({ call, conn }) => {
      const account = await accountOf(call, conn);
      if (!account) return { state: "account" };
      if (!conn.catalog?.catalogId) return { state: "products" };
      if (!(await posterOf(call, conn, account.advertiser_id))) return { state: "page" };
      const { approved } = await call("/catalog/overview/", { query: { bc_id: businessOf(conn), catalog_id: conn.catalog.catalogId } });
      if (Number(approved ?? 0) < 2) return { state: "products" };
      return { state: "ready", currency: account.currency, timeZone: account.display_timezone || account.timezone || "UTC", accountName: account.name || String(account.advertiser_id) };
    })),

    start: (row, ad, { have, keep, again }) => withTikTok(row, async ({ call, conn }) => {
      const { done, part } = partsOf("tiktok", { have, keep, again });
      const name = campaignName(ad);
      const bc = businessOf(conn);
      const catalog = conn.catalog?.catalogId;
      if (!catalog) throw missing("products");
      if (!done.account) {
        const account = await accountOf(call, conn);
        if (!account) throw missing("account");
        if (account.currency !== ad.currency) throw new AdPlaceError("tiktok", 409, "the ad account's currency changed");
        await part("account", async () => null, async () => account.advertiser_id);
      }
      const advertiser_id = done.account;
      const make = async (kind, json) => { const made = await call(`/smart_plus/${kind}/create/`, { json: { advertiser_id, request_id: requestId(), ...json } }); return made[kind === "ad" ? "smart_plus_ad_id" : `${kind}_id`]; };
      const poster = await posterOf(call, conn, advertiser_id);
      if (!poster) throw missing("page");
      const items = await itemsOf(call, conn, ad);
      const back = ad.audience === "back";
      if (back) {
        const mine = ad.pixel ? (await call("/pixel/list/", { query: { advertiser_id, code: ad.pixel } })).pixels ?? [] : [];
        if (!mine.some((p) => p.pixel_code === ad.pixel)) throw missing("visits");
        const linked = await call("/catalog/eventsource_bind/get/", { query: { bc_id: bc, catalog_id: catalog } });
        if (!JSON.stringify(linked).includes(`"${ad.pixel}"`)) await call("/catalog/eventsource/bind/", { json: { advertiser_id, bc_id: bc, catalog_id: catalog, pixel_code: ad.pixel } });
      }
      const place = ((await call("/tool/region/", { query: { advertiser_id, placements: ["PLACEMENT_TIKTOK"], objective_type: "WEB_CONVERSIONS", level_range: "TO_COUNTRY" } })).region_info ?? []).find((r) => r.level === "COUNTRY" && r.region_code === ad.country);
      if (!place) throw new AdPlaceError("tiktok", 409, `TikTok shows no ads in ${ad.country}`, { code: "country" });
      const song = ((await call("/file/music/get/", { query: {
        advertiser_id, music_scene: "CATALOG_CAROUSEL", search_type: "SEARCH_BY_RECOMMEND", filtering: { catalog_id: catalog, catalog_authorized_bc_id: bc, sku_ids: items.skus }, page: 1, page_size: 20,
      } })).musics ?? [])[0];
      if (!song?.music_id) throw new AdPlaceError("tiktok", 422, "TikTok offered no music for these products");

      await part("campaign", () => named(call, "campaign", advertiser_id, name), () => make("campaign", {
        campaign_name: name, operation_status: "DISABLE", objective_type: "WEB_CONVERSIONS", sales_destination: "WEBSITE", catalog_enabled: true, catalog_type: "ECOMMERCE",
        budget_optimize_on: false, budget_mode: "BUDGET_MODE_INFINITE",
      }));
      await part("adGroup", () => named(call, "adgroup", advertiser_id, name, { campaign_ids: [done.campaign] }), () => make("adgroup", {
        adgroup_name: name, campaign_id: done.campaign, operation_status: "ENABLE", catalog_id: catalog, catalog_authorized_bc_id: bc, promotion_type: "WEBSITE",
        optimization_goal: "CLICK", billing_event: "CPC", bid_type: "BID_TYPE_NO_BID", budget_mode: "BUDGET_MODE_TOTAL", budget: money(ad.total, ad.currency),
        schedule_type: "SCHEDULE_START_END", schedule_start_time: moment(new Date(now() + 60_000).toISOString()), schedule_end_time: moment(dayEdge(ad.end, ad.timeZone, { end: true })),
        targeting_optimization_mode: back ? "MANUAL" : "AUTOMATIC",
        targeting_spec: {
          location_ids: [String(place.location_id)],
          ...(back ? { app_targeting_type: "RETARGETING", shopping_ads_retargeting_type: "LAB1", shopping_ads_retargeting_actions_days: 30 } : {}),
        },
      }));
      await part("button", async () => null, async () => {
        const words = ((await call("/creative/cta/recommend/", { query: { advertiser_id, new_version: true, objective_type: "WEB_CONVERSIONS", promotion_type: "WEBSITE" } })).recommend_assets ?? []).filter((a) => a.asset_ids?.length);
        const shop = words.filter((a) => /shop/i.test(a.asset_content ?? ""));
        const portfolio_content = (shop.length ? shop : words).slice(0, 3).map(({ asset_content, asset_ids }) => ({ asset_content, asset_ids }));
        return (await call("/creative/portfolio/create/", { json: { advertiser_id, creative_portfolio_type: "CTA", portfolio_content } })).creative_portfolio_id;
      });
      await part("ad", () => named(call, "ad", advertiser_id, name, { campaign_ids: [done.campaign] }), () => make("ad", {
        ad_name: name, adgroup_id: done.adGroup, operation_status: "ENABLE", landing_page_url_list: [{ landing_page_url: ad.link }], ad_text_list: [{ ad_text: ad.words }],
        creative_list: [{ creative_info: { ad_format: "CATALOG_CAROUSEL", music_info: { music_id: song.music_id } } }],
        ad_configuration: {
          ...poster, product_specific_type: "CUSTOMIZED_PRODUCTS", product_ids: items.products, catalog_creative_toggle: true, call_to_action_id: done.button,
          utm_params: [["utm_source", "tiktok"], ["utm_medium", "cpc"], ["utm_campaign", `ad-${ad.adId}`]].map(([key, value]) => ({ key, value })),
        },
      }));
    }),

    setRunning: (row, ad, on) => withTikTok(row, async ({ call }) => {
      await call("/smart_plus/campaign/status/update/", { json: { advertiser_id: ad.remote.account, campaign_ids: [ad.remote.campaign], operation_status: on ? "ENABLE" : "DISABLE" } });
    }),

    change: (row, ad, { end, total }) => withTikTok(row, async ({ call }) => {
      await call("/smart_plus/adgroup/update/", { json: { advertiser_id: ad.remote.account, adgroup_id: ad.remote.adGroup, budget: money(total, ad.currency), schedule_end_time: moment(dayEdge(end, ad.timeZone, { end: true })) } });
    }),

    figures: (row, ad) => withTikTok(row, async ({ call }) => {
      const advertiser_id = ad.remote.account;
      const only = { campaign_ids: [ad.remote.campaign] };
      const today = dayIn(ad.timeZone, now());
      const days = {};
      for (let from = ad.start; from <= today; from = addDays(from, FIGURE_DAYS)) {
        const to = [addDays(from, FIGURE_DAYS - 1), today].sort()[0];
        const found = await call("/report/integrated/get/", { query: {
          advertiser_id, report_type: "BASIC", data_level: "AUCTION_CAMPAIGN", dimensions: ["campaign_id", "stat_time_day"], metrics: ["spend", "clicks", "impressions"],
          filtering: [{ field_name: "campaign_ids", filter_type: "IN", filter_value: JSON.stringify(only.campaign_ids) }], start_date: from, end_date: to, page: 1, page_size: 1000,
        } });
        for (const { dimensions, metrics } of found.list ?? []) {
          if (dimensions?.stat_time_day) days[dimensions.stat_time_day.slice(0, 10)] = { spent: Number(metrics?.spend ?? 0), clicks: Number(metrics?.clicks ?? 0), shown: Number(metrics?.impressions ?? 0) };
        }
      }
      const [self] = (await call("/smart_plus/campaign/get/", { query: { advertiser_id, filtering: only, page: 1, page_size: 10 } })).list ?? [];
      if (!self || /DELETE/.test(`${self.operation_status} ${self.secondary_status}`)) return { days, state: "gone" };
      if (self.operation_status === "DISABLE") return { days, state: "paused" };
      const ads = ((await call("/smart_plus/ad/get/", { query: { advertiser_id, filtering: only, page: 1, page_size: 100 } })).list ?? []).map((a) => String(a.secondary_status ?? ""));
      return { days, state: ads.length && ads.every((s) => s.includes("AUDIT_DENY")) ? "refused" : ads.some((s) => /AUDIT$|REAUDIT/.test(s)) ? "review" : null };
    }),
  };
}
