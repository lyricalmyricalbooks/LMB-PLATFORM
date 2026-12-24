// Ads on Google: the shop's chosen products in Google's Shopping results (a standard Shopping campaign), in the shop's
// own Google Ads account, with its own Google sign-in (google/, the Ads tick box). Google draws the ad from the product
// list (photo, name, price), so there are no words to write, and shows it to people looking for things like it, so
// there is no audience to pick. It aims for as many visits as the money buys, which works from the first day; aiming
// for sales needs months of counted sales first.
//
// Everything is made in one request (all of it or none) with the campaign switched off, then switched on by itself.
// Checked 24 December 2026: developers.google.com/google-ads/api/docs/shopping-ads/{create-campaign,create-listing-groups},
// .../campaigns/budgets/create-budgets (total budgets: CUSTOM_PERIOD with total_amount_micros, never shared, and the
// campaign needs both dates) and the v24 protos of campaign, campaign_budget and google_ads_service.
import { AdPlaceError } from "./ads.js";
import { fromMicros, micros } from "./money.js";
import { countryNumber } from "./countries.js";
import { SCOPES } from "../../google/endpoints.js";

const num = (value) => String(value).replace(/\D/g, "");
/** The part of an ad's name that finds it again; the shop's own name for it comes first. */
export const campaignName = (ad) => `${ad.name} (Colophon ${ad.adId})`;

