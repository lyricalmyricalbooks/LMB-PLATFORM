// Ads on Snapchat: the shop's chosen products from its catalog there. Snapchat draws each ad from the product list
// (photo, name, price) under the shop's own name, so there are no words to write.
//
//   new    people in the shop's country Snapchat thinks will like these products
//   back   people who looked at them in the last 30 days and didn't buy. Snapchat knows them from the shop's own
//          Snapchat code (Settings › Apps), which is linked to the catalog first
//
// The whole ad's limit is the ad set's lifetime budget with its end time. Only the campaign is switched on and off.
// Each part is saved as it is made and looked for by name before a retry makes it. Every ad needs the shop's Public
// Profile: it is read from what is shared with the ad account, or from an ad the shop made before.
//
// Checked 24 December 2026, developers.snap.com/marketing-api: Dynamic Product Ads, Campaigns, Ad Squads, Creatives, Ads,
// Funding Sources, Measurement, and Sharing Policies (Public Profile API). Not yet tried with a real account.
import { AdPlaceError } from "./ads.js";
import { campaignName } from "./google.js";
import { answering, businessOf, itemIdsOf, partsOf, placeCalls } from "./social.js";
import { aboutUsd, addDays, dayEdge, dayIn, fromMicros, micros } from "./money.js";

const CURRENCIES = new Set(["AUD", "DKK", "CAD", "EUR", "GBP", "NOK", "SEK", "USD"]);
const TEMPLATE = "https://ads-interfaces.sc-cdn.net/adformats/templates/V2/index.html";
const LOOK_BACK = 30 * 86_400;
/** Figures by day come a month at a time. */
const FIGURE_DAYS = 29;
const LIST = { limit: 1000 };
/** Snapchat writes the United Kingdom as "uk". */
const countryCode = (country) => (country === "GB" ? "uk" : country.toLowerCase());
/** What it adds to a thing itself: sent back in a change, it would be refused. */
const ITS_OWN = ["created_at", "updated_at", "delivery_status", "effective_status", "separated_types"];

