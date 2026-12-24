// Ads on Reddit: the shop's chosen products from its catalog there, with the owner's words above them, posted by the
// shop's own Reddit profile and paid from its own ad account.
//
//   new    people in the shop's country Reddit thinks will like these products
//   back   people who looked at them or put them in a cart in the last 30 days and didn't buy. Reddit knows them from
//          the shop's own Reddit code (Settings › Apps)
//
// The whole ad's limit is the ad group's LIFETIME_SPEND with its end time; a catalog ad can't have its budget on the
// campaign. Only the campaign is switched on and off. Each part is saved as it is made and looked for by name before a
// retry makes it. With the shop's code Reddit aims for sales, otherwise for clicks. It checks a new ad for up to two days.
//
// Checked 24 December 2026, Reddit Ads API v3 (ads-api.reddit.com/docs/v3): Create Product Set, Campaign, Ad Group, Ad,
// Update Product Catalog, Get a Report. Not yet tried with a real account.
import { AdPlaceError } from "./ads.js";
import { campaignName } from "./google.js";
import { answering, businessOf, itemIdsOf, partsOf, placeCalls } from "./social.js";
import { aboutUsd, addDays, dayEdge, dayIn, fromMicros, micros } from "./money.js";

/** What an ad account can be paid in. */
const CURRENCIES = new Set(["USD", "GBP", "CAD", "EUR", "AUD", "NZD", "SGD", "BRL"]);
const CLOSED = new Set(["BANNED", "SUSPENDED", "REJECTED"]);
const PAGE = { "page.size": 1000 };
/** The hour before or at a moment: its reports take whole hours only. */
const hour = (iso) => `${iso.slice(0, 13)}:00:00Z`;

