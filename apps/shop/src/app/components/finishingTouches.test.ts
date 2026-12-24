import { describe, expect, it } from "vitest";
import { canHang, EDGE_PATHS, EDGE_SHAPES, finishingCss, hasFramedPhoto } from "./finishingTouches";
import { sectionMotionCss } from "./sectionMotion";

const css = (s: any, type = "ImageWithTextSection") => finishingCss("a1", type, s);

describe("finishing touches", () => {
  it("adds nothing to a part that has none, so existing websites draw the same", () => {
    expect(css({})).toBe("");
    expect(css({ edgeShape: "nonsense", photoFrame: "nonsense", photoHang: "nonsense" })).toBe("");
  });
  it("cuts every shaped edge out of the part and gives the next part its room back", () => {
    for (const { value } of EDGE_SHAPES.filter(e => EDGE_PATHS[e.value])) {
      const out = css({ edgeShape: value });
      expect(out).toContain(EDGE_PATHS[value]);
      expect(out).toContain("#section-a1 + * [data-studio-spacing]{border-top:");
    }
    expect(css({ edgeShape: "line" })).not.toContain("mask");
  });
  it("shapes only photos that stand in a frame of their own", () => {
    expect(css({ photoFrame: "arch" })).toContain("border-radius:999px 999px 0 0");
    expect(css({ photoFrame: "arch", design: "edge" })).toBe("");
    expect(css({ photoFrame: "arch" }, "RichTextSection")).toBe("");
    expect(hasFramedPhoto("TeamSection", {})).toBe(true);
  });
  it("lets a photo hang over the next part on wider screens, never past the last part and never cut by an edge", () => {
    const out = css({ photoHang: "more" });
    expect(out).toContain("@media (min-width:768px)");
    expect(out).toContain("#section-a1:not(:last-child)");
    expect(css({ photoHang: "more", edgeShape: "wave" })).not.toContain("-120px");
    expect(canHang("ImageWithTextSection", { design: "cta" })).toBe(false);
  });
  it("moves a photo closer when pointed at, unless motion is off", () => {
    expect(sectionMotionCss("a1", { blockHover: "closer" })).toMatch(/prefers-reduced-motion: no-preference.*scale:1\.06/);
    expect(sectionMotionCss("a1", { blockHover: "closer" }, false)).toBe("");
  });
});
