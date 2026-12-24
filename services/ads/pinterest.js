// Ads on Pinterest: the shop's chosen products as shopping pins, from its own ad account. Pinterest draws each pin from
// the product list (photo, name, price), so there are no words to write, and finds the people itself in the shop's
// country. It aims for visits: aiming for sales needs months of counted sales first.
//
// The whole ad's limit is the ad group's LIFETIME budget with its end time. `is_campaign_budget_optimization` is on
// unless told otherwise, and would put the budget somewhere else, so it is always sent as false. Only the campaign is
// switched on and off. Each part is saved as it is made and looked for by name before a retry makes it.
//
// Checked 24 December 2026 against Pinterest's own API description, v5 (github.com/pinterest/api-description) and
// help.pinterest.com/en/business/article/third-party-and-dynamic-tracking. Not yet tried with a real account.
import { AdPlaceError } from "./ads.js";
import { campaignName } from "./google.js";
import { answering, placeCalls } from "./social.js";
import { aboutUsd, addDays, dayEdge, dayIn, fromMicros, micros } from "./money.js";

const seconds = (day, timeZone) => Math.floor(Date.parse(dayEdge(day, timeZone, { end: true })) / 1000);
/** Its figures go back 90 days at most. */
const FIGURE_DAYS = 89;
/** Who may make ads in an account shared with the shop. */
const CAN_MAKE = new Set(["OWNER", "ADMIN", "CAMPAIGN_MANAGER"]);

