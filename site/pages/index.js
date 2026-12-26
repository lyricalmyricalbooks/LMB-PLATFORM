// Colophon's public website: every page before sign-up, in English and French, drawn when the site is built
// (site/build.js) and by the walkthrough. The amounts come from the same price settings the platform bills with, so a
// price is never typed into a page; waitlist/site.js puts them right if the control room's price has changed since.
import { platformSettings } from "../../services/settings.js";
import { DEFAULT_ALERT_CENTS, examples } from "../../services/billing/runningCost.js";
import { monthUse, useCost } from "../../waitlist/bill.js";
import { feeIn } from "../../services/billing/currencies.js";
import { PLAN, planList } from "../../services/billing/plans.js";
import { frontPage } from "./front.js";
import { helperPage } from "./helper.js";
import { kindPage } from "./kinds.js";
import { PATHS, pageTools } from "./layout.js";
import { missingPage } from "./missing.js";
import { pricingPage } from "./pricing.js";
import { reportPage } from "./report.js";
import { HELPER_OPEN } from "./switches.js";
import { websitesPage } from "./websites.js";

const DRAW = {
  front: frontPage, pricing: pricingPage, websites: websitesPage, helper: helperPage, report: reportPage,
  services: (tools) => kindPage(tools, "services"), bookshops: (tools) => kindPage(tools, "bookshops"), retail: (tools) => kindPage(tools, "retail"),
};

/** The amounts on the pages, in cents, from the platform's settings. */
export function pagePrices(settings = platformSettings({})) {
  const feeCents = Math.min(...planList(settings).map((plan) => plan.amount));
  const visit = monthUse({ visits: 1_000 });
  const idle = monthUse();
  const thousandCents = useCost(Object.fromEntries(Object.entries(visit).map(([kind, n]) => [kind, n - idle[kind]]))).cents;
  const fees = { CAD: feeIn(PLAN, settings, "CAD"), USD: feeIn(PLAN, settings, "USD") };
  return { feeCents, fees, thousandCents, alertCents: DEFAULT_ALERT_CENTS, trialDays: settings.trialDays, examples: examples(feeCents).map(({ id, runningCents, totalCents }) => ({ id, runningCents, totalCents })) };
}

/** Published file -> page. `demo` adds the links into the sample shops, `helper` the Helper's page and places. */
export function publicPages({ demo = false, helper = HELPER_OPEN, prices = pagePrices() } = {}) {
  const pages = {};
  const en = pageTools({ lang: "en", prices, helper, demo });
  const fr = pageTools({ lang: "fr", prices, helper, demo });
  for (const [page, draw] of Object.entries(DRAW)) {
    if (page === "helper" && !helper) continue;
    for (const file of filesOf(page)) pages[file] = draw(en);
    pages[`${PATHS[page].fr}index.html`] = draw(fr);
  }
  pages["/404.html"] = missingPage(en);
  return pages;
}

/** Where an English page is published. The front page is also at /waitlist/; addresses without a slash at the end are files
 *  the hosting rules point at (EXTRA_PAGES in site/build.js). */
function filesOf(page) {
  if (page === "front") return ["/index.html", "/waitlist/index.html"];
  const path = PATHS[page].en;
  return [path.endsWith("/") ? `${path}index.html` : `/waitlist${path}.html`];
}

/** The page at an address people visit ("/pricing", "/fr/"), or null. */
export function pageAt(pathname, pages) {
  const known = Object.values(PATHS).find((p) => !p.en.endsWith("/") && (pathname === p.en || pathname === `${p.en}/`));
  const file = known ? `/waitlist${known.en}.html` : pathname.endsWith("/") ? `${pathname}index.html` : pathname;
  return pages[file] ?? null;
}
