// The layouts a clothing shop and a hair salon built by hand asked for (stage 6, 24 December 2026). Each is off until picked.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const { StaticRouter } = await import("react-router");
const { TestimonialsSection, NewsletterSection, PhotoOpeningSection, CollectionListSection } = await import("./SectionComponents");

const draw = (part: any, settings: Record<string, unknown>) =>
  renderToStaticMarkup(h(StaticRouter, { location: "/" }, h(part, { settings, books: [], enableAnimations: false })));
const items = [{ id: "1", quote: "Lovely cut.", author: "Dana" }, { id: "2", quote: "Back in six weeks.", author: "Pat", role: "Regular" }];

describe("kind words without boxes", () => {
  it("stand side by side, as many columns as there are quotes, up to three", () => {
    const html = draw(TestimonialsSection, { title: "Kind words", layout: "columns", items });
    expect(html).toContain("fm-kind-columns");
    expect(html).toContain("--fm-kind-cols:2");
    expect(html.match(/<figure/g)).toHaveLength(2);
    expect(html).toContain("Regular");
  });
  it("or very large, with no empty heading over them", () => {
    const html = draw(TestimonialsSection, { title: "", layout: "huge", items: items.slice(0, 1) });
    expect(html).toContain("fm-kind-huge");
    expect(html).not.toContain("<h2");
  });
  it("a part that never picked one draws as it did", () => {
    expect(draw(TestimonialsSection, { title: "Kind words", items })).not.toContain("fm-kind");
  });
});

describe("words on the photos", () => {
  const two = { layout: "pair", title: "New season", imageUrl: "https://example.com/a.jpg", secondImageUrl: "https://example.com/b.jpg" };
  it("the opening pair takes its words on the photos only when asked", () => {
    expect(draw(PhotoOpeningSection, two)).not.toContain("fm-pair-on");
    const on = draw(PhotoOpeningSection, { ...two, pairWords: "on" });
    expect(on).toContain("fm-pair-on");
    expect(on).toContain("fm-pair-shade");
  });
  it("shoppers never see the designer's empty photo place", () => {
    expect(draw(PhotoOpeningSection, { ...two, secondImageUrl: "" })).not.toContain("fm-photo-slot");
  });
  it("category names can lie on their photos, and the photos can touch", () => {
    const wide = { design: "wide", items: [{ id: "1", title: "Coats", imageUrl: "https://example.com/a.jpg", linkUrl: "/collections/coats" }] };
    expect(draw(CollectionListSection, wide)).not.toMatch(/fm-cl-on|fm-cl-touch/);
    expect(draw(CollectionListSection, { ...wide, nameOn: "photo", tileGap: "none" })).toMatch(/fm-cl-on fm-cl-touch/);
  });
});

it("the sign-up can be large words and one line", () => {
  expect(draw(NewsletterSection, { title: "Letters", layout: "large" })).toContain("fm-news-large");
  expect(draw(NewsletterSection, { title: "Letters" })).not.toContain("fm-news-large");
});