export function createSnapchatAds({ social, now = () => Date.now() }) {
  const withSnapchat = placeCalls(social, "snapchat", { noRights: (err) => err.status === 403 });
  const missing = (code) => new AdPlaceError("snapchat", 409, `no ${code}`, { code });
  /** Its lists are named by what they hold: { adsquads: [{ adsquad: {…} }] }. */
  const rows = (call, path, list, item, query) => call(path, { list, item, query });
  const make = async (call, path, list, item, value, method = "POST") => (await call(path, { method, list, item, json: { [list]: [value] } }))[0];
  const named = (found, name) => found.find((x) => x.name === name)?.id ?? null;

  async function accountOf(call, conn) {
    const org = businessOf(conn);
    if (!org) return null;
    const found = (await rows(call, `/organizations/${encodeURIComponent(org)}/adaccounts`, "adaccounts", "adaccount", LIST)).filter((a) => a.status === "ACTIVE" && CURRENCIES.has(a.currency));
    return found.find((a) => a.funding_source_ids?.length) ?? found[0] ?? null;
  }
  /** The shop's Public Profile. Colophon isn't on the list for that part of Snapchat yet, so a no there isn't the end. */
  async function profileOf(call, account) {
    try {
      const shared = await call(`/adaccounts/${account}/sharing_policies`, { list: "sharing_policies", any: true, at: "profiles", query: { shared_resource_types: "public_profiles" } });
      const id = shared.find((s) => s.source?.resource_type === "public_profiles")?.source.resource_id;
      if (id) return id;
    } catch (err) {
      if (err.lost || err.status === 429 || err.status >= 500) throw err;
    }
    return (await rows(call, `/adaccounts/${account}/creatives`, "creatives", "creative", LIST)).find((c) => c.profile_properties?.profile_id)?.profile_properties.profile_id ?? null;
  }
  /** The shop's code told to the catalog, beside whatever is there: that is how its visitors are matched to products. */
  async function linkCode(call, conn, pixel) {
    const [catalog] = await rows(call, `/catalogs/${conn.catalog.catalogId}`, "catalogs", "catalog");
    const there = catalog?.event_sources ?? [];
    if (!catalog || there.some((e) => e.id === pixel)) return;
    await make(call, `/organizations/${encodeURIComponent(businessOf(conn))}/catalogs`, "catalogs", "catalog",
      { id: catalog.id, organization_id: catalog.organization_id, name: catalog.name, vertical: catalog.vertical, event_sources: [...there, { id: pixel, type: "PIXEL" }] }, "PUT");
  }

  return {
    place: "snapchat",
    audiences: Object.freeze(["new", "back"]),
    takesWords: false,
    maxProducts: 50,
    minDaily: (currency) => aboutUsd(5, currency),

    ready: answering((row) => withSnapchat(row, async ({ call, conn }) => {
      const account = await accountOf(call, conn);
      if (!account) return { state: "account" };
      if (!conn.catalog?.catalogId) return { state: "products" };
      if (!(await profileOf(call, account.id))) return { state: "page" };
      const cards = await rows(call, `/organizations/${encodeURIComponent(businessOf(conn))}/fundingsources`, "fundingsources", "fundingsource");
      const own = new Set(account.funding_source_ids ?? []);
      if (!cards.some((c) => c.status === "ACTIVE" && own.has(c.id))) return { state: "card" };
      return { state: "ready", currency: account.currency, timeZone: account.timezone || "UTC", accountName: account.name || account.id };
    })),

    start: (row, ad, { have, keep, again }) => withSnapchat(row, async ({ call, conn }) => {
      const { done, part } = partsOf("snapchat", { have, keep, again });
      const name = campaignName(ad);
      const catalog = conn.catalog?.catalogId;
      if (!catalog) throw missing("products");
      if (!done.account) {
        const account = await accountOf(call, conn);
        if (!account) throw missing("account");
        if (account.currency !== ad.currency) throw new AdPlaceError("snapchat", 409, "the ad account's currency changed");
        await part("account", async () => null, async () => account.id);
      }
      const inAccount = `/adaccounts/${done.account}`;
      const back = ad.audience === "back";
      if (back) {
        if (!ad.pixel || !(await rows(call, `${inAccount}/pixels`, "pixels", "pixel")).some((p) => p.id === ad.pixel)) throw missing("visits");
        await linkCode(call, conn, ad.pixel);
      }
      const profile = await profileOf(call, done.account);
      if (!profile) throw missing("page");
      const begins = new Date(now()).toISOString();

      await part("productSet", async () => named(await rows(call, `/catalogs/${catalog}/product_sets`, "product_sets", "product_set", LIST), name),
        async () => (await make(call, `/catalogs/${catalog}/product_sets`, "product_sets", "product_set", { name, catalog_id: catalog, filter: { ID: { IS_ANY: itemIdsOf(ad) } } }))?.id);
      if (!(await rows(call, `/product_sets/${done.productSet}/products`, "products", "product", { limit: 50 })).length) throw missing("products");
      await part("campaign", async () => named(await rows(call, `${inAccount}/campaigns`, "campaigns", "campaign", LIST), name),
        async () => (await make(call, `${inAccount}/campaigns`, "campaigns", "campaign", {
          name, ad_account_id: done.account, status: "PAUSED", start_time: begins, buy_model: "AUCTION", objective_v2_properties: { objective_v2_type: "SALES" }, product_properties: { catalog_id: catalog },
        }))?.id);
      const audience = (event_type, operation) => ({ product_set: done.productSet, event_type, retention_seconds: LOOK_BACK, operation });
      await part("adGroup", async () => named(await rows(call, `/campaigns/${done.campaign}/adsquads`, "adsquads", "adsquad", LIST), name),
        async () => (await make(call, `/campaigns/${done.campaign}/adsquads`, "adsquads", "adsquad", {
          name, campaign_id: done.campaign, type: "SNAP_ADS", status: "ACTIVE", placement_v2: { config: "AUTOMATIC" }, billing_event: "IMPRESSION", bid_strategy: "AUTO_BID", optimization_goal: "SWIPES",
          lifetime_budget_micro: micros(ad.total, ad.currency), delivery_constraint: "LIFETIME_BUDGET", start_time: begins, end_time: dayEdge(ad.end, ad.timeZone, { end: true }), pacing_type: "STANDARD",
          product_properties: { product_set_id: done.productSet },
          ...(back ? { pixel_id: ad.pixel } : {}),
          targeting: {
            regulated_content: false, geos: [{ country_code: countryCode(ad.country) }],
            ...(back ? { product_audiences: [audience("VIEW_CONTENT", "INCLUDE"), audience("ADD_CART", "INCLUDE"), audience("PURCHASE", "EXCLUDE")] } : {}),
          },
        }))?.id);
      await part("template", async () => named(await rows(call, `${inAccount}/dynamic_templates`, "dynamic_templates", "dynamic_template", LIST), name),
        async () => (await make(call, `${inAccount}/dynamic_templates`, "dynamic_templates", "dynamic_template", { name, ad_account_id: done.account, ios_url: TEMPLATE, android_url: TEMPLATE, layout: "AUTOMATIC", text_fields: ["title", "price"] }))?.id);
      const shop = String(row.pressName || new URL(ad.link).hostname);
      await part("creative", async () => named(await rows(call, `${inAccount}/creatives`, "creatives", "creative", LIST), name),
        async () => (await make(call, `${inAccount}/creatives`, "creatives", "creative", {
          name, ad_account_id: done.account, type: "WEB_VIEW", render_type: "DYNAMIC", headline: shop.slice(0, 34), brand_name: shop.slice(0, 32), call_to_action: "SHOP_NOW",
          url_macro_parameters: `utm_source=snapchat&utm_medium=cpc&utm_campaign=ad-${ad.adId}`, profile_properties: { profile_id: profile },
          dynamic_render_properties: { dynamic_template_id: done.template, product_set_id: done.productSet },
        }))?.id);
      await part("ad", async () => named(await rows(call, `/adsquads/${done.adGroup}/ads`, "ads", "ad", LIST), name),
        async () => (await make(call, `/adsquads/${done.adGroup}/ads`, "ads", "ad", { name, ad_squad_id: done.adGroup, creative_id: done.creative, status: "ACTIVE", type: "REMOTE_WEBPAGE", render_type: "DYNAMIC" }))?.id);
    }),

    // A change there replaces the whole thing, so what is there now is sent back with only that changed.
    setRunning: (row, ad, on) => withSnapchat(row, ({ call }) => swap(call, `/campaigns/${ad.remote.campaign}`, `/adaccounts/${ad.remote.account}/campaigns`, "campaigns", "campaign", { status: on ? "ACTIVE" : "PAUSED" })),
    change: (row, ad, { end, total }) => withSnapchat(row, ({ call }) => swap(call, `/adsquads/${ad.remote.adGroup}`, `/campaigns/${ad.remote.campaign}/adsquads`, "adsquads", "adsquad",
      { lifetime_budget_micro: micros(total, ad.currency), end_time: dayEdge(end, ad.timeZone, { end: true }) })),

    figures: (row, ad) => withSnapchat(row, async ({ call }) => {
      const [self] = await rows(call, `/campaigns/${ad.remote.campaign}`, "campaigns", "campaign");
      const today = dayIn(ad.timeZone, now());
      const from = [ad.start, addDays(today, -FIGURE_DAYS)].sort()[1];
      const found = from > today ? [] : await call(`/campaigns/${ad.remote.campaign}/stats`, { list: "timeseries_stats", item: "timeseries_stat", any: true, query: {
        granularity: "DAY", fields: "impressions,swipes,spend", start_time: dayEdge(from, ad.timeZone), end_time: dayEdge(addDays(today, 1), ad.timeZone),
      } });
      const days = Object.fromEntries((found[0]?.timeseries ?? []).map((d) => [dayIn(ad.timeZone, Date.parse(d.start_time)), { spent: fromMicros(d.stats?.spend), clicks: Number(d.stats?.swipes ?? 0), shown: Number(d.stats?.impressions ?? 0) }]));
      if (!self || self.deleted) return { days, state: "gone" };
      if (self.status === "PAUSED") return { days, state: "paused" };
      const ads = (await rows(call, `/campaigns/${ad.remote.campaign}/ads`, "ads", "ad", LIST)).map((a) => a.review_status);
      return { days, state: ads.length && ads.every((s) => s === "REJECTED") ? "refused" : ads.includes("PENDING") ? "review" : null };
    }),
  };

  async function swap(call, one, all, list, item, change) {
    const [there] = await rows(call, one, list, item);
    if (!there) throw new AdPlaceError("snapchat", 404, "it is gone at Snapchat");
    const kept = Object.fromEntries(Object.entries(there).filter(([key]) => !ITS_OWN.includes(key)));
    await make(call, all, list, item, { ...kept, ...change }, "PUT");
  }
}
