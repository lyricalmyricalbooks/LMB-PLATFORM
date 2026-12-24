import { describe, expect, it } from "vitest";
import { linkKeyFor, mergeWordStyle, wordStyleCss } from "./wordStyles";

describe("words an owner styled on their own", () => {
  it("draws nothing for a section without any, so every existing site looks the same", () => {
    expect(wordStyleCss("a", { title: "Hello", blocks: [{ id: "b", title: "One" }] })).toBe("");
    expect(wordStyleCss("a", { wordStyles: { title: {} } })).toBe("");
  });
  it("points at the section's own words and at one card's words, using the site's own colours", () => {
    const css = wordStyleCss("hero-1", { wordStyles: { title: { size: "L", color: "accent" } }, blocks: [{ id: "card-1", wordStyles: { text: { bold: true, italic: true } } }] });
    expect(css).toContain('data-fm-section="hero-1"');
    expect(css).toContain("var(--accent)");
    expect(css).toContain("card-1");
    expect(css).toMatch(/font-style:\s*italic/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });
  it("never lets a stored key or id break out of the rule", () => {
    const css = wordStyleCss('x"]{}body{display:none}', { wordStyles: { 'title"]{}*{color:red}': { bold: true } } });
    expect(css).not.toMatch(/body\{display|\*\{color:red/);
  });
  it("Normal size and a colour pressed again take the choice away", () => {
    const big = mergeWordStyle(undefined, "title", { size: "L", color: "soft" });
    expect(big).toEqual({ title: { size: "L", color: "soft" } });
    expect(mergeWordStyle(big, "title", { size: "M" })).toEqual({ title: { color: "soft" } });
    expect(mergeWordStyle(mergeWordStyle(big, "title", { size: "M" }), "title", { color: null })).toBeUndefined();
  });
  it("finds where a button's words lead", () => {
    expect(linkKeyFor("ctaText", ["title", "ctaText", "ctaUrl"])).toBe("ctaUrl");
    expect(linkKeyFor("title", ["title", "ctaText", "ctaUrl"])).toBeNull();
  });
  it("a size only for phones stays on phones, and Same takes it away", () => {
    const set = mergeWordStyle({ title: { size: "L" } }, "title", { phoneSize: "M" });
    expect(set).toEqual({ title: { size: "L", phoneSize: "M" } });
    const css = wordStyleCss("a", { wordStyles: set });
    expect(css).toContain("zoom:1.3!important");
    expect(css).toMatch(/@media \(max-width:767px\)\{[^@]*zoom:1!important\}\}/);
    expect(mergeWordStyle(set, "title", { phoneSize: null })).toEqual({ title: { size: "L" } });
  });
  it("the two biggest sizes stay readable on a phone until phones get a size of their own", () => {
    const huge = mergeWordStyle(undefined, "title", { size: "XXL" });
    expect(huge).toEqual({ title: { size: "XXL" } });
    expect(wordStyleCss("a", { wordStyles: huge })).toMatch(/zoom:2\.2!important.*@media \(max-width:767px\)\{[^@]*zoom:1\.3!important/);
    expect(wordStyleCss("a", { wordStyles: { title: { size: "XXL", phoneSize: "XS" } } })).toMatch(/@media[^@]*zoom:0\.65!important/);
    expect(wordStyleCss("a", { wordStyles: { title: { size: "L" } } })).not.toContain("@media");
    expect(mergeWordStyle(undefined, "title", { size: "9rem" })).toBeUndefined();
  });
});
