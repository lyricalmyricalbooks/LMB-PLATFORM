// "In stock near you" (improvements plan, item 25): what is on a shop's shelf, shown to people nearby on Google. The shop
// publishes `google-local-inventory.xml` itself (apps/shop merchantFeed.mjs shelfFeedXml); this asks Google to read it
// each day, links the shop's Google Maps listing to its Merchant Center account, and asks Google to check the shelf.
//
// Everything uses the Merchant API permission the press already gave for Google Shopping. Every step first looks at what
// is there, so a run can be repeated: the shop's page calls it each time it opens, which is also how an answer that comes
// days later (the press accepting Google's email, Google finishing its check) is picked up. Kept in the registry row's
// `google.shelf`: { on, dataSource, profileId, profileAskedAt, settingName, checkAskedAt, offAt }.
//
// Google's side: developers.google.com/merchant/api/guides/accounts/link-business-profile and .../manage-omnichannel-settings.
import { SCOPES } from "./endpoints.js";
import { GoogleError } from "./googleApi.js";
import { plainProblem, siteOf } from "./connect.js";

export const SHELF_FILE = "google-local-inventory.xml";
export const SHELF_NAME = "Shelf stock from Colophon";
// Google drops an unanswered request after 7 days, and makes a shop wait 30 days after five failed shelf checks: neither
// is asked for more than once in 8 days.
const ASK_AGAIN_MS = 8 * 86_400_000;

const CHECK = { SUCCEEDED: "done", RUNNING: "checking", SUSPENDED: "paused" };

export function createGoogleShelf({ google, tokens, registry, now = () => Date.now() }) {
  const iso = () => new Date(now()).toISOString();
  const due = (at) => !at || now() - Date.parse(at) > ASK_AGAIN_MS;

  /** Written over a fresh read of the row, so a connect step that finished meanwhile isn't undone. */
  async function save(shopId, patch) {
    const row = await registry.getShop(shopId);
    const shelf = { ...(row?.google?.shelf ?? {}), ...patch };
    await registry.updateShop(shopId, { google: { ...(row?.google ?? {}), shelf } });
    return shelf;
  }

  async function target(row) {
    const merchant = row.google?.merchantCenter;
    const grant = merchant?.account && merchant.dataSource && !merchant.feedStoppedAt ? await tokens.fresh(row.shopId) : null;
    if (!grant || !SCOPES.merchantCenter.every((scope) => grant.scopes.includes(scope))) return null;
    return { token: grant.token, account: merchant.account, region: merchant.feedLabel ?? "CA", email: grant.accountEmail };
  }

  /** Google reads the shop's shelf file each day. */
  async function fileStep(t, row, shelf) {
    if (shelf.dataSource?.startsWith(`${t.account}/`)) return shelf;
    const found = (await google.listDataSources(t.token, t.account)).find((d) => d.displayName === SHELF_NAME)?.name;
    const dataSource = found ?? (await google.createShelfSource(t.token, t.account, {
      displayName: SHELF_NAME, fileUri: `${siteOf(row)}/${SHELF_FILE}`, feedLabel: t.region, contentLanguage: "en", timeZone: row.timeZone,
    })).name;
    return save(row.shopId, { dataSource });
  }

  /** The shop's Google Maps listing: Google emails the press once to allow it, then the listing's group is linked. */
  async function profileStep(t, row, shelf) {
    if (shelf.profileId && shelf.profileAccount === t.account) return shelf;
    const groups = (await google.listMapsProfiles(t.token, t.account)).filter((g) => Number(g.listingCount) > 0);
    const pick = groups.sort((a, b) => Number(b.listingCount) - Number(a.listingCount))[0];
    if (pick) {
      const profileId = String(pick.gbpAccountId);
      try { await google.useMapsProfile(t.token, t.account, profileId); } catch (err) {
        // Already linked, by hand in Merchant Center or by an earlier run that stopped here.
        if (!(err instanceof GoogleError) || err.status !== 409) throw err;
      }
      return save(row.shopId, { profileId, profileAccount: t.account });
    }
    if (!due(shelf.profileAskedAt)) return shelf;
    await google.askForMapsProfile(t.token, t.account, t.email);
    return save(row.shopId, { profileAskedAt: iso() });
  }

  /** Google's own shelf check. Asked for once the listing is linked and the press says the shop code is on it. */
  async function checkStep(t, row, shelf, codeDone) {
    if (!shelf.profileId) return { shelf, check: "waiting" };
    let setting = (await google.listShelfSettings(t.token, t.account)).find((s) => s.regionCode === t.region);
    if (!setting) setting = await google.createShelfSetting(t.token, t.account, { regionCode: t.region, contact: row.pressName || row.shopId, contactEmail: t.email });
    const state = setting.inventoryVerification?.state;
    if (state === "INACTIVE" && codeDone && due(shelf.checkAskedAt)) {
      await google.askForShelfCheck(t.token, setting.name);
      return { shelf: await save(row.shopId, { checkAskedAt: iso() }), check: "checking" };
    }
    if (state === "INACTIVE" && !due(shelf.checkAskedAt)) return { shelf, check: "checking" };
    return { shelf, check: CHECK[state] ?? "waiting" };
  }

  const answer = (shelf, more = {}) => ({
    available: true, on: shelf.on === true, file: Boolean(shelf.dataSource),
    maps: shelf.profileId ? "linked" : shelf.profileAskedAt ? "asked" : "none", check: "waiting", problem: "", ...more,
  });

  /** Switches it on, and does whatever is still missing. `codeDone`: the press put the shop code on its Maps listing. */
  async function on(row, { codeDone = false } = {}) {
    let shelf = row.google?.shelf ?? {};
    const t = await target(row);
    if (!t) return { available: false };
    if (shelf.on !== true) shelf = await save(row.shopId, { on: true, offAt: null });
    let problem = "", check = "waiting";
    // One part Google refuses today doesn't hold up the others.
    const part = async (name, run) => {
      try { await run(); } catch (err) {
        console.error(`Google shelf ${name} for ${row.shopId} failed:`, err?.message || err);
        problem ||= plainProblem(err);
      }
    };
    await part("file", async () => { shelf = await fileStep(t, row, shelf); });
    await part("maps", async () => { shelf = await profileStep(t, row, shelf); });
    await part("check", async () => { ({ shelf, check } = await checkStep(t, row, shelf, codeDone)); });
    return answer(shelf, { check, problem });
  }

  return {
    on,
    /** Takes only Colophon's own shelf file out of Google; the listing's link and the press's accounts stay theirs. */
    async off(row) {
      const shelf = row.google?.shelf ?? {};
      const t = shelf.dataSource ? await target(row) : null;
      if (t) await google.deleteDataSource(t.token, shelf.dataSource).catch((err) => { if (err?.status !== 404) throw err; });
      // Without Google's permission the file stays on record for the teardown; the shop has stopped publishing it anyway.
      return answer(await save(row.shopId, { on: false, dataSource: t ? null : shelf.dataSource ?? null, offAt: iso() }));
    },
  };
}
