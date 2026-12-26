// What is picked last always shows: the other choice for the same thing steps aside (lastPick.ts).
import { describe, expect, it } from "vitest";
import { lastPickShows } from "./lastPick";

describe("what you pick last shows", () => {
  it("a header colour takes over from the header's scheme and from a see-through header", () => {
    const after = lastPickShows({ headerBg: "#fff", transparentHeader: true, headerOnPhoto: "light", elementSchemes: { header: "scheme-accent", footer: "scheme-dark" } }, "headerBg", "#fff");
    expect(after.elementSchemes.header).toBeUndefined();
    expect(after.elementSchemes.footer).toBe("scheme-dark");
    expect(after.transparentHeader).toBe(false);
    expect(after.headerOnPhoto).toBe("");
  });
  it("a checkout colour takes over from the page's own scheme", () =>
    expect(lastPickShows({ cartPage: { pageSchemeId: "scheme-accent" } }, "checkoutBgColor", "#eee").cartPage?.pageSchemeId).toBeUndefined());
  it("clearing a colour brings nothing else along, and an untouched website gains no settings", () => {
    const design = { elementSchemes: { header: "scheme-accent" } };
    expect(lastPickShows(design, "headerBg", "")).toBe(design);
    const plain = { headerBg: "#fff" };
    expect(lastPickShows(plain, "headerBg", "#fff")).toBe(plain);
  });
  it("the button style reaches every button from the first pick", () => {
    expect(lastPickShows({ buttonStyle: "outline" }, "buttonStyle", "outline").buttonStyleEverywhere).toBe(true);
    expect(lastPickShows({}, "buttonUppercase", false).buttonUppercaseEverywhere).toBe(true);
    expect(lastPickShows({}, "buttonShadow", true).buttonShadowEverywhere).toBe(true);
  });
});
