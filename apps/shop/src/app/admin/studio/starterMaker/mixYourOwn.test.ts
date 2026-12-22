import { describe, expect, it } from "vitest";
import { getSections, setSections } from "../studioModel";
import { getSectionMeta } from "../../ThemeEditorExtensions";
import { applyStarter, starterForShop } from "../starterDesign";
import { starterPhotos } from "../starterPhotos";
import { themeProblems } from "../themeCheck";
import { themedDesign } from "../themeLook";
import { pairProblems, themeColourPairs } from "../themeReadability";
import { withStyle } from "../starterStyles";
import { libraryLook } from "../../lookGallery";
import { wordsFor } from "../../../../shared/shopSells";
import { colourProblems } from "./starterMaker";
import { FEELS, FIRST_ANSWERS, MATTERS, MIX_COLOURS, MIX_ID, MIX_SETS, mixThree, type Mix, type MixAnswers } from "./mixYourOwn";

const book = (n: number, category = n % 2 ? "Cups" : "Bowls") => ({ id: `p${n}`, title: `Pot ${n}`, categories: [category], photos: [{ url: `https://cdn.example/p${n}.jpg`, alt: `Pot number ${n}` }] });
const shelf = (n: number) => Array.from({ length: n }, (_, i) => book(i + 1));
const answers = (over: Partial<MixAnswers> = {}): MixAnswers => ({ ...FIRST_ANSWERS, ...over });
const home = (m: Mix) => m.theme.content.sections.heroPage as any[];
const placed = (m: Mix, before: any = {}, kind: any = "products") =>
  getSections(applyStarter(before, starterForShop(m.theme, kind), getSectionMeta as any, wordsFor("other"), starterPhotos("other")), { kind: "template", id: "heroPage" }) as any[];
const all: MixAnswers["matters"] = MATTERS.map((m) => m.id);

