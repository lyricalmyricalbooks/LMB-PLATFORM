// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DesignHome } from "./DesignHome";
import { featuresData } from "./featuresApi";
import { starterTheme } from "./websiteChoice";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// The shop's private copy, in memory: choosing, recolouring and publishing all write here.
const store = vi.hoisted(() => ({ draft: null as any, savedThemes: [] as any[], published: [] as any[], early: [] as string[], fail: false }));
const applied = vi.hoisted(() => ({ calls: [] as any[] }));
vi.mock("./api", () => ({
  adminApi: {
    getDefaultSettings: () => ({ design: { themeBase: { id: "atlas", name: "Atlas" }, tokens: { bg: "#ffffff" } } }),
    getPages: () => Promise.resolve([]),
    getAllBooks: () => Promise.resolve([]),
    getFirstWeek: () => Promise.resolve({ sells: "other" }),
  },
}));
vi.mock("./studio/fetchDesigner", () => ({ fetchDesignerSoon: () => { store.early.push("code"); } }));
vi.mock("./themeStore", () => ({
  openWorkspaceSoon: () => { store.early.push("draft"); },
  openWorkspace: async () => { if (store.fail) throw new Error("offline"); return { rev: 1, draft: store.draft, savedThemes: store.savedThemes }; },
  publishDesign: async (_ws: any, design: any) => { store.published.push(design); store.draft = design; return 2; },
}));
vi.mock("./chooseLook", () => ({
  applyChosenLook: async (theme: any, _settings: any, _sells: any, as: any) => { applied.calls.push([theme.id, theme.styleId, as]); store.draft = { ...store.draft, themeBase: { id: theme.id, name: theme.name, style: theme.styleId } }; },
  applyColours: async (theme: any) => { store.draft = { ...store.draft, themeBase: { id: theme.id, name: theme.name, style: theme.styleId } }; },
}));
vi.mock("./WebsitePage", () => ({ WebsitePage: ({ id, style, onUse, onClose }: any) => h("div", { "data-testid": "website-page", "data-id": id, "data-style": style }, h("button", { onClick: onUse }, "Use this website"), h("button", { onClick: () => onClose() }, "All websites")) }));
vi.mock("./RedirectsCard", () => ({ RedirectsCard: () => h("div", { "data-testid": "redirects-stub" }) }));

const gallery = (style?: string) => ({ themeBase: { id: "starter-gallery", name: "Gallery", ...(style ? { style } : {}) }, tokens: { bg: "#ffffff" } });
let root: Root | null = null;
// Websites as pictures: the control room's trywebsites turned off (OnlineStoreTry.test.tsx has it on).
beforeEach(() => { featuresData.watch = (tell) => { tell({ off: ["trywebsites"] }); return () => {}; }; store.draft = gallery("stone"); store.savedThemes = []; store.published = []; store.early = []; store.fail = false; applied.calls = []; });
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const mount = async (design: any = gallery("stone")) => {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const onOpenStudio = vi.fn();
  await act(async () => { root!.render(h(DesignHome, { settings: { designPublishedAt: "2026-11-06T12:00:00Z", design }, onOpenStudio, onViewSite: vi.fn() })); });
  await flush();
  return { onOpenStudio };
};
const part = (id: string) => document.querySelector<HTMLElement>(`[data-testid='${id}']`);
const button = (label: string, within: ParentNode = document) => [...within.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").trim() === label)!;
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); await flush(); };

