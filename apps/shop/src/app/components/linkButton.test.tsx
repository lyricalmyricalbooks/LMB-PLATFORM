import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { ImageWithTextSection } from "./SectionComponents";

const link = (settings: any) => renderToStaticMarkup(<MemoryRouter><ImageWithTextSection settings={{ title: "A", ctaText: "See it", ctaUrl: "/a", ...settings }} /></MemoryRouter>).match(/<a [^>]*>(?=<span data-theme-field="ctaText")/g)!.join();
it("a plain link stays a link until a colour or an outline is picked, then it is a button tall enough to tap", () => {
  const LAYOUT = { design: "wide", linkStyle: "" };
  expect(link(LAYOUT)).not.toContain("min-height");
  for (const pick of [{ btnBg: "#112233" }, { btnStyle: "outline" }, { btnStyle: "solid" }]) expect(link({ ...LAYOUT, ...pick })).toContain("min-height:48px");
  expect(link({ design: "quote", btnMagnetic: true })).toContain("display:inline-flex");
});
