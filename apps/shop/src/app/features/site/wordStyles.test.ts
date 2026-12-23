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
});