describe("Online store", () => {
  it("shows the live website by name and colour, with a way into the designer, and no draft when everything is live", async () => {
    const { onOpenStudio } = await mount();
    expect(part("your-website")!.textContent).toContain("LiveGallery in Grey");
    expect(part("your-draft")).toBeNull();
    await click(button("Open designer"));
    expect(onOpenStudio).toHaveBeenCalled();
    // Its own website isn't offered again.
    expect(document.querySelector("[data-starter-card='starter-gallery']")).toBeNull();
  });

  it("fetches the designer and the draft as soon as the button is reached", async () => {
    await mount();
    expect(store.early).toEqual([]);
    await act(async () => { button("Open designer").focus(); });
    expect(store.early).toEqual(["code", "draft"]);
  });

  it("keeps the preview size and website order when returning from a website", async () => {
    await mount();
    const cards = () => [...document.querySelectorAll("[data-starter-card]")].map((card) => card.getAttribute("data-starter-card"));
    const all = cards();
    await click(button("Large previews"));
    await click(document.querySelector("[data-open-website='starter-salon']")!);
    await click(button("All websites"));
    expect(button("Large previews").getAttribute("aria-pressed")).toBe("true");
    expect(cards()).toEqual(all);
    await click(button("Compact previews"));
    expect(document.querySelector(".rp-site-grid")?.getAttribute("data-large")).toBe("false");
  });

  it("a card's colour goes with it to the website's page, and Use this website makes a draft without leaving", async () => {
    const { onOpenStudio } = await mount();
    const card = document.querySelector("[data-starter-card='starter-larder']")!;
    const second = card.querySelectorAll<HTMLElement>("[role=radio]")[1];
    await click(second);
    await click(button("Open Larder"));
    expect(part("website-page")!.dataset.style).toBe(starterTheme("starter-larder", part("website-page")!.dataset.style).styleId);
    expect(second.isConnected).toBe(false);
    expect(part("your-website")).toBeNull();
    await click(button("Use this website"));
    expect(applied.calls[0]).toEqual(["starter-larder", expect.any(String), expect.objectContaining({ kind: "products", keepBefore: true })]);
    expect(part("website-page")).toBeNull();
    expect(part("your-draft")!.textContent).toContain("Your products in the new website. Only you can see it.");
    expect(part("your-website")!.textContent).toContain("Gallery in Grey");
    expect(onOpenStudio).not.toHaveBeenCalled();
    expect(store.published).toEqual([]);
  });

  it("the browser's Back button leaves the website's page", async () => {
    await mount();
    await click(button("Open Larder"));
    expect(part("website-page")).not.toBeNull();
    await act(async () => { window.dispatchEvent(new PopStateEvent("popstate")); });
    expect(part("website-page")).toBeNull();
    expect(part("your-website")).not.toBeNull();
  });

  it("a draft with edits says what changed and publishes after a yes", async () => {
    store.draft = { ...gallery("stone"), tokens: { bg: "#faf8f5" } };
    await mount();
    expect(part("your-draft")!.textContent).toMatch(/\d+ unpublished change/);
    await click(button("See what changed"));
    expect(document.querySelector("#design-changes")).not.toBeNull();
    await click(button("Publish"));
    await click(button("Publish", document.querySelector("[role='dialog']")!));
    expect(store.published.length).toBe(1);
    expect(part("your-draft")).toBeNull();
  });

  // Julian couldn't get into the designer (24 December 2026): the button left the page as soon as a draft was waiting.
  it.each([
    ["nothing waiting", {}, gallery("stone"), false],
    ["a draft waiting", {}, gallery("night"), false],
    ["a shop not open yet, with a draft", { showUnderConstruction: true }, gallery("night"), false],
    ["a draft that can't be read", {}, null, true],
  ])("Open designer is the one main button with %s", async (_state, extra, draft, fail) => {
    store.draft = draft; store.fail = fail;
    const { onOpenStudio } = await mount({ ...gallery("stone"), ...extra });
    const main = [...document.querySelectorAll(".rp-btn-primary")].filter((b) => !b.closest("[data-testid='redirects-stub'], .rp-site-mix"));
    expect(main.map((b) => b.textContent)).toEqual(["Open designer"]);
    await click(main[0]);
    expect(onOpenStudio).toHaveBeenCalledTimes(1);
  });

  it("another colour of the live website waits as a draft", async () => {
    await mount();
    await click(part("your-website")!.querySelector("[role=radio][aria-checked=false]")!);
    expect(part("your-draft")!.textContent).toContain("Your shop in new colours");
    expect(store.published).toEqual([]);
  });

  it("still shows the live shop and the websites when the draft can't be read, and says when the shop isn't open", async () => {
    store.fail = true;
    await mount({ ...gallery("stone"), showUnderConstruction: true });
    expect(part("your-website")!.textContent).toContain("Not open yet");
    expect(part("your-draft")).toBeNull();
    expect(document.querySelectorAll("[data-starter-card]").length).toBeGreaterThan(5);
  });
});
