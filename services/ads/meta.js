// Ads on Facebook and Instagram: the shop's chosen products from its catalog there (a product set), with the owner's
// words, from its own Facebook Page and its own ad account. One campaign, one ad set, one ad.
//
//   new    people like the shop's customers: Meta finds them (its own "Advantage+" audience) in the shop's country
//   back   people who looked at these products in the last 30 days and didn't buy. Meta knows them from the shop's own
//          Meta code (Settings › Apps), so that code has to be set and is linked to the catalog first
//
// The whole ad's limit is the ad set's lifetime budget, which Meta never passes, with its end time. Only the campaign is
// ever switched on or off; the parts inside are always "on", so nothing runs until the campaign does. Each part is saved
// as it is made and looked for by name before a retry makes it, because a second ad set would be a second budget.
//
// Checked 24 December 2026, Meta's Marketing API v27.0 pages: "Ad Campaign Group", "Ad Set" (budgets, minimums, at least
// 24 hours for a lifetime budget), "Advantage+ catalog ads" (product sets, template_data, product audiences), "Currency
// codes", "Ads Insights", "Ad Account". Not yet tried with a real account.
import { AdPlaceError } from "./ads.js";
import { campaignName } from "./google.js";
import { answering, itemIdsOf, placeCalls } from "./social.js";
import { aboutUsd, dayEdge, dayIn } from "./money.js";

/** Currencies Meta counts in whole units; every other one it counts in hundredths ("Currency codes"). */
const WHOLE = new Set(["CLP", "COP", "CRC", "HUF", "ISK", "IDR", "JPY", "KRW", "PYG", "TWD", "VND"]);
/** Cut down, never up: a limit may not be more than its owner saw. */
export const metaAmount = (amount, currency) => (WHOLE.has(currency) ? Math.floor(amount) : Math.floor(Math.round(amount * 1000) / 10));
/** An ad seen in the EU has to name who it is for and who pays. */
const EU = new Set("AT BE BG HR CY CZ DE DK EE ES FI FR GR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split(" "));
const LOOK_BACK = 30 * 86_400;
/** 1 active, 9 in its grace period after a late payment. Anything else can't show an ad. */
const OPEN_ACCOUNT = new Set([1, 9]);
const fields = (values) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v !== null && typeof v === "object" ? JSON.stringify(v) : v]));