export function createGoogleAds({ google, tokens, now = () => Date.now() }) {
  /** Runs `job` with the shop's Google sign-in and its Ads account; Google's refusals become the engine's. */
  async function withAds(row, job, { account = null } = {}) {
    const grant = await tokens.fresh(row.shopId);
    if (!grant) throw new AdPlaceError("google", 401, "Google isn't connected", { lost: true });
    if (!(grant.extras ?? []).includes("ads") || !SCOPES.ads.every((s) => grant.scopes.includes(s))) throw new AdPlaceError("google", 403, "the Ads permission isn't ticked", { code: "connect" });
    const customerId = num(account ?? row.google?.ads?.customerId ?? "");
    if (!customerId || row.google?.ads?.stoppedAt) throw new AdPlaceError("google", 409, "no Google Ads account", { code: "account" });
    try {
      return await job({ customerId, search: (query) => google.adsSearch(grant.token, customerId, query), mutate: (operations) => google.adsMutate(grant.token, customerId, operations) });
    } catch (err) {
      if (err instanceof AdPlaceError) throw err;
      throw new AdPlaceError("google", Number(err?.status) || 503, String(err?.message || err), { lost: err?.status === 401 });
    }
  }
  const withAd = (row, ad, job) => withAds(row, job, { account: ad.remote?.customer });
  const update = (kind, resourceName, fields) => ({ [kind]: { update: { resourceName, ...fields }, updateMask: Object.keys(fields).join(",") } });

  return {
    place: "google",
    audiences: Object.freeze(["looking"]),
    takesWords: false,
    maxProducts: 50,
    minDaily: (currency) => (currency === "JPY" ? 100 : 1),

    async ready(row) {
      try {
        return await withAds(row, async ({ customerId, search }) => {
          const [found] = await search("SELECT customer.id, customer.descriptive_name, customer.currency_code, customer.time_zone, customer.status, customer.manager FROM customer LIMIT 1");
          const customer = found?.customer;
          if (!customer || customer.manager || customer.status !== "ENABLED") return { state: "account" };
          const merchant = row.google?.merchantCenter;
          if (!merchant?.account || !merchant.dataSource || merchant.feedStoppedAt) return { state: "products" };
          const cards = await search("SELECT billing_setup.status FROM billing_setup WHERE billing_setup.status = 'APPROVED' LIMIT 1");
          if (!cards.length) return { state: "card", link: "https://ads.google.com/aw/billing/summary" };
          return { state: "ready", currency: customer.currencyCode, timeZone: customer.timeZone, accountName: customer.descriptiveName || customerId };
        });
      } catch (err) {
        if (err instanceof AdPlaceError && (err.code === "connect" || err.code === "account")) return { state: err.code };
        throw err;
      }
    },

    async start(row, ad, { have, keep, again }) {
      const country = countryNumber(ad.country);
      if (!country) throw new AdPlaceError("google", 422, `no Google number for the country ${ad.country}`);
      await withAds(row, async ({ customerId, search, mutate }) => {
        if (have.campaign) return;
        if (again) {
          // The last try's answer may have been lost on the way: what it made is found by its name, never made twice.
          const [found] = await search(`SELECT campaign.resource_name, campaign.campaign_budget FROM campaign WHERE campaign.name LIKE '%(Colophon ${ad.adId})' AND campaign.status != 'REMOVED' LIMIT 1`);
          if (found) { await keep({ customer: customerId, campaign: found.campaign.resourceName, budget: found.campaign.campaignBudget }); return; }
        }
        const name = campaignName(ad);
        const temp = (kind, id) => `customers/${customerId}/${kind}/${id}`;
        const [budget, campaign, group, root] = [temp("campaignBudgets", -1), temp("campaigns", -2), temp("adGroups", -3), temp("adGroupCriteria", "-3~-4")];
        const itemIds = [...new Set(ad.products.flatMap((p) => p.itemIds).map((id) => id.toLowerCase()))];
        const line = (listingGroup, more = {}) => ({ adGroupCriterionOperation: { create: { adGroup: group, status: "ENABLED", listingGroup, ...more } } });
        const names = await mutate([
          { campaignBudgetOperation: { create: { resourceName: budget, name, deliveryMethod: "STANDARD", period: "CUSTOM_PERIOD", totalAmountMicros: String(micros(ad.total, ad.currency)), explicitlyShared: false } } },
          { campaignOperation: { create: {
            resourceName: campaign, name, status: "PAUSED", campaignBudget: budget, advertisingChannelType: "SHOPPING",
            shoppingSetting: { merchantId: num(row.google.merchantCenter.account), campaignPriority: 0, enableLocal: false },
            networkSettings: { targetGoogleSearch: true, targetSearchNetwork: false, targetContentNetwork: false },
            targetSpend: {}, containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
            startDateTime: `${ad.start} 00:00:00`, endDateTime: `${ad.end} 23:59:59`,
            finalUrlSuffix: `utm_source=google&utm_medium=cpc&utm_campaign=ad-${ad.adId}`,
          } } },
          { campaignCriterionOperation: { create: { campaign, location: { geoTargetConstant: `geoTargetConstants/${2000 + country}` } } } },
          { adGroupOperation: { create: { resourceName: group, name: ad.name, campaign, type: "SHOPPING_PRODUCT_ADS", status: "ENABLED" } } },
          { adGroupAdOperation: { create: { adGroup: group, status: "ENABLED", ad: { shoppingProductAd: {} } } } },
          // The chosen products, and "everything else" left out (Google wants both halves of the split).
          line({ type: "SUBDIVISION" }, { resourceName: root }),
          line({ type: "UNIT", parentAdGroupCriterion: root, caseValue: { productItemId: {} } }, { negative: true }),
          ...itemIds.map((value) => line({ type: "UNIT", parentAdGroupCriterion: root, caseValue: { productItemId: { value } } })),
        ]);
        if (!names[1]) throw new AdPlaceError("google", 502, "Google didn't name the campaign it made");
        await keep({ customer: customerId, budget: names[0], campaign: names[1] });
      });
    },

    setRunning: (row, ad, on) => withAd(row, ad, ({ mutate }) => mutate([update("campaignOperation", ad.remote.campaign, { status: on ? "ENABLED" : "PAUSED" })])),

    change: (row, ad, { end, total }) => withAd(row, ad, ({ mutate }) => mutate([
      update("campaignBudgetOperation", ad.remote.budget, { totalAmountMicros: String(micros(total, ad.currency)) }),
      update("campaignOperation", ad.remote.campaign, { endDateTime: `${end} 23:59:59` }),
    ])),

    figures: (row, ad) => withAd(row, ad, async ({ search }) => {
      const id = ad.remote.campaign.split("/").pop();
      const [self] = await search(`SELECT campaign.id, campaign.status FROM campaign WHERE campaign.id = ${num(id)}`);
      const status = self?.campaign?.status;
      if (!status || status === "REMOVED") return { days: {}, state: "gone" };
      const until = ad.end > new Date(now()).toISOString().slice(0, 10) ? new Date(now() + 86_400_000).toISOString().slice(0, 10) : ad.end;
      const rows = await search(`SELECT segments.date, metrics.cost_micros, metrics.clicks, metrics.impressions FROM campaign WHERE campaign.id = ${num(id)} AND segments.date BETWEEN '${ad.start}' AND '${until}'`);
      const days = Object.fromEntries(rows.map((r) => [r.segments.date, { spent: fromMicros(r.metrics.costMicros), clicks: Number(r.metrics.clicks ?? 0), shown: Number(r.metrics.impressions ?? 0) }]));
      if (status === "PAUSED") return { days, state: "paused" };
      const ads = await search(`SELECT ad_group_ad.policy_summary.approval_status, ad_group_ad.policy_summary.review_status FROM ad_group_ad WHERE campaign.id = ${num(id)}`);
      const policy = ads.map((a) => a.adGroupAd?.policySummary ?? {});
      const state = policy.length && policy.every((p) => p.approvalStatus === "DISAPPROVED") ? "refused" : policy.some((p) => p.reviewStatus === "REVIEW_IN_PROGRESS") ? "review" : null;
      return { days, state };
    }),
  };
}
