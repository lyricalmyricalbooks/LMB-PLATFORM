import { describe, expect, it } from "vitest";
import { placeColours, firstPhoto, lookEverywhere, pageAround, pageLayoutNow, pageLookNow, PAGE_PARTS, pagePartOf, pageSwitches, writePlaceColours, writePage } from "./pagePart";
import { PAGE_TEMPLATES } from "../ThemeEditorExtensions";
import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import { pageKind, pagePhoto, pageScheme, pageSchemeCss, showsTopPhoto, withPageColours } from "../../features/site/pageLook";
import { resolveSurfaceDesign } from "../../features/site/surfaceDesign";
import { journalList, journalPostLook } from "../../features/site/journalStyle";
import { samplePosts } from "../../features/site/journalPreview";
import { previewPath } from "./previewPaths";
import { elementScheme, schemeCss } from "../../features/site/colorSchemes";

const yours = { background: "#ffeedd", text: "#221100", button: "#aa3300" };

describe("the panel of a built-in page", () => {
  it("names pages and parts that exist", () => {
    for (const [id, spec] of Object.entries(PAGE_PARTS)) {
      expect(PAGE_TEMPLATES.some(t => t.id === id), id).toBe(true);
      if (spec.regions) expect(REGION_GROUPS.some(g => g.id === spec.regions), spec.regions).toBe(true);
      for (const main of spec.main || []) expect(REGION_GROUPS.some(g => g.regions.some(r => r.id === main)), main).toBe(true);
    }
  });
  it("opens for the page and its main part, and points smaller parts to it", () => {
    expect(pagePartOf("trackingPage", { label: "Order tracking page" })?.title).toBe("Order tracking page");
    expect(pagePartOf("trackingPage", { label: "Order lookup form", region: "trackingForm" })?.title).toBe("Order tracking page");
    expect(pagePartOf("trackingPage", { label: "Help line", region: "trackingHelp" })).toBeNull();
    expect(pageAround("trackingPage", { region: "trackingHelp" })?.title).toBe("Order tracking page");
    expect(pagePartOf("heroPage", { label: "Order tracking page" })).toBeNull();
  });
  it("keeps every layout choice on its own page and goes back to nothing set", () => {
    const right = PAGE_PARTS.accountPage.layouts!.find(l => l.id === "right")!, plain = PAGE_PARTS.accountPage.layouts![0];
    const d = writePage({ accentColor: "#f00" }, "accountPage", { ...right.set, pagePhotoUrl: "/a.jpg" });
    expect(d.pagePhotoPlace).toBeUndefined();
    expect(pageLayoutNow(d.accountPage, PAGE_PARTS.accountPage)).toBe("right");
    expect(pagePhoto(resolveSurfaceDesign(d, "/account"))).toMatchObject({ place: "right", url: "/a.jpg" });
    expect(pagePhoto(resolveSurfaceDesign(d, "/track"))).toBeNull();
    const back = writePage(d, "accountPage", plain.set);
    expect(pageLayoutNow(back.accountPage, PAGE_PARTS.accountPage)).toBe("");
    // The photo is remembered for the next try, and not drawn.
    expect(back.accountPage.pagePhotoUrl).toBe("/a.jpg");
    expect(pagePhoto(resolveSurfaceDesign(back, "/account"))).toBeNull();
  });
  it("reads the missing page's large title and its photo", () => {
    expect(pageLayoutNow({ notFoundDesign: "large" }, PAGE_PARTS.page404)).toBe("large");
    expect(pageLayoutNow({ notFoundDesign: "large", pagePhotoPlace: "left", pagePhotoUrl: "/a.jpg" }, PAGE_PARTS.page404)).toBe("left");
  });
  it("gives one page its own look, then every page like it", () => {
    const d = { utilityPagesDesign: "quiet", accountPage: { pageLook: "soft" }, wishlistPage: { pageLook: "lines" } };
    expect(pageLookNow(d.accountPage, d)).toBe("soft");
    expect(pageKind(resolveSurfaceDesign(d, "/account"))).toBe("soft");
    expect(pageKind(resolveSurfaceDesign(d, "/wishlist"))).toBe("");
    expect(pageKind(resolveSurfaceDesign(d, "/track"))).toBe("quiet");
    const all = lookEverywhere(d, "soft");
    expect(all.utilityPagesDesign).toBe("soft");
    expect([all.accountPage.pageLook, all.wishlistPage.pageLook]).toEqual([undefined, undefined]);
  });
  it("lists what can be hidden: what is on the page and what already is hidden", () => {
    const rows = pageSwitches(PAGE_PARTS.trackingPage, new Set(["trackingHelp", "trackingForm"]), id => id !== "trackingGlow");
    expect(rows.map(r => [r.id, r.on])).toEqual([["trackingHelp", true], ["trackingGlow", false]]);
  });
  it("starts a photo layout with a photo the shop already has", () => {
    expect(firstPhoto({ heroPage: { sections: [{ settings: { imageUrl: "/home.jpg" } }] } }, [{ coverImage: "/p.jpg" }])).toBe("/home.jpg");
    expect(firstPhoto({}, [{ title: "x" }, { coverImage: "https://a.example/p.jpg" }])).toBe("https://a.example/p.jpg");
    expect(firstPhoto({})).toBe("");
  });
});

