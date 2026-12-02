import { describe, expect, it } from "vitest";
import { getSectionMeta } from "../ThemeEditorExtensions";
import { applyStarter } from "./starterDesign";
import { THEME_LIBRARY } from "./themeLibrary";
import { ideaFor, starterIdeas } from "./starterIdeas";

const larder: any = THEME_LIBRARY.find((t: any) => t.id === "starter-larder");

describe("ideas from the starter", () => {
  it("offers the starter's own lines on a real shop, in the shop's name", () => {
    const design = { ...applyStarter({}, larder, getSectionMeta), copy: { siteName: "Oak & Rye" } };
    const ideas = starterIdeas(design)!;
    expect(ideas.starter).toBe("Larder");
    expect(ideas.look.catalogHeading).toBeTruthy();
    expect(ideaFor(ideas, "look", "catalogHeading", design.catalogHeading)).toBe(ideas.look.catalogHeading);
    expect(JSON.stringify(ideas)).not.toContain(larder.content.sampleBrand);
  });

  it("says nothing when the field already reads the idea, or for a look without a sample shop", () => {
    const ideas = starterIdeas(applyStarter({}, larder, getSectionMeta))!;
    expect(ideaFor(ideas, "look", "catalogHeading", ideas.look.catalogHeading)).toBeNull();
    expect(ideaFor(ideas, "look", "nothingHere", "x")).toBeNull();
    expect(starterIdeas({})).toBeNull();
  });
});
