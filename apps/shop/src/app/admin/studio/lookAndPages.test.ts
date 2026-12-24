import { describe, expect, it } from "vitest";
import { allPages } from "./allPages";
import { previewPath } from "./previewPaths";
import { contrastRatio } from "../../features/site/colorSchemes";
import { applyButton, logoLooks, looksFor } from "./looks";
import { stylesFor, withStyle } from "./starterStyles";
import { applyLook } from "./themeSwitch";
import { libraryLook } from "../lookGallery";
import { applyPairing, SITE_FONTS } from "./siteStyles";

describe("previewPath", () => {
  const ctx = { productSlug: "mug", collectionSlug: "cups", sharedPageSlug: "gone", pages: [{ slug: "draft", status: "draft" }, { slug: "about", status: "published" }] };
  it("knows where each page is", () => {
    expect(previewPath({ id: "heroPage" }, ctx)).toBe("/");
    expect(previewPath({ id: "storefront" }, ctx)).toBe("/?catalog=true");
    expect(previewPath({ id: "productPage" }, ctx)).toMatch(/\/mug\?template=default$/);
    expect(previewPath({ id: "collectionPage" }, ctx)).toBe("/collections/cups?template=default");
    expect(previewPath({ id: "page:about", pageSlug: "about" }, ctx)).toBe("/page/about");
    expect(previewPath({ id: "page" }, ctx)).toBe("/page/about");
  });
});

describe("allPages", () => {
  const templates = [{ id: "heroPage", label: "Home" }, { id: "productPage", label: "Product" }, { id: "page", label: "Custom pages" }, { id: "page:about", label: "About", pageSlug: "about" }, { id: "page:terms", label: "Terms", pageSlug: "terms" }, { id: "trackingPage", label: "Order tracking" }];
  const options = templates.map(t => ({ id: `t:${t.id}`, label: t.label, group: "Pages", templateId: t.id })) as any;
  const pages = [{ slug: "about", title: "About us", status: "published", showInNav: true }, { slug: "terms", title: "Terms", status: "draft" }];
  const board = (draft: any, live: any = { heroPage: { sections: [] } }) => allPages({ templates, options, pages, draft, live });
  const status = (groups: ReturnType<typeof board>, id: string) => groups.flatMap(g => g.cards).find(c => c.id === id)?.status;

  it("groups pages by where a shopper meets them, and leaves the shared page layout out", () => {
    expect(board({ heroPage: { sections: [] } }).map(g => [g.id, g.cards.map(c => c.label)])).toEqual([
      ["menu", ["Home", "About us"]], ["product", ["Product"]], ["pages", ["Terms"]], ["other", ["Order tracking"]],
    ]);
  });
  it("tells a page's own changes from a new look on all of them", () => {
    const own = board({ heroPage: { sections: [{ id: "a", type: "HeroSection" }] } });
    expect([status(own, "heroPage"), status(own, "productPage"), status(own, "page:terms")]).toEqual(["changed", "live", "hidden"]);
    const look = board({ heroPage: { sections: [] }, primaryColor: "#123456" });
    expect([status(look, "heroPage"), status(look, "productPage")]).toEqual(["look", "look"]);
  });
});

describe("looksFor", () => {
  it("offers a starter's own colour versions and marks the one it wears", () => {
    const id = "starter-gallery", styles = stylesFor(id), starter = libraryLook(id)!;
    const worn = applyLook({}, withStyle(starter, styles[1].id));
    const { looks, current } = looksFor(worn, styles);
    expect(looks.map(l => l.id)).toEqual(styles.map(s => s.id));
    expect(current).toBe(styles[1].id);
    expect(looksFor(looks[0].apply!(worn), styles).current).toBe(styles[0].id);
  });
  it("shows a look the owner made first, as theirs, and it can't be pressed", () => {
    const { looks, current } = looksFor({ backgroundColor: "#010203", textColor: "#fefefe", primaryColor: "#ff00aa", headingFont: "Inter" });
    expect([current, looks[0].id, looks[0].apply]).toEqual(["yours", "yours", undefined]);
    expect(looks).toHaveLength(9);
  });
  it("every ready look is worn exactly after one click, with a different lettering each", () => {
    const { looks } = looksFor({});
    for (const l of looks) expect(looksFor(l.apply!({}), []).current).toBe(l.id);
    expect(new Set(looks.map(l => l.font)).size).toBe(looks.length);
    expect(looks.every(l => SITE_FONTS.some(f => f.heading === l.font))).toBe(true);
  });
});

describe("whole looks and logo colours", () => {
  const logo = ["#c2410c", "#111111"];
  it("each ready look brings a button, readable when it is only an outline", () => {
    for (const l of looksFor({}).looks) {
      const worn = l.apply!({ buttonRadius: 7 });
      expect([worn.buttonStyle, worn.buttonRadius, worn.buttonUppercase]).toEqual([l.button!.style, l.button!.radius, l.button!.capitals]);
      expect(contrastRatio(worn.buttonColor, worn.buttonStyle === "solid" ? worn.buttonTextColor : worn.backgroundColor)!, l.id).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("a look with its button changed since is the owner's own", () => {
    const worn = looksFor({}).looks[0].apply!({});
    expect(looksFor(applyButton(worn, { radius: 12 })).current).toBe("yours");
  });
  it("takes colours from the logo and leaves the letters and buttons alone", () => {
    const design = { headingFont: "Lora", bodyFont: "Inter", buttonStyle: "outline", buttonRadius: 4 };
    const { looks } = logoLooks(design, logo);
    expect(looks.map(l => l.id)).toEqual(["logo-light", "logo-dark", "logo-bold"]);
    for (const l of looks) {
      const worn = l.apply!(design);
      expect([worn.headingFont, worn.bodyFont, worn.buttonStyle, worn.buttonRadius]).toEqual(["Lora", "Inter", "outline", 4]);
      expect(contrastRatio(worn.buttonColor, worn.backgroundColor)!, l.id).toBeGreaterThanOrEqual(4.5);
      expect(logoLooks(worn, logo).current).toBe(l.id);
    }
    expect(logoLooks(design, ["#111111", "#888888"]).looks).toEqual([]);
  });
  it("a font pair reaches the reading text of a website whose look names one font for everything", () => {
    expect(applyPairing({ font: "Archivo" }, SITE_FONTS[0]).font).toBe(SITE_FONTS[0].body);
  });
});