export function createMetaAds({ social, now = () => Date.now() }) {
  // 10, 200 to 299 and 294 are its "you don't have this permission".
  const withMeta = placeCalls(social, "meta", { noRights: (err) => err.code === 10 || (err.code >= 200 && err.code < 300) });
  const post = (call, path, values) => call(path, { method: "POST", fields: fields(values) });
  const missing = (code) => new AdPlaceError("meta", 409, `no ${code}`, { code });

  /** The account ads go in: an open one that has a card, else an open one. */
  async function accountOf(call) {
    const found = await call("/me/adaccounts", { query: { fields: "id,name,account_status,currency,timezone_name,funding_source", limit: 100 } });
    const open = (found.data ?? []).filter((a) => a?.id && OPEN_ACCOUNT.has(Number(a.account_status)));
    return open.find((a) => a.funding_source) ?? open[0] ?? null;
  }
  const pageOf = (conn) => (conn.places ?? []).find((p) => p.kind === "facebookPage")?.id.slice(3) ?? null;
  async function hasProducts(call, conn, filter) {
    if (!conn.catalog?.catalogId) return false;
    return ((await call(`/${conn.catalog.catalogId}/products`, { query: { fields: "id", limit: 1, ...(filter ? { filter: JSON.stringify(filter) } : {}) } })).data ?? []).length > 0;
  }
  const named = async (call, path, name, query = {}) => ((await call(path, { query: { fields: "id,name", limit: 100, ...query } })).data ?? []).find((x) => x.name === name)?.id ?? null;

  return {
    place: "meta",
    audiences: Object.freeze(["new", "back"]),
    takesWords: true,
    maxProducts: 20,
    minDays: 2,
    minDaily: (currency) => aboutUsd(5, currency),

    ready: answering((row) => withMeta(row, async ({ call, conn }) => {
      const account = await accountOf(call);
      if (!account) return { state: "account", link: "https://business.facebook.com/settings/ad-accounts" };
      if (!pageOf(conn)) return { state: "page", link: "https://www.facebook.com/pages/create" };
      if (!(await hasProducts(call, conn))) return { state: "products" };
      if (!account.funding_source) return { state: "card", link: "https://business.facebook.com/billing_hub/payment_settings" };
      return { state: "ready", currency: account.currency, timeZone: account.timezone_name, accountName: account.name || account.id };
    })),

    start: (row, ad, { have, keep, again }) => withMeta(row, async ({ call, conn }) => {
      const done = { ...have };
      const name = campaignName(ad);
      /** One part: kept already, found from a try whose answer was lost, or made now. */
      const part = async (key, find, make) => {
        if (done[key]) return;
        const id = (again ? await find() : null) ?? (await make()).id;
        if (!id) throw new AdPlaceError("meta", 502, `Meta didn't name the ${key} it made`);
        done[key] = String(id);
        await keep({ [key]: done[key] });
      };
      const filter = { retailer_id: { is_any: itemIdsOf(ad) } };
      if (!(await hasProducts(call, conn, filter))) throw missing("products");
      if (!done.account) {
        const account = await accountOf(call);
        if (!account) throw missing("account");
        // The total was worked out in one account's currency; it never goes into another's.
        if (account.currency !== ad.currency) throw new AdPlaceError("meta", 409, "the ad account's currency changed");
        done.account = account.id;
        await keep({ account: done.account });
      }
      const catalog = conn.catalog.catalogId;
      if (ad.audience === "back") {
        if (!ad.pixel) throw missing("visits");
        await post(call, `/${catalog}/external_event_sources`, { external_event_sources: [ad.pixel] });
      }
      const page = pageOf(conn);
      if (!page) throw missing("page");

      await part("productSet", () => named(call, `/${catalog}/product_sets`, name), () => post(call, `/${catalog}/product_sets`, { name, filter }));
      await part("campaign",
        () => named(call, `/${done.account}/campaigns`, name, { filtering: JSON.stringify([{ field: "name", operator: "CONTAIN", value: `Colophon ${ad.adId}` }]) }),
        () => post(call, `/${done.account}/campaigns`, {
          name, objective: "OUTCOME_SALES", status: "PAUSED", special_ad_categories: [], promoted_object: { product_catalog_id: catalog }, is_adset_budget_sharing_enabled: false,
        }));
      const back = ad.audience === "back";
      const looked = (event) => [{ retention_seconds: LOOK_BACK, rule: { event: { eq: event } } }];
      await part("adSet", () => named(call, `/${done.campaign}/adsets`, name), () => post(call, `/${done.account}/adsets`, {
        name, campaign_id: done.campaign, status: "ACTIVE", lifetime_budget: metaAmount(ad.total, ad.currency), end_time: dayEdge(ad.end, ad.timeZone, { end: true }),
        billing_event: "IMPRESSIONS", optimization_goal: "LINK_CLICKS", bid_strategy: "LOWEST_COST_WITHOUT_CAP", destination_type: "WEBSITE",
        promoted_object: { product_set_id: done.productSet },
        targeting: {
          geo_locations: { countries: [ad.country] }, targeting_automation: { advantage_audience: back ? 0 : 1 },
          ...(back ? { product_audience_specs: [{ product_set_id: done.productSet, inclusions: looked("ViewContent"), exclusions: looked("Purchase") }] } : {}),
        },
        ...(EU.has(ad.country) ? { dsa_beneficiary: row.pressName || ad.name, dsa_payor: row.pressName || ad.name } : {}),
      }));
      await part("creative", async () => null, () => post(call, `/${done.account}/adcreatives`, {
        name, product_set_id: done.productSet, url_tags: `utm_source=facebook&utm_medium=cpc&utm_campaign=ad-${ad.adId}`,
        object_story_spec: { page_id: page, template_data: { message: ad.words, link: ad.link, name: "{{product.name}}", description: "{{product.price}}", call_to_action: { type: "SHOP_NOW" } } },
      }));
      await part("ad", () => named(call, `/${done.campaign}/ads`, name), () => post(call, `/${done.account}/ads`, { name, adset_id: done.adSet, creative: { creative_id: done.creative }, status: "ACTIVE" }));
    }),

    setRunning: (row, ad, on) => withMeta(row, ({ call }) => post(call, `/${ad.remote.campaign}`, { status: on ? "ACTIVE" : "PAUSED" })),

    change: (row, ad, { end, total }) => withMeta(row, ({ call }) => post(call, `/${ad.remote.adSet}`, { lifetime_budget: metaAmount(total, ad.currency), end_time: dayEdge(end, ad.timeZone, { end: true }) })),

    figures: (row, ad) => withMeta(row, async ({ call }) => {
      const self = await call(`/${ad.remote.campaign}`, { query: { fields: "status" } });
      const until = dayIn(ad.timeZone, now());
      const found = await call(`/${ad.remote.campaign}/insights`, { query: {
        fields: "spend,impressions,inline_link_clicks", time_increment: 1, limit: 100, time_range: JSON.stringify({ since: ad.start, until: until < ad.start ? ad.start : until }),
      } });
      const days = Object.fromEntries((found.data ?? []).map((d) => [d.date_start, { spent: Number(d.spend ?? 0), clicks: Number(d.inline_link_clicks ?? 0), shown: Number(d.impressions ?? 0) }]));
      if (["DELETED", "ARCHIVED"].includes(self.status)) return { days, state: "gone" };
      if (self.status === "PAUSED") return { days, state: "paused" };
      const ads = ((await call(`/${ad.remote.campaign}/ads`, { query: { fields: "effective_status" } })).data ?? []).map((a) => a.effective_status);
      return { days, state: ads.length && ads.every((s) => s === "DISAPPROVED") ? "refused" : ads.includes("PENDING_REVIEW") ? "review" : null };
    }),
  };
}