export function createRedditAds({ social, now = () => Date.now() }) {
  const withReddit = placeCalls(social, "reddit", { noRights: (err) => err.status === 403 });
  const missing = (code) => new AdPlaceError("reddit", 409, `no ${code}`, { code });
  const rows = async (call, path, query = {}) => (await call(path, { query: { ...PAGE, ...query } })) ?? [];
  const named = (found, name) => found.find((x) => x?.name === name)?.id ?? null;
  const make = async (call, path, data) => (await call(path, { method: "POST", data }))?.id;

  async function accountOf(call, conn) {
    const business = businessOf(conn);
    if (!business) return null;
    return (await rows(call, `/businesses/${encodeURIComponent(business)}/ad_accounts`)).find((a) => a?.id && CURRENCIES.has(a.currency) && !CLOSED.has(a.admin_approval)) ?? null;
  }
  const profileOf = async (call, account) => (await rows(call, `/ad_accounts/${account}/profiles`))[0]?.id ?? null;
  const pixelsOf = async (call, account) => (await rows(call, `/ad_accounts/${account}/pixels`)).map((p) => p?.id).filter(Boolean);

  return {
    place: "reddit",
    audiences: Object.freeze(["new", "back"]),
    takesWords: true,
    maxProducts: 50,
    minDaily: (currency) => aboutUsd(5, currency),

    ready: answering((row) => withReddit(row, async ({ call, conn }) => {
      const account = await accountOf(call, conn);
      if (!account) return { state: "account" };
      if (!conn.catalog?.catalogId) return { state: "products" };
      if (!(await profileOf(call, account.id))) return { state: "page" };
      // Reddit asks for a code on every ad, also one for new people.
      if (!(await pixelsOf(call, account.id)).length) return { state: "code" };
      if (!(await rows(call, `/ad_accounts/${account.id}/funding_instruments`, { mode: "SELECTABLE" })).some((f) => f?.is_servable !== false)) return { state: "card" };
      return { state: "ready", currency: account.currency, timeZone: account.time_zone_id || "UTC", accountName: account.name || account.id };
    })),

    start: (row, ad, { have, keep, again }) => withReddit(row, async ({ call, conn }) => {
      const { done, part } = partsOf("reddit", { have, keep, again });
      const name = campaignName(ad);
      const catalog = conn.catalog?.catalogId;
      if (!catalog) throw missing("products");
      if (!done.account) {
        const account = await accountOf(call, conn);
        if (!account) throw missing("account");
        if (account.currency !== ad.currency) throw new AdPlaceError("reddit", 409, "the ad account's currency changed");
        await part("account", async () => null, async () => account.id);
      }
      const inAccount = `/ad_accounts/${done.account}`;
      const [profile, pixels] = [await profileOf(call, done.account), await pixelsOf(call, done.account)];
      if (!profile) throw missing("page");
      if (!pixels.length) throw missing("code");
      const installed = Boolean(ad.pixel) && pixels.includes(ad.pixel);
      const back = ad.audience === "back";
      if (back && !installed) throw missing("visits");
      if (installed) await call(`/product_catalogs/${catalog}`, { method: "PATCH", data: { event_sources: [ad.pixel] } });

      await part("productSet", async () => named(await rows(call, `/product_catalogs/${catalog}/product_sets`), name),
        () => make(call, `/product_catalogs/${catalog}/product_sets`, { name, filter: JSON.stringify({ id: { is_any: itemIdsOf(ad) } }) }));
      if (!(await rows(call, `/product_sets/${done.productSet}/products`, { "page.size": 1 })).length) throw missing("products");
      await part("campaign", async () => named(await rows(call, `${inAccount}/campaigns`), name),
        () => make(call, `${inAccount}/campaigns`, { name, objective: "CATALOG_SALES", configured_status: "PAUSED", is_campaign_budget_optimization: false }));
      await part("adGroup", async () => named(await rows(call, `${inAccount}/ad_groups`, { campaign_id: done.campaign }), name),
        () => make(call, `${inAccount}/ad_groups`, {
          name, campaign_id: done.campaign, configured_status: "ACTIVE", bid_strategy: "MAXIMIZE_VOLUME", bid_type: "CPC",
          goal_type: "LIFETIME_SPEND", goal_value: micros(ad.total, ad.currency), start_time: new Date(now() + 5 * 60_000).toISOString(), end_time: dayEdge(ad.end, ad.timeZone, { end: true }),
          product_set_id: done.productSet, shopping_type: "DYNAMIC", targeting: { geolocations: [ad.country] },
          shopping_targeting: back
            ? { targeting_type: "RETARGETING", lookback_window_days: 30, conversion_event_types: ["VIEW_CONTENT", "ADD_TO_CART"], excluded_conversion_event_types: ["PURCHASE"] }
            : { targeting_type: "PROSPECTING" },
          conversion_pixel_id: installed ? ad.pixel : pixels[0],
          ...(installed ? { optimization_goal: "PURCHASE", view_through_conversion_type: "SEVEN_DAY_CLICKS_ONE_DAY_VIEW" } : { optimization_goal: "CLICKS" }),
        }));
      await part("ad", async () => named(await rows(call, `${inAccount}/ads`, { campaign_id: done.campaign }), name),
        () => make(call, `${inAccount}/ads`, {
          name, ad_group_id: done.adGroup, configured_status: "ACTIVE", profile_id: profile,
          click_url_query_parameters: [["utm_source", "reddit"], ["utm_medium", "cpc"], ["utm_campaign", `ad-${ad.adId}`]].map(([key, value]) => ({ name: key, value })),
          shopping_creative: { headline: ad.words, call_to_action: "Shop Now", second_line_cta: "PRICE", dpa_carousel_mode: "AUTO", allow_comments: false },
        }));
    }),

    setRunning: (row, ad, on) => withReddit(row, async ({ call }) => { await call(`/campaigns/${ad.remote.campaign}`, { method: "PATCH", data: { configured_status: on ? "ACTIVE" : "PAUSED" } }); }),

    change: (row, ad, { end, total }) => withReddit(row, async ({ call }) => {
      await call(`/ad_groups/${ad.remote.adGroup}`, { method: "PATCH", data: { goal_value: micros(total, ad.currency), end_time: dayEdge(end, ad.timeZone, { end: true }) } });
    }),

    figures: (row, ad) => withReddit(row, async ({ call }) => {
      const self = await call(`/campaigns/${ad.remote.campaign}`);
      const today = dayIn(ad.timeZone, now());
      const found = ad.start > today ? null : await call(`/ad_accounts/${ad.remote.account}/reports`, { method: "POST", query: PAGE, data: {
        breakdowns: ["DATE"], fields: ["SPEND", "CLICKS", "IMPRESSIONS"], filter: `campaign:id==${ad.remote.campaign}`, time_zone_id: ad.timeZone,
        starts_at: hour(dayEdge(ad.start, ad.timeZone)), ends_at: hour(dayEdge(addDays(today, 1), ad.timeZone)),
      } });
      const days = Object.fromEntries((found?.metrics ?? []).filter((d) => d?.date).map((d) => [String(d.date).slice(0, 10), { spent: fromMicros(d.spend), clicks: Number(d.clicks ?? 0), shown: Number(d.impressions ?? 0) }]));
      if (["ARCHIVED", "DELETED"].includes(self?.configured_status)) return { days, state: "gone" };
      if (self?.configured_status === "PAUSED") return { days, state: "paused" };
      const ads = (await rows(call, `/ad_accounts/${ad.remote.account}/ads`, { campaign_id: ad.remote.campaign })).map((a) => a?.effective_status);
      return { days, state: ads.length && ads.every((s) => s === "REJECTED") ? "refused" : ads.includes("PENDING_APPROVAL") ? "review" : null };
    }),
  };
}
