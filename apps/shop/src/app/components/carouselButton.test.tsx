// @vitest-environment jsdom
import { createElement as h, act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductCoverCarouselSection, VideoHeroSection } from "./SectionComponents";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const host = document.createElement("div");
document.body.append(host);
afterEach(() => { host.replaceChildren(); vi.restoreAllMocks(); });
const BOOKS = [{ id: "a", slug: "a", title: "A", photos: [{ url: "https://example.com/a.jpg" }] }];
const press = (part: any, words: string) => {
  const root = createRoot(host);
  act(() => root.render(h(MemoryRouter, null, part)));
  act(() => { [...host.querySelectorAll<HTMLElement>("button,a")].find(b => b.textContent === words)!.click(); });
  act(() => root.unmount());
};

describe("a part's button", () => {
  it("on the covers slideshow goes where the owner picked, and to the shop while nothing is picked", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null), shop = vi.fn();
    press(h(ProductCoverCarouselSection, { settings: { ctaText: "Look", ctaUrl: "https://example.com/zine" }, books: BOOKS, onCtaClick: shop } as any), "Look");
    expect(open).toHaveBeenCalledWith("https://example.com/zine", "_blank", "noopener");
    expect(shop).not.toHaveBeenCalled();
    press(h(ProductCoverCarouselSection, { settings: { ctaText: "Look" }, books: BOOKS, onCtaClick: shop } as any), "Look");
    expect(shop).toHaveBeenCalledTimes(1);
  });
  it("on a video opening goes to the shop while nothing is picked, in both of its looks", () => {
    const shop = vi.fn();
    for (const wordsLook of [undefined, "photo"]) press(h(VideoHeroSection, { settings: { headline: "Hi", ctaText: "See it", wordsLook }, onCtaClick: shop } as any), "See it");
    expect(shop).toHaveBeenCalledTimes(2);
  });
});