describe("the blog and the pages an owner writes", () => {
  it("offers the list and each post, and names a key for every choice", () => {
    const blog = pagePartOf("journalPage", { label: "Blog page" })!;
    expect(blog.choices!.map(c => [c.key, c.shows])).toEqual([["pageJournalList", "list"], ["pageJournalPost", "post"]]);
    expect(journalList({ pageJournalList: "lead" })).toBe("lead");
    expect(journalPostLook({ pageJournalPost: "gone" })).toBe("");
    for (const c of blog.choices!) for (const o of c.options) expect((c.shows === "list" ? journalList : journalPostLook)({ [c.key]: o.id })).toBe(o.id);
  });
  it("shows the newest post while posts are being designed", () => {
    expect(previewPath({ id: "journalPage" }, { pages: [] })).toBe("/journal");
    expect(previewPath({ id: "journalPage" }, { pages: [], blogPost: true })).toMatch(/^\/journal\/./);
  });
  it("gives one written page a layout, reads it back, and clears it", () => {
    const spec = pagePartOf("page:about", { label: "Page" })!;
    expect(spec.own).toBe(true);
    for (const layout of spec.layouts!) {
      const d = writePage({ pageAlign: "left" }, "page:about", { ...layout.set, pagePhotoUrl: "/a.jpg" });
      expect(d.pageAlign).toBe("left");
      expect(pageLayoutNow(resolveSurfaceDesign(d, "/page/about"), spec), layout.label).toBe(layout.id);
    }
  });
  it("leaves a photo beside the words to the part that holds them", () => {
    expect(pagePartOf("page:about", { label: "Page" }, true)!.layouts!.map(l => l.id)).toEqual(["", "centred", "large", "top"]);
    expect(pagePartOf("page:about", { label: "Footer" })).toBeNull();
  });
  it("draws sample posts with the shop's own photos", () => {
    expect(samplePosts([{ photos: [{ url: "/mug.jpg" }] }])[0].coverImage).toBe("/mug.jpg");
    expect(samplePosts([], { heroPage: { sections: [{ settings: { imageUrl: "/home.jpg" } }] } })[0].coverImage).toBe("/home.jpg");
    expect(samplePosts()[0].coverImage).toBeUndefined();
  });
});

describe("a page's own colours", () => {
  it("draws nothing unless picked, and reaches only that page", () => {
    expect(pageSchemeCss({})).toBe("");
    const d = { trackingPage: { pageSchemeId: "scheme-yours", pageOwnColours: yours } };
    expect(pageSchemeCss(resolveSurfaceDesign(d, "/track"))).toContain("--bg-color:#ffeedd");
    expect(pageSchemeCss(resolveSurfaceDesign(d, "/account"))).toBe("");
    expect(pageScheme({ pageSchemeId: "gone" })).toBeNull();
  });
  it("become the design's own on checkout", () => {
    const plain = { backgroundColor: "#000" };
    expect(withPageColours(plain)).toBe(plain);
    expect(resolveSurfaceDesign({ backgroundColor: "#000", cartPage: { pageSchemeId: "scheme-yours", pageOwnColours: yours, checkoutBgColor: "#123456" } }, "/checkout"))
      .toMatchObject({ backgroundColor: "#ffeedd", textColor: "#221100", checkoutBgColor: "#ffeedd" });
  });
  it("keeps the bag, links and journal on the shop's look, not the missing page's", () => {
    const d = { page404: { pageSchemeId: "scheme-yours", pageOwnColours: yours } };
    for (const path of ["/cart", "/fr/cart", "/links", "/journal"]) expect(resolveSurfaceDesign(d, path)).toBe(d);
    expect(resolveSurfaceDesign(d, "/nope").pageSchemeId).toBe("scheme-yours");
  });
  it("hides a photo above a list once something on it is open", () => {
    expect(showsTopPhoto("?preview=true&utm_source=x")).toBe(true);
    expect(showsTopPhoto("?event=1")).toBe(false);
  });
});

describe("the header's and the footer's colours", () => {
  it("come from the same tiles, and what is picked shows at once", () => {
    const seen = { transparentHeader: true, headerOnPhoto: "light", headerColor: "#111" };
    const d = writePlaceColours(seen, "header", { colorSchemeId: "scheme-yours", ownColours: yours, headingColor: undefined });
    expect(placeColours(d, "header")).toMatchObject({ colorSchemeId: "scheme-yours", headingColor: undefined });
    expect(d.transparentHeader).toBe(false);
    expect(d.headerOnPhoto).toBe("");
    expect(elementScheme(writePlaceColours({}, "footer", { colorSchemeId: "scheme-yours", ownColours: yours }), "footer")?.text).toBe("#221100");
  });
});

describe("the bag's colours", () => {
  it("can be its own, and go back to the page's", () => {
    const d = writePlaceColours({ cartDrawerBg: "#111" }, "cartDrawer", { colorSchemeId: "scheme-yours", ownColours: yours, bgColor: undefined });
    expect(placeColours(d, "cartDrawer")).toMatchObject({ colorSchemeId: "scheme-yours", ownColours: yours, bgColor: undefined });
    expect(elementScheme(d, "cartDrawer")?.background).toBe("#ffeedd");
    expect(schemeCss(d)).toContain(".fm-bag[data-fm-store]{--bg-color:#ffeedd");
    expect(schemeCss(writePlaceColours(d, "cartDrawer", { colorSchemeId: undefined }))).not.toContain(".fm-bag");
  });
});
