// The public website's pages (site/pages/): every page in both languages, the Helper hidden until it opens, prices from
// the platform's own settings, and every link and picture on them real.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { platformSettings } from "../../services/settings.js";
import { PATHS } from "./layout.js";
import { pageAt, pagePrices, publicPages } from "./index.js";
import { HELPER_OPEN } from "./switches.js";
import { WEBSITES } from "./websiteList.js";
import { STARTERS } from "../../control-room/starterSites.js";
import { EXTRA_PAGES } from "../build.js";
import { LIVE_PAGES } from "../check-live.js";

const root = new URL("../../", import.meta.url);
const words = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

test("until the Helper is open to real shops, no page mentions it", () => {
  const shut = publicPages({ helper: false, demo: true });
  for (const [file, html] of Object.entries(shut)) assert.doesNotMatch(html, /helper|L’Assistant/i, file);
  const open = publicPages({ helper: true });
  assert.ok(open["/waitlist/helper.html"] && open["/fr/helper/index.html"]);
  assert.match(open["/index.html"], /Ask the Helper/);
  assert.match(open["/waitlist/pricing.html"], /What does the Helper cost\?/);
  assert.equal("/helper" in EXTRA_PAGES, HELPER_OPEN);
});

test("each page is in English and French, says which, and points at the other", () => {
  const pages = publicPages({ helper: true });
  for (const [name, { en, fr }] of Object.entries(PATHS)) {
    const [english, french] = [pageAt(en, pages), pageAt(fr, pages)];
    assert.match(english, /<html lang="en">/, name);
    assert.match(french, /<html lang="fr-CA">/, name);
    assert.ok(english.includes(`<a href="${fr}" lang="fr-CA"`), `${name} links to its French page`);
    assert.ok(french.includes(`<a href="${en}" lang="en"`), `${name} links to its English page`);
    const parts = (html) => [html.match(/<section/g).length, html.match(/<img/g)?.length, html.match(/<li>/g)?.length, html.match(/data-price=/g)?.length];
    assert.deepEqual(parts(french), parts(english), `${name} has the same parts in both languages`);
    assert.equal((english.match(/<h1/g) ?? []).length, 1, `${name} has one main heading`);
  }
});

test("every picture has words and a file, and every page link goes somewhere", () => {
  const pages = publicPages({ demo: true });
  const elsewhere = /^\/(account|help|fr\/help|trust|status|terms|join|demo\/starters|see-your-shop)\//;
  for (const [file, html] of Object.entries(pages)) {
    for (const [tag] of html.matchAll(/<img[^>]*>/g)) {
      assert.match(tag, /alt="[^"]+"/, `${file}: ${tag}`);
      assert.ok(existsSync(new URL(`.${tag.match(/src="([^"]+)"/)[1]}`, root)), `${file}: ${tag}`);
    }
    for (const [, href] of html.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)) assert.ok(elsewhere.test(href) || pageAt(href, pages), `${file} links to ${href}`);
  }
  assert.doesNotMatch(Object.values(publicPages({ demo: false })).join(""), /demo\/starters/, "no sample shops to look around unless they are built");
});

test("prices come from the settings the platform bills with, never typed", () => {
  const settings = platformSettings({ PLAN_PRICE_SHOP: "650", PLAN_PRICE_STOCKROOM: "650", PLAN_PRICE_BOTH: "650", TRIAL_DAYS: "21" });
  const pages = publicPages({ prices: pagePrices(settings), helper: true });
  for (const file of ["/index.html", "/waitlist/pricing.html", "/retail/index.html"]) {
    assert.match(pages[file], /\$6\.50/, file);
    assert.match(words(pages[file]), /Try it free for 21 days/, file);
  }
  assert.match(pages["/fr/index.html"], /6,50\u00a0\$ par mois|6,50\u00a0\$<\/span> par mois/);
  const now = publicPages()["/waitlist/pricing.html"];
  for (const amount of ["$5.51", "$7.53", "$19.95", "$25"]) assert.ok(words(now).includes(amount), amount);
});

test("Start your shop goes to the front door, in French and for services too", () => {
  const pages = publicPages();
  assert.match(pages["/index.html"], /data-start href="\/join\/">Start your shop</);
  assert.match(pages["/fr/index.html"], /data-start href="\/join\/\?lang=fr">Créer ma boutique</);
  assert.match(pages["/waitlist/services.html"], /data-start href="\/join\/\?type=services">/);
  assert.match(pages["/fr/services/index.html"], /data-start href="\/join\/\?type=services&amp;lang=fr">/);
});

test("the waitlist's box has a label, an error people hear and the bot trap, and stays hidden until sign-up is closed", () => {
  const page = publicPages()["/index.html"];
  assert.match(page, /<div id="start-closed" hidden>/);
  assert.match(page, /<label class="sr" for="start-email">Your email<\/label>/);
  assert.match(page, /id="start-error" role="alert" hidden/);
  assert.match(page, /<input name="website" tabindex="-1"/);
});

test("the addresses people visit are published and checked after each deploy", () => {
  for (const path of ["/pricing", "/websites", "/services"]) {
    assert.equal(EXTRA_PAGES[path], `/waitlist${path}.html`);
    assert.equal(EXTRA_PAGES[`${path}/`], `/waitlist${path}.html`);
  }
  const pages = publicPages();
  for (const [path, expected] of LIVE_PAGES) {
    const html = pageAt(path, pages);
    if (html) assert.ok(html.includes(expected), `${path} says "${expected}"`);
  }
});

test("the Websites page shows every website an owner can choose, under the same name", () => {
  const byId = (list) => Object.fromEntries([...list].sort((a, b) => a[0].localeCompare(b[0])));
  assert.deepEqual(byId(WEBSITES.map(([id, name]) => [id, name])), byId(STARTERS.map(({ id, name }) => [id, name])));
  const html = pageAt("/websites", publicPages());
  for (const [id] of WEBSITES) assert.ok(html.includes(`data-website="${id}"`), `${id}'s card can follow its switch in the control room (waitlist/offeredWebsites.js)`);
});
