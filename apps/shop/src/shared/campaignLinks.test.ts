import { describe, expect, it } from "vitest";
import { campaignLink, campaignPath, campaignSlug, campaignTarget } from "./campaignLinks";

describe("campaign link addresses", () => {
  it("come from the name and never repeat", () => {
    expect(campaignSlug("Winter market poster")).toBe("winter-market-poster");
    expect(campaignSlug("Marché d'été!")).toBe("marche-dete");
    expect(campaignSlug("市場")).toBe("link");
    expect(campaignSlug("Poster", ["poster", "poster-2"])).toBe("poster-3");
  });
  it("only ever lead inside the shop", () => {
    expect(campaignPath("/products/mug?size=big#photos")).toBe("/products/mug?size=big#photos");
    for (const bad of ["", "https://elsewhere.example/", "//elsewhere.example", "/\\elsewhere.example", "javascript:alert(1)", "/admin", "/admin/orders", "/go/another", "/a/../admin", 7]) expect(campaignPath(bad), String(bad)).toBe("");
  });
  it("keep what the page already asks for and add which link it was", () => {
    expect(campaignTarget({ slug: "paper", place: "other", path: "/collections/gifts?sort=new#top", discount: "" })).toBe("/collections/gifts?sort=new&utm_source=campaign_link&utm_medium=link&utm_campaign=paper#top");
  });
});

it("a saved link is read with anything unknown put right", () => {
  expect(campaignLink("Bad slug", {})).toBeNull();
  expect(campaignLink("a", { place: "moon", placeName: "Moon", opens: "product", path: "//x.example", discount: "no way", visits: -3, days: { "2026-12-01": 2, "a.b": 9 } }))
    .toEqual({ slug: "a", name: "a", place: "other", placeName: "Moon", opens: "home", path: "/", opensName: "", discount: "", createdAt: "", visits: 0, days: { "2026-12-01": 2 } });
});
