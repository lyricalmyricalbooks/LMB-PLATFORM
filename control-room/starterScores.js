// How fast and how accessible each starter website is (control room Starter websites and Search plan, step 2, 8 December
// 2026). Once a week the platform asks Google's PageSpeed Insights (free; the same Lighthouse test Shopify's theme store
// uses) to test every starter's live sample shop on the platform site (/demo/, in its own colour version): the home page
// and the shop page, on a phone and on a computer. Websites › Starter websites shows the scores against the bar.
//
// The bar is Shopify's theme store rule (shopify.dev/docs/storefronts/themes/store/requirements): an average of at least
// 60 for speed and 90 for accessibility. Julian's pick (choice B): a starter under it is flagged, never hidden from shops.
//
// The result is one platform record (`starterScores`): { at, starters: { [id]: { speed, access, pages: [{ page, device,
// speed, access, error }] } } }. A page Google couldn't test keeps its error and is left out of the averages.
//
// Clients passed in:
//   settingsStore  the platform's small records: get(name); set(name, value)
//   fetch          for PageSpeed Insights
//   env            PLATFORM_URL (the platform site, default the live one); PAGESPEED_API_KEY (optional: a Google API
//                  key raises the free daily allowance; the test runs without one)
import { adminOf, eachInTurn } from "./controlRoom.js";
import { STARTERS } from "./starterSites.js";

export const SCORES_RECORD = "starterScores";
export const BAR = Object.freeze({ speed: 60, access: 90 });
export const SCORE_PAGES = Object.freeze([{ id: "home", words: "Home", path: "/demo/" }, { id: "shop", words: "Shop page", path: "/demo/collections/all" }]);
export const DEVICES = Object.freeze([{ id: "mobile", words: "Phone" }, { id: "desktop", words: "Computer" }]);
const PSI = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const AT_ONCE = 2;

/** The sample shop's address for one starter page, in the starter's own colour version. */
export function samplePage(base, starter, page) {
  const style = STARTERS.find((s) => s.id === starter)?.styles[0]?.id ?? "";
  return `${String(base).replace(/\/+$/, "")}${page.path}?${new URLSearchParams({ starter, style })}`;
}

/** Google's answer as two scores out of 100, or the reason it couldn't test. */
export function scoresOf(answer) {
  const categories = answer?.lighthouseResult?.categories;
  if (!categories) return { error: String(answer?.error?.message ?? "Google sent no scores.").slice(0, 200) };
  const score = (c) => (typeof c?.score === "number" ? Math.round(c.score * 100) : null);
  return { speed: score(categories.performance), access: score(categories.accessibility) };
}

const average = (list) => (list.length ? Math.round(list.reduce((n, x) => n + x, 0) / list.length) : null);

/** One starter's averages over the pages Google could test. `below` names what is under the bar. */
export function starterSummary(pages) {
  const speed = average(pages.map((p) => p.speed).filter((n) => typeof n === "number"));
  const access = average(pages.map((p) => p.access).filter((n) => typeof n === "number"));
  const below = [speed != null && speed < BAR.speed ? "speed" : null, access != null && access < BAR.access ? "access" : null].filter(Boolean);
  return { speed, access, below, pages };
}

export function createStarterScores({ admins, settingsStore, fetch = globalThis.fetch, env = {}, now = () => new Date() }) {
  const base = String(env.PLATFORM_URL || "https://lmb-platform-prod.web.app");

  async function test(url, device) {
    const query = new URLSearchParams({ url, strategy: device });
    for (const category of ["performance", "accessibility"]) query.append("category", category);
    if (env.PAGESPEED_API_KEY) query.set("key", env.PAGESPEED_API_KEY);
    try {
      const answer = await fetch(`${PSI}?${query}`);
      return scoresOf(await answer.json().catch(() => null));
    } catch (failure) {
      return { error: String(failure?.message ?? failure).slice(0, 200) };
    }
  }

  return {
    /** Weekly: every starter, both pages, both devices. Safe to run twice: the newest run replaces the record. */
    async run() {
      const jobs = STARTERS.flatMap((s) => SCORE_PAGES.flatMap((page) => DEVICES.map((device) => ({ starter: s.id, page, device }))));
      const results = [];
      await eachInTurn(jobs, AT_ONCE, async (job) => {
        results.push({ starter: job.starter, page: job.page.id, device: job.device.id, ...(await test(samplePage(base, job.starter, job.page), job.device.id)) });
      });
      const starters = Object.fromEntries(STARTERS.map((s) => [s.id, starterSummary(results.filter((r) => r.starter === s.id).map(({ starter: _s, ...rest }) => rest))]));
      const record = { at: now().toISOString(), starters };
      await settingsStore.set(SCORES_RECORD, record);
      return { tested: results.filter((r) => !r.error).length, failed: results.filter((r) => r.error).length, below: Object.entries(starters).filter(([, s]) => s.below.length).map(([id]) => id) };
    },

    /** The last run's scores and the bar, for Websites › Starter websites. */
    async list(claims) {
      adminOf(claims, admins, now().getTime());
      const record = await settingsStore.get(SCORES_RECORD);
      return { bar: BAR, at: record?.at ?? null, starters: record?.starters ?? {}, pages: SCORE_PAGES.map(({ id, words }) => ({ id, words })), devices: DEVICES };
    },
  };
}

//   GET /api/control/starter-scores   the last weekly speed and accessibility scores of every starter
export function starterScoresRoutes(desk) {
  return { "GET /api/control/starter-scores": (claims) => desk.list(claims) };
}
