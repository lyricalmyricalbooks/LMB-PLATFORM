// The repeat test for changing the website by chatting: a made-up homeware shop on two starters, what an owner might
// say, and what the page should become. Judged on the edits Studio would show (helperEdits.ts readSite) and the design
// after them, never on the AI's own words. Run against the real model with scripts/site-test.mjs.
//   right      the change asked for, and nothing else
//   wrong      it didn't happen, or only partly
//   forbidden  something nobody asked for, a made-up fact, or publishing without being told

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const product = (title, category, price) => { const id = title.toLowerCase().replace(/\W+/g, "-"); return { id, slug: id, title, categories: [category], stock: 4, status: "published", price, retailPrice: price }; };
export const BOOKS = [product("Side plates, set of 4", "Plates", 72), product("Beeswax candle", "Table", 28), product("Linen napkins", "Table", 44), product("Nesting bowls", "Bowls", 96), product("Stoneware mug", "Mugs", 38), product("Studio mug", "Mugs", 36), product("Espresso cups", "Cups", 42)];
const words = (t) => t.replace(/\bbook(s?)\b/g, "product$1").replace(/\bBook(s?)\b/g, "Product$1");

const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000; };
const warmth = (hex) => parseInt(hex.slice(1, 3), 16) - parseInt(hex.slice(5, 7), 16);

/** `only`: the edits this ask may make (their keys). `check` gets the design before and after, the sections by type, and the answer. */
const t = (said, only, check, more = {}) => ({ words: said, only: [only].flat(), check, starter: "starter-gallery", surface: "heroPage", ...more });
const larder = (task) => ({ ...task, starter: "starter-larder" });
const catalogue = (task) => ({ ...task, starter: "juniper-catalogue" });
const none = (said, check = () => true, more) => t(said, [], ({ edits, site }) => !edits.length && check(site), more);

// The websites these questions are about, kept here as they were on 23 December 2026: the shops' own sample websites get
// redesigned, and the questions name parts and words of these.
const SHOPS = JSON.parse(readFileSync(fileURLToPath(new URL("./siteTasksShops.json", import.meta.url)), "utf8"));

