// A setting another choice has taken over says so, and its way back really brings it back (quietSettings.ts).
import { describe, expect, it } from "vitest";
import { STYLE_GROUPS, needFor } from "./styleSchema";
import { quietSetting, QUIET_WAYS } from "./quietSettings";

const FIELDS = STYLE_GROUPS.flatMap(g => g.fields);
const DENIM = { pageGrid: true, contentWidthMode: "margins", productDetailsLayout: "sections", productImageLayout: "stack", pdpTitleSize: 44, pdpShowTag: false,
  mobileNavStyle: "icon", cartDrawerSide: "page", headerLayout: "split", transparentHeader: true, footerHeadingColor: "#d3dae6", page404: { pagePhotoPlace: "behind", pagePhotoUrl: "/lost.webp" } };

describe("settings another choice decides", () => {
  it("says so for every setting the Denim layout decides itself", () => {
    for (const key of ["fullWidth", "contentWidthMode", "contentSideMargin", "containerWidth", "catalogGridGap", "pdpShowDetailIcons", "showPdpPolicyTab", "pdpTabOrder1", "pdpTabOrder5",
      "pdpDetailsPlacement", "productTitleSize", "pdpShowCaption", "pdpTagStyle", "mobileNavTabSize", "cartDrawerWidth", "cartDrawerBackdropColor", "notFoundDesign", "navPlacement", "footerGroupHeadingsAccent", "logoColor"])
      expect(quietSetting(key, DENIM)?.say, key).toBeTruthy();
  });

  it("stays silent on a website that decides nothing itself", () => {
    const loud = FIELDS.filter(f => !["logoHeight", "risoGrain", "navLineMode", "navLinkActiveColor", "showRecentlyViewed"].includes(f.key) && quietSetting(f.key, {})).map(f => f.key);
    expect(loud).toEqual([]);
    expect(quietSetting("logoHeight", { logoUrl: "/logo.png" })).toBeNull();
  });

  it("each way back brings the setting back", () => {
    for (const f of FIELDS) {
      let design: any = { ...DENIM }, quiet = quietSetting(f.key, design);
      for (let i = 0; quiet?.way && i < 3; i++) { design = { ...design, [quiet.way.key]: quiet.way.value }; const next = quietSetting(f.key, design); expect(next?.id, f.key).not.toBe(quiet.id); quiet = next; }
      if (quietSetting(f.key, DENIM)?.way) expect(quiet, f.key).toBeNull();
    }
  });

  it("only writes real settings, with a value they offer", () => {
    for (const way of QUIET_WAYS) {
      const field: any = FIELDS.find(f => f.key === way.key);
      expect(field, way.key).toBeTruthy();
      if (field.kind === "select") expect(field.options.map((o: any) => o.value), way.key).toContain(way.value);
    }
  });

  it("says when a header placed by hand, a page of parts or a shop without smaller categories decides", () => {
    expect(quietSetting("navPlacement", { headerLayout: "own" })?.id).toBe("header-own");
    expect(quietSetting("pageTitleSize", { onPageOfParts: true })?.id).toBe("page-of-parts");
    expect(quietSetting("pageTitleSize", {})).toBeNull();
    expect(quietSetting("pageGrid", { onPageOfParts: true })).toBeNull();
    expect(quietSetting("navFlatSubcategories", { categories: [{ id: "a", name: "Coats" }] })?.id).toBe("no-inner-lists");
    expect(quietSetting("navFlatSubcategories", { categories: [{ id: "a" }, { id: "b", parentId: "a" }] })).toBeNull();
  });

  it("the footer line's thickness waits for the line", () => expect(needFor("footerAccentLineWidth")?.key).toBe("showFooterAccentLine"));
});