export function createPinterestAds({ social, now = () => Date.now() }) {
  const withPinterest = placeCalls(social, "pinterest", { noRights: (err) => err.status === 403 });

  async function accountOf(call) {
    const found = await call("/ad_accounts", { query: { page_size: 100, include_shared_accounts: true } });
    return (found.items ?? []).find((a) => a?.id && a.currency && (!a.permissions?.length || a.permissions.some((p) => CAN_MAKE.has(p)))) ?? null;
  }
  /** Pinterest answers 200 even when it turned the thing down; the reason sits beside it. */
  function only(answer, what) {
    const item = answer?.items?.[0];
    const problem = [].concat(item?.exceptions ?? []).filter(Boolean)[0];
    if (problem || !item?.data?.id) throw new AdPlaceError("pinterest", 422, `${what}: ${problem?.message || "Pinterest made nothing"}`);
    return item.data;
  }
  const inAccount = (call, ad) => (path, options) => call(`/ad_accounts/${ad.remote.account}${path}`, options);
  /** The products by how their address looks: a choice of a product already has a "?" in its link, a plain one doesn't. */
  function byLink(ad) {
    const plain = [];
    const choice = [];
    for (const p of ad.products) for (const id of new Set(p.itemIds)) (id === p.id.slice(0, 50) ? plain : choice).push(id);
    return [["plain", plain, "?"], ["choice", choice, "&"]].filter(([, ids]) => ids.length);
  }

  return {
    place: "pinterest",
    audiences: Object.freeze(["new"]),
    takesWords: false,
    maxProducts: 50,
    minDaily: (currency) => aboutUsd(1, currency),

    ready: answering((row) => withPinterest(row, async ({ call, conn }) => {
      const account = await accountOf(call);
      if (!account) return { state: "account" };
      if (!conn.catalog?.feedId) return { state: "products" };
      const cards = await call(`/ad_accounts/${account.id}/billing_profiles`, { query: { is_active: true } });
      if (!(cards.items ?? []).some((b) => b?.status === "VALID")) return { state: "card", link: "https://ads.pinterest.com/billing/" };
      return { state: "ready", currency: account.currency, timeZone: account.time_zone || "UTC", accountName: account.name || account.id };
    })),

    start: (row, ad, { have, keep, again }) => withPinterest(row, async ({ call, conn }) => {
      const done = { ...have };
      const name = campaignName(ad);
      const save = async (key, id) => { done[key] = String(id); await keep({ [key]: done[key] }); };
      if (!conn.catalog?.feedId) throw new AdPlaceError("pinterest", 409, "no product list", { code: "products" });
      if (!done.account) {
        const account = await accountOf(call);
        if (!account) throw new AdPlaceError("pinterest", 409, "no ad account", { code: "account" });
        if (account.currency !== ad.currency) throw new AdPlaceError("pinterest", 409, "the ad account's currency changed");
        await save("account", account.id);
      }
      const at = inAccount(call, { remote: done });
      const groups = byLink(ad);
      let listed = 0;
      for (const [kind, ids] of groups) {
        if (!done[kind]) {
          const mine = `${name} ${kind}`;
          const found = again ? ((await call("/catalogs/product_groups", { query: { feed_id: conn.catalog.feedId, page_size: 250 } })).items ?? []).find((g) => g.name === mine) : null;
          await save(kind, (found ?? (await call("/catalogs/product_groups", { method: "POST", json: { name: mine, feed_id: conn.catalog.feedId, filters: { any_of: [{ ITEM_ID: { values: ids } }] } } }))).id);
        }
        listed += Number((await call(`/catalogs/product_groups/${done[kind]}/product_counts`)).total ?? 0);
      }
      if (!listed) throw new AdPlaceError("pinterest", 409, "Pinterest hasn't read these products", { code: "products" });

      const find = async (path, query = {}) => (again ? ((await at(path, { query: { page_size: 250, ...query } })).items ?? []).find((x) => x.name === name)?.id : null);
      if (!done.campaign) {
        await save("campaign", await find("/campaigns", { order: "DESCENDING" }) ?? only(await at("/campaigns", { method: "POST", json: [{
          name, status: "PAUSED", objective_type: "CONSIDERATION", intended_promotion_type: "CATALOG", is_campaign_budget_optimization: false,
        }] }), "campaign").id);
      }
      if (!done.adGroup) {
        await save("adGroup", await find("/ad_groups", { campaign_ids: done.campaign }) ?? only(await at("/ad_groups", { method: "POST", json: [{
          name, campaign_id: done.campaign, status: "ACTIVE", budget_type: "LIFETIME", budget_in_micro_currency: micros(ad.total, ad.currency), end_time: seconds(ad.end, ad.timeZone),
          billable_event: "CLICKTHROUGH", bid_strategy_type: "AUTOMATIC_BID", placement_group: "ALL", auto_targeting_enabled: true, targeting_spec: { LOCATION: [ad.country] },
        }] }), "ad group").id);
      }
      if (!done.pins) {
        const there = again ? new Set(((await at("/product_group_promotions", { query: { ad_group_id: done.adGroup } })).items ?? []).map((p) => (p.data ?? p).catalog_product_group_id)) : new Set();
        const wanted = groups.filter(([kind]) => !there.has(done[kind]));
        if (wanted.length) {
          const answer = await at("/product_group_promotions", { method: "POST", json: { ad_group_id: done.adGroup, product_group_promotion: wanted.map(([kind, , joiner]) => ({
            catalog_product_group_id: done[kind], status: "ACTIVE", creative_type: "REGULAR",
            tracking_url: `{unescapedlpurl}${joiner}utm_source=pinterest&utm_medium=cpc&utm_campaign=ad-${ad.adId}`,
          })) } });
          for (const item of answer.items?.length ? answer.items : [null]) only({ items: [item] }, "products in the ad");
        }
        await save("pins", "made");
      }
    }),

    setRunning: (row, ad, on) => withPinterest(row, async ({ call }) => { only(await inAccount(call, ad)("/campaigns", { method: "PATCH", json: [{ id: ad.remote.campaign, status: on ? "ACTIVE" : "PAUSED" }] }), "switching"); }),

    change: (row, ad, { end, total }) => withPinterest(row, async ({ call }) => {
      only(await inAccount(call, ad)("/ad_groups", { method: "PATCH", json: [{ id: ad.remote.adGroup, budget_in_micro_currency: micros(total, ad.currency), end_time: seconds(end, ad.timeZone) }] }), "change");
    }),

    figures: (row, ad) => withPinterest(row, async ({ call }) => {
      const at = inAccount(call, ad);
      const self = await at(`/campaigns/${ad.remote.campaign}`);
      const today = dayIn(ad.timeZone, now());
      const from = [ad.start, addDays(today, -FIGURE_DAYS)].sort()[1];
      const found = from > today ? [] : await at("/campaigns/analytics", { query: {
        campaign_ids: ad.remote.campaign, start_date: from, end_date: today, granularity: "DAY", columns: "SPEND_IN_MICRO_DOLLAR,TOTAL_CLICKTHROUGH,TOTAL_IMPRESSION",
        ...(ad.timeZone !== "UTC" ? { reporting_timezone: "AD_ACCOUNT_TIME_ZONE" } : {}),
      } });
      // "DOLLAR" there means the account's own currency; US dollars have a column of their own.
      const days = Object.fromEntries((Array.isArray(found) ? found : []).filter((d) => d.DATE).map((d) => [d.DATE, { spent: fromMicros(d.SPEND_IN_MICRO_DOLLAR), clicks: Number(d.TOTAL_CLICKTHROUGH ?? 0), shown: Number(d.TOTAL_IMPRESSION ?? 0) }]));
      if (["ARCHIVED", "DELETED_DRAFT"].includes(self.status)) return { days, state: "gone" };
      if (self.status === "PAUSED") return { days, state: "paused" };
      const pins = ((await at("/ads", { query: { campaign_ids: ad.remote.campaign, page_size: 100 } })).items ?? []).map((a) => a.review_status);
      return { days, state: pins.length && pins.every((s) => s === "REJECTED") ? "refused" : pins.includes("PENDING") && !pins.includes("APPROVED") ? "review" : null };
    }),
  };
}