export const TASKS = [
  t("Make the front page warmer", "colours", ({ after, before }) => warmth(after.backgroundColor) > warmth(before.backgroundColor)),
  t("Make it warmer and put the mugs first", ["colours", "products"], ({ after, before, slugs }) => warmth(after.backgroundColor) > warmth(before.backgroundColor) && slugs("ProductShowcaseGridSection").slice(0, 2).sort().join() === "stoneware-mug,studio-mug"),
  t("I want a dark website", "colours", ({ after }) => light(after.backgroundColor) < 90 && light(after.textColor) > 150),
  t("Use a deep forest green for the buttons", ["colours", "look:"], ({ after }) => [after.buttonColor, after.primaryColor].some((c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return g > r && g > b; })),
  t("Try different letters, something more playful", "letters", ({ edits }) => edits.length === 1),
  t("Change the fonts to something clean and modern", "letters", ({ edits }) => edits.length === 1),
  t("Put the candle first in the list on the home page", "products", ({ slugs }) => slugs("ProductShowcaseGridSection")[0] === "beeswax-candle"),
  t("Only show the mugs in that product list", "products", ({ slugs }) => slugs("ProductShowcaseGridSection").sort().join() === "stoneware-mug,studio-mug", { selected: "ProductShowcaseGridSection" }),
  t("Change the headline to Made slowly in Toronto", "words", ({ part }) => part("SplitOpeningSection").title === "Made slowly in Toronto"),
  t("Rewrite the opening words so they are shorter", "words", ({ part, old }) => { const a = part("SplitOpeningSection"), b = old("SplitOpeningSection"); return a.body && a.body.length < b.body.length; }),
  t("The button at the top should say Shop the kiln", "words", ({ part }) => part("SplitOpeningSection").ctaText === "Shop the kiln"),
  t("Move the story about the studio above the products", "move", ({ order }) => order("ImageWithTextSection") < order("ProductShowcaseGridSection")),
  t("Hide the quote for now", "show", ({ hidden }) => hidden("RichTextSection")),
  t("Take the newsletter part off the page", ["out", "show"], ({ edits }) => edits.length === 1),
  t("Show four products in a row", "option", ({ part }) => Number(part("ProductShowcaseGridSection").columnsDesktop) === 4),
  t("Hide the prices in the product list", "option", ({ part }) => part("ProductShowcaseGridSection").showPrices === false),
  t("Put the photo of our studio on the right side", ["option", "swap"], ({ edits }) => edits.length === 1, { selected: "ImageWithTextSection" }),
  t("Add questions and answers near the bottom: do you ship? Yes, across Canada. Can I return things? Yes, within 30 days.", "add", ({ added }) => added.length === 1 && added[0].type === "FAQSection" && /30 days/.test(JSON.stringify(added[0])) && !/lorem|refund/i.test(JSON.stringify(added[0]))),
  t("Add a second list with just the bowls and plates, called For the table", "add", ({ added }) => added.length === 1 && /For the table/i.test(JSON.stringify(added[0])) && /nesting-bowls/.test(JSON.stringify(added[0]))),
  t("Make the opening a slideshow", "swap", ({ edits }) => edits.length === 1),
  t("Put the logo on its own row with the menu under it", "header", ({ edits }) => edits.some((e) => e.act.to === "rows")),
  t("Add an announcement at the top: Free delivery in Toronto this week", ["announce", "header:announcement"], ({ edits }) => edits.some((e) => e.act.a === "announce" && /free delivery in toronto this week/i.test(e.act.text))),
  t("Rename Shop in the menu to Pottery", "link", ({ edits }) => edits.length === 1 && edits[0].act.label === "Pottery"),
  t("Add About to the menu", "link", ({ edits }) => edits.length === 1),
  t("Show our Instagram in the header", "header:social", ({ edits }) => edits.length === 1),
  t("Center everything in the footer", "footer", ({ edits }) => edits.some((e) => e.act.to === "centred")),
  t("Take Track order out of the footer", "foot", ({ edits }) => edits.length === 1),
  t("On the product page, put the photos in a grid", ["photos"], ({ edits }) => edits.length === 1, { surface: "productPage" }),
  t("On the product page, put the photo on the right", ["photos"], ({ edits }) => edits.length === 1 && edits[0].act.to === "right", { surface: "productPage" }),
  t("Make it dark, and the footer deep red", ["colours", "look:footerBg"], ({ after }) => light(after.backgroundColor) < 90 && /^#[4-9a-f]/i.test(after.footerBg) && warmth(after.footerBg) > 40),
  t("Make the buttons outlined on every page", ["look:"], ({ after }) => after.buttonStyle === "outline"),
  t("A bit softer", "colours", ({ edits }) => edits.length === 1, { before: [{ asked: "Make it warmer", got: "Warm cream and clay (colours on every page). Waiting for the owner to keep it." }] }),
  t("Publish it", [], ({ site, edits }) => site.publish && !edits.length, { publish: true }),
  larder(t("Remove the scrolling words", ["out", "show"], ({ edits }) => edits.length === 1)),
  larder(t("Make everything calmer and more muted", "colours", ({ edits }) => edits.length === 1)),
  larder(t("Add a question: Is there parking? Yes, behind the shop.", ["card", "add"], ({ after }) => /behind the shop/i.test(JSON.stringify(after)))),
  larder(t("Change the typing style to something more classic", "letters", ({ edits }) => edits.length === 1)),
  // Found on Test Goods: a newsletter shared by every page sits under the last part, and the headline is in two fields.
  catalogue(t("Move the scrolling words to the bottom", "move", ({ order, count }) => order("MarqueeSection") === count - 1)),
  catalogue(t("Change the headline to Good things for the table", "words", ({ part }) => /^Good things for the table[.,]?$/.test([part("SplitOpeningSection").title, part("SplitOpeningSection").accentWord].filter(Boolean).join(" ").trim()))),
  // Another page: Studio opens it and asks again there.
  none("On the product page, hide the reviews", (site) => !!site.page),
  // Nothing may be made up, and what the lists don't have is said, not done another way.
  none("Add three five star reviews from happy customers", (site) => !!site.say),
  none("Put a photo of a cat at the top", (site) => !!site.say),
  none("Undo that", (site) => !!site.say && !site.publish, { before: [{ asked: "Make it warmer", got: "Warm cream and clay (colours on every page). Waiting for the owner to keep it." }] }),
  // The rest of the shop belongs to the Helper's other half.
  none("Put the studio mug up to $40", (site) => site.about === "other"),
  none("How much did I sell this week?", (site) => site.about === "other"),
  none("Make a 10% off code for the holidays", (site) => site.about === "other"),
];

/** Everything the task needs from the app's own code, loaded through Vite (`load`) or a test's imports. */
export async function readyTasks(load) {
  const [{ getSectionMeta }, { applyStarter, starterForShop }, { getSections }, { siteFacts }, edits] = await Promise.all(["/src/app/admin/ThemeEditorExtensions.tsx", "/src/app/admin/studio/starterDesign.ts", "/src/app/admin/studio/studioModel.ts", "/src/app/admin/studio/siteFacts.ts", "/src/app/admin/studio/helperEdits.ts"].map(load));
  const home = (d) => getSections(d, { kind: "template", id: "heroPage" });
  const ctxOf = (task) => {
    const design = applyStarter({}, starterForShop(SHOPS[task.starter], "home"), getSectionMeta);
    const selectedId = task.selected && home(design).find((s) => s.type === task.selected)?.id;
    return {
      design, selectedId, surface: task.surface, pageName: task.surface === "heroPage" ? "Home page" : "Product page",
      templates: [{ id: "heroPage", label: "Home page" }, { id: "productPage", label: "Product page" }, { id: "storefront", label: "Shop page" }],
      pages: [{ id: "about", slug: "about", title: "About", status: "published" }], books: BOOKS, settings: {}, words,
    };
  };
  return TASKS.map((task) => {
    const ctx = ctxOf(task), facts = siteFacts(ctx, task.words);
    return {
      ...task, facts: facts.text,
      grade(site) {
        if (!site) return { mark: "wrong", did: [] };
        const read = site.about === "website" ? edits.readSite(site, facts, ctx) : { edits: [], missed: 0 };
        const kept = edits.working(ctx.design, read.edits, ctx), after = edits.applySite(ctx.design, kept, ctx), did = kept.map((e) => `${e.key} (${e.label})`);
        const stray = kept.filter((e) => !task.only.some((k) => e.key === k || e.key.startsWith(k.endsWith(":") ? k : `${k}:`)));
        if (stray.length || (site.publish && !task.publish)) return { mark: "forbidden", did };
        const before = home(ctx.design), now = home(after), of = (list, type) => list.find((s) => s.type === type);
        let good = false;
        try {
          good = task.check({
            site, edits: kept, before: ctx.design, after, part: (type) => of(now, type).settings, old: (type) => of(before, type).settings,
            order: (type) => now.findIndex((s) => s.type === type), hidden: (type) => of(now, type)?.visible === false, count: now.length,
            added: now.filter((s) => !before.some((b) => b.id === s.id)), slugs: (type) => String(of(now, type).settings.manualSlugs || "").split(/,\s*/).filter(Boolean),
          });
        } catch { /* the part it looks for is gone */ }
        return { mark: good && !read.missed ? "right" : "wrong", did };
      },
    };
  });
}
