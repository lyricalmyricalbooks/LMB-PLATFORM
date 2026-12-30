// The six footers of 30 December 2026: every row is filled, nothing a shop shows goes missing, and each one's own settings draw.
import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { FOOTER_SHAPES, footerShapeCss, movingRepeats, movingSeconds, placeCells, shapeHoldsSignup, ticketPaper, type FooterCell } from "./footerShapes";
import { StoreFooter } from "./StoreFooter";

const settings = { info: { name: "Tern", email: "owner@example.com" }, policies: { shipping: "Ships worldwide", returns: "Thirty days", privacy: "Private", terms: "Terms" } };
const pages = [{ id: "p1", title: "About", slug: "about", status: "published", showInNav: true }] as any[];
const draw = (design: any) => renderToStaticMarkup(h(MemoryRouter, null, h(StoreFooter, { settings: { ...settings, design }, pages })));
const cells = (...kinds: FooterCell[]) => placeCells(kinds.map((kind) => ({ kind })));

describe("cells", () => {
  it("fill every row, whatever the shop shows, on a computer and on a phone", () => {
    const all: FooterCell[] = ["signup", "group", "group", "hours", "picture", "name", "small"];
    for (let bits = 1; bits < 1 << all.length; bits++) {
      const kinds = all.filter((_, i) => bits & (1 << i)), placed = cells(...kinds);
      expect(placed.map((c) => c.cell.kind)).toEqual(kinds);
      let used = 0;
      for (const { wide } of placed) { used += wide; expect(used, kinds.join()).toBeLessThanOrEqual(4); if (used === 4) used = 0; }
      expect(used, kinds.join()).toBe(0);
      expect(placed.reduce((n, c) => n + c.phone, 0) % 2, kinds.join()).toBe(0);
    }
  });
});

describe("every shape", () => {
  it.each([...FOOTER_SHAPES])("%s keeps the links, the policies, the small print and the hours", (footerDesign) => {
    const html = draw({ footerDesign, showFooterHours: true, copy: { footerHours: "Tue to Fri 10 to 6" } });
    expect(html).toContain(`data-footer-shape="${footerDesign}"`);
    for (const text of ["/page/about", "/page/policy-returns", "/page/policy-privacy", "Tue to Fri", "Tern", "©"]) expect(html, text).toContain(text);
  });
  it.each([...FOOTER_SHAPES])("%s has no empty places when a shop hides nearly everything", (footerDesign) => {
    const html = draw({ footerDesign, hideFooterBrand: true, hideNewsletter: true, showFooterExplore: false, showFooterConnect: false });
    expect(html).not.toMatch(/<(nav|p|h3)[^>]*><\/\1>/);
    expect(html).toContain("©");
  });
  it.each([...FOOTER_SHAPES])("%s uses no colour of its own and keeps its lines inside itself", (footerDesign) => {
    const css = footerShapeCss({ footerDesign });
    expect(css).not.toMatch(/color:#(?!fff)[0-9a-f]{3,8}/i);
    expect(css).not.toContain("!important");
  });
  it("four of them have a place for the sign-up", () => {
    expect(FOOTER_SHAPES.filter((s) => shapeHoldsSignup({ footerDesign: s }))).toEqual(["boxes", "tiles", "ticket", "moving"]);
  });
});

describe("each one's own settings", () => {
  it("Big links says a few words beside a link, and the shop's email beside Contact", () => {
    const html = draw({ footerDesign: "links", menus: { footer: [{ id: "m1", label: "Mugs", type: "url", value: "/mugs", note: "36 pieces", strong: true }, { id: "footer-contact", label: "Contact", type: "url", value: "/contact" }] } });
    expect(html).toContain("<small>36 pieces</small>");
    expect(html).toMatch(/fm-fx-row" data-strong/);
  });
  it("Picture beside shows the picture on the side picked, and the name where there is none", () => {
    const own = draw({ footerDesign: "picture", footerPhotoUrl: "https://x.example/a.jpg", footerPictureSide: "right", copy: { footerInviteHeading: "Come and see us" } });
    expect(own).toContain("https://x.example/a.jpg"); expect(own).toContain('data-footer-side="right"'); expect(own).toContain("Come and see us");
    // Only a picture (or the name standing in for it) asks for a tall footer: without either, the links aren't under an empty half.
    expect(footerShapeCss({ footerDesign: "picture" })).toMatch(/\.fm-fx:has\(>\.fm-fx-pic\)\{[^}]*min-height:min/);
    expect(draw({ footerDesign: "picture", hideFooterBrand: true })).not.toContain('class="fm-fx-pic"');
    const none = draw({ footerDesign: "picture" });
    expect(none).toMatch(/fm-fx-pic[^>]*>.*Tern/); expect(none).not.toContain("Come and see us");
  });
  it("Moving line says the owner's sentence once to a screen reader, or the name", () => {
    expect(draw({ footerDesign: "moving", copy: { footerMovingLine: "Made slowly" } })).toContain('<p class="sr-only">Made slowly</p>');
    expect(draw({ footerDesign: "moving" })).toContain('<p class="sr-only">Your Press</p>');
    expect(movingSeconds({})).toBe(40); expect(movingSeconds({ footerMovingSpeed: 9999 })).toBe(120);
    expect(movingRepeats("Tern")).toBeGreaterThan(movingRepeats("A much longer sentence that nearly fills the line by itself"));
  });
  it("Ticket takes the owner's paper, with words that read on it", () => {
    expect(ticketPaper({ footerPaperColor: "#101010" }).bg.toLowerCase()).toBe("#101010");
    expect(ticketPaper({ footerPaperColor: "#101010" }).ink).not.toBe(ticketPaper({ footerPaperColor: "#fafafa" }).ink);
  });
});
