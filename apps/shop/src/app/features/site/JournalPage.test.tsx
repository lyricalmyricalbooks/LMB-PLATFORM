// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it, vi } from "vitest";
import { JournalPostPage } from "./JournalPostPage";
import { JournalPage } from "./JournalPage";

vi.mock("../../CurrencyContext", () => ({ useCurrency: () => ({ formatPrice: String }) }));
vi.mock("./NotFoundPage", () => ({ NotFoundContent: () => <p>Missing</p> }));
const article = vi.hoisted(() => vi.fn());
const load = vi.hoisted(() => vi.fn());
vi.mock("../../lib/publicApi", () => ({ publicApi: { getPublishedPosts: load, getPublishedPostBySlug: article } }));
vi.mock("../../lib/seo", () => ({ useSEO: () => {} }));
vi.mock("./StoreChrome", () => ({ StoreChrome: ({ children }: any) => children }));
vi.mock("./StoreHeader", () => ({ StoreHeader: () => null }));
vi.mock("./StoreFooter", () => ({ StoreFooter: () => null }));
vi.mock("./StorefrontThemeStyle", () => ({ StorefrontThemeStyle: () => null }));
vi.mock("./useSiteData", () => ({ useSiteData: () => ({ settings: { design: { __shopperLang: "fr", __primaryLang: "en" } } }) }));

it("recovers a failed read, keeps the French topic and searches without leaking terms into links", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  article.mockResolvedValueOnce({ id: "a", title: "Summer", slug: "summer", body: "Text", translations: { fr: { title: "Été" } } });
  load.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([
    { id: "a", title: "Summer", slug: "summer", tags: ["100%"], translations: { fr: { title: "Été" } } },
    { id: "b", title: "Winter", slug: "winter", tags: ["100%"] },
  ]).mockResolvedValue([]);
  try {
    await act(async () => root.render(<MemoryRouter initialEntries={["/journal/tag/100%25"]}>
      <Routes><Route path="/journal/tag/:tag" element={<JournalPage />} /><Route path="/journal/:slug" element={<JournalPostPage />} /></Routes>
    </MemoryRouter>));
    const retry = el.querySelector<HTMLButtonElement>('[role="alert"] button');
    expect(retry).toBeTruthy();
    await act(async () => retry!.click());
    expect(el.querySelectorAll("article")).toHaveLength(2);
    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "ete");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(el.querySelectorAll("article")).toHaveLength(1);
    expect(el.querySelector("article a")?.getAttribute("href")).toBe("/journal/summer");
    expect(el.querySelector('nav a[aria-current="page"]')?.textContent).toBe("100%");
    await act(async () => el.querySelector<HTMLAnchorElement>("article a")!.click());
    expect(el.querySelector("article h1")?.textContent).toContain("Été");
    expect(el.querySelector("article a")?.getAttribute("href")).toBe("/journal/tag/100%25");
  } finally {
    act(() => root.unmount());
    el.remove();
    vi.unstubAllGlobals();
  }
});