describe("Mix your own", () => {
  it.each(MIX_COLOURS.map((c) => [c.name, c.colours] as const))("%s: every word reads on its colour", (name, colours) => {
    expect(colourProblems(name, colours)).toEqual([]);
  });

  it("every word stays readable whatever website the shop had before: its name, menu, prices and bag too", () => {
    const before = [{}, themedDesign(withStyle(libraryLook("aurel-editorial"), "night")), themedDesign(libraryLook("juniper-slow-season")),
      { navLinkColor: "#111111", productTitleColor: "#f5f5f5", productPriceColor: "#111111", logoColor: "#111111" }];
    for (const design of before) for (const c of MIX_COLOURS) for (const feel of FEELS) for (const m of mixThree(answers({ colour: c.id, feel: feel.id }), { name: "Fern", books: shelf(8) })) {
      const after = applyStarter(design, m.theme, getSectionMeta as any);
      expect(pairProblems(themeColourPairs(after), `${c.name} ${m.name}`)).toEqual([]);
      expect(after.logoColor).toBe(c.colours.ink);
    }
  });

  it("every website it can make uses only settings and sections Studio has", () => {
    for (const feel of FEELS) for (let set = 0; set < MIX_SETS; set++) for (const books of [shelf(12), shelf(2), []]) {
      for (const m of mixThree(answers({ feel: feel.id, matters: all, other: "Our workshop" }), { name: "Fern", books }, set)) {
        for (const kind of ["products", "services", "both"]) expect(themeProblems(starterForShop(m.theme, kind)), `${feel.id} ${m.id} ${kind}`).toEqual([]);
      }
    }
  });

  it("shows three that differ in their opening and their frame, every time", () => {
    for (const books of [shelf(12), shelf(3), []]) for (let set = 0; set < MIX_SETS; set++) {
      const three = mixThree(answers(), { name: "Fern", books }, set);
      expect(new Set(three.map((m) => m.name)).size).toBe(3);
      expect(new Set(three.map((m) => `${m.theme.global.headerLayout}|${m.theme.global.pdpLayout}|${m.theme.global.footerDesign}`)).size).toBe(3);
    }
  });

  it("Show me three more never repeats a website within its sets", () => {
    const seen = new Set<string>();
    for (let set = 0; set < MIX_SETS; set++) for (const m of mixThree(answers(), { name: "Fern", books: shelf(12) }, set)) seen.add(`${m.name}|${m.theme.global.headerLayout}|${m.theme.global.pdpLayout}`);
    expect(seen.size).toBe(MIX_SETS * 3);
  });

  it("the same answers make the same websites", () => {
    const shop = { name: "Fern", books: shelf(5) };
    expect(mixThree(answers(), shop, 2)).toEqual(mixThree(answers(), shop, 2));
    expect(mixThree(answers(), shop)[0].theme.id).toBe(MIX_ID);
  });

  it("only offers four photos to a shop that has four, and fills product rows to the end", () => {
    const names = (n: number) => [0, 1, 2, 3, 4, 5].flatMap((s) => mixThree(answers(), { name: "Fern", books: shelf(n) }, s).map((m) => m.name));
    expect(names(3)).not.toContain("Four photos");
    expect(names(4)).toContain("Four photos");
    for (const n of [3, 4, 6, 7, 12]) for (const m of mixThree(answers(), { name: "Fern", books: shelf(n) })) {
      const row = home(m).find((s) => s.type === "ProductShowcaseGridSection").settings;
      expect(row.productLimit % row.columnsDesktop, `${n} products`).toBe(0);
      expect(row.productLimit, `${n} products`).toBeLessThanOrEqual(Math.max(n, 3));
    }
  });

  it("puts on the home page what matters, and nothing else", () => {
    const [m] = mixThree(answers({ matters: ["questions"] }), { name: "Fern", books: shelf(8) });
    expect(home(m).slice(1).map((s) => s.type)).toEqual(["FAQSection"]);
    // One category is no choice, so the row stays out.
    const [one] = mixThree(answers({ matters: ["categories"] }), { name: "Fern", books: [book(1, "Cups"), book(2, "Cups")] });
    expect(home(one)).toHaveLength(1);
    // Something else keeps the owner's words as words, never as page code.
    const [other] = mixThree(answers({ matters: ["other"], other: "Map <b>& hours</b>" }), { name: "Fern", books: [] });
    expect(home(other)[1].settings.html).toContain("Map &lt;b&gt;&amp; hours&lt;/b&gt;");
    expect(home(mixThree(answers({ matters: ["other"], other: "  " }), { name: "Fern", books: [] })[0])).toHaveLength(1);
  });

  it("keeps the headline, story and questions the owner wrote, and never calls them samples", () => {
    const design = setSections({}, { kind: "template", id: "heroPage" }, [
      { id: "a", type: "SplitOpeningSection", visible: true, settings: { title: "Pots from the river", body: "Made slowly.", imageUrl: "https://cdn.example/me.jpg", imageAlt: "Me at the wheel" } },
      { id: "b", type: "ImageWithTextSection", visible: true, settings: { title: "How we fire", body: "Wood, two days." } },
      { id: "c", type: "FAQSection", visible: true, settings: { title: "Good to know", items: [{ question: "Dishwasher?", answer: "Yes." }] } },
      { id: "d", type: "RichTextSection", visible: true, sample: true, settings: { html: "ours" } },
    ] as any);
    for (const m of mixThree(answers({ matters: ["story", "questions"] }), { name: "Fern", design, books: shelf(6) })) {
      const [top, story, faq] = home(m);
      expect(top).toMatchObject({ own: true, settings: { title: "Pots from the river", body: "Made slowly." } });
      expect(story).toMatchObject({ own: true, settings: { title: "How we fire", body: "Wood, two days." } });
      expect(faq).toMatchObject({ own: true, settings: { title: "Good to know", items: [{ question: "Dishwasher?", answer: "Yes." }] } });
      expect(placed(m).filter((s) => s.sample).map((s) => s.type)).toEqual([]);
    }
  });

  it("every photo from the shop has a description, and a book shop's covers are never stretched wide", () => {
    for (const m of mixThree(answers(), { name: "Fern", books: shelf(8) })) for (const s of placed(m)) {
      if (s.settings?.imageUrl) expect(s.settings.imageAlt, `${m.name} ${s.type}`).toBeTruthy();
    }
    const wide = [0, 1].flatMap((set) => mixThree(answers(), { name: "Fern Books", books: shelf(8), covers: true }, set)).filter((m) => ["Big photo", "Words on a card", "Photo on top"].includes(m.name));
    expect(wide).toHaveLength(3);
    for (const m of wide) { expect(m.ours).toBe(true); expect(home(m)[0].settings.imageUrl).toBe(""); }
  });
});
