import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_LIBRARY } from "../themeLibrary";
import { contrast, makeStarter, makeStarters, pickFrame, recipeProblems, type Recipe } from "./starterMaker";
import { RECIPES } from "./recipes";
import { STARTER_PAGES } from "../starterPages";

const finished = (THEME_LIBRARY as any[]).filter((t) => t.content?.sampleBrand && !RECIPES.some((r) => r.id === t.id));
const good = RECIPES[0];

describe("the starter maker", () => {
  it.each(RECIPES.map((r) => [r.name, r] as const))("%s passes the maker's own checks", (_name, recipe) => {
    expect(recipeProblems(recipe)).toEqual([]);
  });

  it("puts every recipe in the library, and makes the same starter each time", () => {
    for (const r of RECIPES) expect((THEME_LIBRARY as any[]).some((t) => t.id === r.id), r.id).toBe(true);
    expect(makeStarters(RECIPES, finished)).toEqual(makeStarters(RECIPES, finished));
  });

  it("stops a recipe with faint words, too few products or categories, or a picture nobody described", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
    const bad: Recipe = {
      ...good, colours: { ...good.colours, muted: "#c9cdd0" }, products: good.products.filter((p) => p.category === "Brushes"),
      pages: { heroPage: [{ type: "ImageWithTextSection", settings: { title: "Hi", imageUrl: "/x.jpg" } }] },
    };
    const problems = recipeProblems(bad).join("\n");
    expect(problems).toMatch(/quiet words on the page are too faint/);
    expect(problems).toMatch(/3 products, needs at least 12/);
    expect(problems).toMatch(/1 categories, needs at least 4/);
    expect(problems).toMatch(/no sold-out product/);
    expect(problems).toMatch(/\/x\.jpg has no description/);
    expect(() => makeStarter(bad, finished)).toThrow(/too faint/);
  });

  it("never repeats another starter's frame: with only a taken mix to choose from, it says so", () => {
    const taken = (THEME_LIBRARY as any[]).find((t) => t.id === "aurel-editorial");
    const g = taken.global;
    const copy: Recipe = {
      ...good, fonts: { ...good.fonts, heading: g.headingFont, body: g.bodyFont }, colours: { ...good.colours, paper: g.backgroundColor },
      frame: { header: [g.headerLayout || ""], product: [g.pdpLayout || ""], card: [g.cardDesign || ""], shop: [g.shopPageLayout || ""], footer: [g.footerDesign || ""], bag: [g.cartDrawerSide || "right"] },
    };
    expect(() => pickFrame(copy, [taken])).toThrow(/no mix of parts is different enough/);
  });

  it("has every picture its recipes name", () => {
    for (const r of RECIPES) for (const [, file] of JSON.stringify(r).matchAll(/"(\/starters\/[^"]+)"/g)) {
      expect(existsSync(join(__dirname, "../../../../../public", file)), file).toBe(true);
    }
  });

  it("uses the see-through drawing wherever a folder has one, so no square shows in another colour", () => {
    const pub = join(__dirname, "../../../../../public");
    for (const [, folder, name] of JSON.stringify([RECIPES, STARTER_PAGES]).matchAll(/"\/starters\/([\w-]+)\/([\w-]+)\.jpg"/g)) {
      expect(existsSync(join(pub, "starters", folder, "clear", `${name}.webp`)), `${folder}/${name}.jpg`).toBe(false);
    }
  });
});
