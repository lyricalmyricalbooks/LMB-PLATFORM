// @vitest-environment jsdom
// Online store with websites that open in the list (the control room's trywebsites).
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DesignHome } from "./DesignHome";
import { featuresData } from "./featuresApi";
import { MADE_WITH_IN_MIND, STARTER_BLURB, madeFor } from "./websiteChoice";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const store = vi.hoisted(() => ({ draft: null as any, savedThemes: [] as any[], published: [] as any[], publishFails: false, sampleFails: false, open: false, readFails: false, rev: 1 }));
vi.mock("./api", () => ({
  adminApi: {
    getDefaultSettings: () => ({ design: { themeBase: { id: "atlas", name: "Atlas" }, tokens: { bg: "#ffffff" } } }),
    getPages: () => Promise.resolve([]), getAllBooks: () => Promise.resolve([]), getFirstWeek: () => Promise.resolve({ sells: "other" }),
  },
}));
vi.mock("./studio/fetchDesigner", () => ({ fetchDesignerSoon: () => {} }));
vi.mock("./themeStore", () => ({
  ThemeConflictError: class extends Error {},
  openWorkspaceSoon: () => {},
  openWorkspace: async () => { if (store.readFails) throw new Error("offline"); return { rev: store.rev, draft: store.draft, savedThemes: store.savedThemes }; },
  publishDesign: async (_ws: any, design: any, _rev: number, whileClosed?: boolean) => { if (store.publishFails || (whileClosed && store.open)) throw new Error("offline"); store.published.push(design); store.draft = design; return ++store.rev; },
}));
vi.mock("./chooseLook", () => {
  const wear = async (theme: any) => { store.rev += 1; store.draft = { ...store.draft, themeBase: { id: theme.id, name: theme.name, style: theme.styleId } }; };
  return { applyChosenLook: wear, applyColours: wear };
});
vi.mock("./WebsitePage", () => ({ WebsitePage: () => h("div", { "data-testid": "website-page" }), sampleShopState: (id: string, style: string) => { if (store.sampleFails) throw new Error("offline"); return { id, style }; } }));
vi.mock("./WebsiteFrame", () => ({
  WebsiteFrame: ({ title, state, overlay, device, onDrawn, onWalk, openAt }: any) => h("div", { "data-frame": title, "data-shows": state ? JSON.stringify(state.id ?? state.design?.themeBase?.id ?? "shop") : "", "data-style": state?.style, "data-device": device, "data-at": openAt },
    h("button", { onClick: onDrawn }, "drawn"), h("button", { onClick: () => onWalk?.("/shop") }, "walk"), overlay),
}));
vi.mock("./RedirectsCard", () => ({ RedirectsCard: () => null }));

const gallery = (style = "stone") => ({ themeBase: { id: "starter-gallery", name: "Gallery", style }, tokens: { bg: "#ffffff" } });
const shut = () => ({ ...gallery(), showUnderConstruction: true });
let root: Root | null = null;
let phone = false;
beforeEach(() => {
  store.draft = gallery(); store.savedThemes = []; store.published = []; store.publishFails = false; store.sampleFails = false; store.open = false; store.readFails = false; store.rev = 1; phone = false;
  vi.spyOn(featuresData, "watch").mockImplementation((tell) => { tell({}); return () => {}; });
  (window as any).matchMedia = (q: string) => ({ matches: phone && q.includes("max-width"), addEventListener() {}, removeEventListener() {} });
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.restoreAllMocks(); vi.useRealTimers(); delete (window as any).matchMedia; });
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const mount = async (design: any = gallery()) => {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => { root!.render(h(DesignHome, { settings: { designPublishedAt: "2026-11-06T12:00:00Z", design }, onOpenStudio: vi.fn(), onViewSite: vi.fn() })); });
  await flush();
};
const part = (id: string) => document.querySelector<HTMLElement>(`[data-testid='${id}']`);
const button = (label: string, within: ParentNode = document) => [...within.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").trim() === label)!;
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click(); }); await flush(); };
const press = async (el: Element, key: string) => { await act(async () => { el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); }); await flush(); };
const tile = () => document.querySelector<HTMLElement>(".rp-try");
const ids = () => [...document.querySelectorAll<HTMLElement>("[data-starter-card], [data-starter-open]")].map((el) => el.dataset.starterOpen || el.dataset.starterCard);
const pickOption = async (el: HTMLSelectElement, value: string) => {
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(el, value); el.dispatchEvent(new Event("change", { bubbles: true })); });
  await flush();
};
const larder = () => button("Try Larder");

describe("trying a website in the list", () => {
  it("opens in its own place, one at a time, with the rest of the page still there", async () => {
    await mount();
    const before = ids();
    await click(larder());
    expect(tile()!.dataset.starterOpen).toBe("starter-larder");
    expect(ids()).toEqual(before);
    expect(tile()!.querySelector("[data-frame]")!.getAttribute("data-shows")).toBe('"starter-larder"');
    expect(tile()!.textContent).toContain(STARTER_BLURB["starter-larder"]);
    expect(document.activeElement).toBe(tile()!.querySelector("h3"));
    expect(part("your-website")).not.toBeNull();
    expect(part("website-page")).toBeNull();
    await click(button("Try Salon"));
    expect(document.querySelectorAll(".rp-try").length).toBe(1);
    expect(tile()!.dataset.starterOpen).toBe("starter-salon");
  });

  it("Escape puts it back to its picture and gives the card the focus", async () => {
    await mount();
    await click(larder());
    await press(tile()!.querySelector("h3")!, "Escape");
    expect(tile()).toBeNull();
    expect(document.activeElement).toBe(larder());
  });

  it("the arrows and the arrow keys go to the next one, but not from the colours", async () => {
    await mount();
    await click(larder());
    const at = ids().indexOf("starter-larder");
    await click(button("Next website"));
    expect(tile()!.dataset.starterOpen).toBe(ids()[at + 1]);
    expect(document.activeElement).toBe(button("Next website"));
    await press(document.activeElement!, "ArrowLeft");
    expect(tile()!.dataset.starterOpen).toBe("starter-larder");
    await press(tile()!.querySelector("[role=radio]")!, "ArrowRight");
    expect(tile()!.dataset.starterOpen).toBe("starter-larder");
  });

  it("comes back in its colour and on the page it was left on", async () => {
    await mount();
    await click(larder());
    const other = tile()!.querySelector<HTMLElement>("[role=radio][aria-checked=false]")!;
    await click(other);
    const style = tile()!.querySelector("[data-frame]")!.getAttribute("data-style");
    await click(button("walk", tile()!));
    await click(button("Close"));
    await click(larder());
    const frame = tile()!.querySelector("[data-frame]")!;
    expect(frame.getAttribute("data-at")).toBe("/shop");
    expect(frame.getAttribute("data-style")).toBe(style);
  });

  it("Use this website makes a draft, shown first in the one window, and the live shop is a press away", async () => {
    await mount();
    await click(larder());
    await click(button("Use this website"));
    expect(tile()).toBeNull();
    expect(store.published).toEqual([]);
    expect(part("your-draft")!.textContent).toContain("Your products in the new website. Only you can see it.");
    expect(document.querySelectorAll("[data-frame]").length).toBe(1);
    await click(button("Live now"));
    expect(part("your-draft")).toBeNull();
    expect(part("your-website")!.textContent).toContain("Gallery in Grey");
    expect(button("Publish")).toBeUndefined();
    await click(button("Your draft"));
    expect(button("Publish")).toBeDefined();
  });

  it("says so when a website doesn't open, and tries again", async () => {
    store.sampleFails = true;
    await mount();
    await click(larder());
    expect(tile()!.querySelector("[role=alert]")!.textContent).toContain("Larder didn't open");
    store.sampleFails = false;
    await click(button("Try again"));
    expect(tile()!.querySelector("[role=alert]")).toBeNull();
    expect(tile()!.querySelector("[data-frame]")!.getAttribute("data-shows")).toBe('"starter-larder"');
  });

  it("two can be compared, changed, and one used", async () => {
    await mount();
    await click(larder());
    await click(button("Compare"));
    expect(tile()!.querySelectorAll("[data-frame]").length).toBe(2);
    const [first, second] = tile()!.querySelectorAll("select");
    expect(first.value).toBe("starter-larder");
    // The other side's website isn't offered twice.
    expect([...first.options].map((o) => o.value)).not.toContain(second.value);
    await pickOption(second, "starter-salon");
    await click(button("Stop comparing"));
    expect(tile()!.dataset.starterOpen).toBe("starter-larder");
    await click(button("Compare"));
    await pickOption(tile()!.querySelectorAll("select")[1], "starter-salon");
    await click(button("Use Salon"));
    expect(store.draft.themeBase.id).toBe("starter-salon");
  });

  it("Made for narrows the list and Something else is always there", async () => {
    await mount();
    const select = document.querySelector<HTMLSelectElement>(".rp-site-madefor select")!;
    expect(select.options[select.options.length - 1].text).toBe("Something else");
    await pickOption(select, "food");
    expect(ids()).toEqual(["starter-larder"]);
    await click(larder());
    expect(button("Next website")).toBeUndefined();
    await pickOption(select, "other");
    expect(ids().length).toBeGreaterThan(0);
    // Every website named in the choice is a real one.
    for (const m of MADE_WITH_IN_MIND) expect(madeFor(Object.keys(STARTER_BLURB), m.id)).toHaveLength(m.starters.length);
  });

  it("before the shop is open a website goes straight in, and still waits as a draft when that fails", async () => {
    store.draft = shut();
    await mount(shut());
    await click(larder());
    await click(button("Use this website"));
    expect(store.published[0].themeBase.id).toBe("starter-larder");
    expect(store.published[0].showUnderConstruction).toBe(true);
    expect(part("your-draft")).toBeNull();
    expect(part("your-website")!.textContent).toContain("Larder");
    store.publishFails = true;
    await click(button("Try Salon"));
    await click(button("Use this website"));
    expect(store.published.length).toBe(1);
    expect(part("your-draft")!.textContent).toContain("Salon");
  });

  it("a shop opened meanwhile gets a draft, never a new website under its shoppers", async () => {
    store.draft = shut();
    await mount(shut());
    store.open = true;
    await click(larder());
    await click(button("Use this website"));
    expect(store.published).toEqual([]);
    expect(part("your-draft")!.textContent).toContain("Larder");
  });

  it("when the draft couldn't be read, nothing goes straight in, so edits nobody saw stay unpublished", async () => {
    store.draft = { ...shut(), tokens: { bg: "#faf8f5" } };
    store.readFails = true;
    await mount(shut());
    store.readFails = false;
    await click(part("your-website")!.querySelector("[role=radio][aria-checked=false]")!);
    expect(store.published).toEqual([]);
    expect(part("your-draft")).not.toBeNull();
  });

  it("edits saved in another window meanwhile are never published with the pick", async () => {
    store.draft = shut();
    await mount(shut());
    store.draft = { ...shut(), tokens: { bg: "#faf8f5" } };
    store.rev += 1;
    await click(larder());
    await click(button("Use this website"));
    expect(store.published).toEqual([]);
    expect(part("your-draft")!.textContent).toContain("Larder");
    expect(store.draft.tokens.bg).toBe("#faf8f5");
  });

  it("on a phone it opens over the page, Back closes it, and Compare flips between two", async () => {
    phone = true;
    await mount();
    await click(larder());
    const sheet = document.querySelector<HTMLElement>("dialog.rp-try-sheet")!;
    expect(sheet.hasAttribute("open")).toBe(true);
    expect(document.querySelector(".rp-site-grid .rp-try")).toBeNull();
    await click(button("Compare", sheet));
    const flips = () => [...document.querySelectorAll<HTMLElement>(".rp-try-side")].map((s) => s.hasAttribute("data-hidden"));
    expect(flips()).toEqual([false, true]);
    await click(document.querySelector(".rp-try-seg[data-wide] [aria-pressed=false]")!);
    expect(flips()).toEqual([true, false]);
    await click(button("Stop comparing"));
    expect(document.querySelector("dialog")).not.toBeNull();
    await act(async () => { window.dispatchEvent(new PopStateEvent("popstate")); });
    await flush();
    expect(document.querySelector("dialog")).toBeNull();
    await click(button("Look around your shop"));
    expect(document.querySelector("dialog")!.getAttribute("aria-label")).toBe("Your shop");
  });

  it("goes back to pictures that open on a page of their own when the control room turns it off", async () => {
    vi.mocked(featuresData.watch).mockImplementation((tell) => { tell({ off: ["trywebsites"] }); return () => {}; });
    await mount();
    expect(document.querySelector(".rp-live")).toBeNull();
    expect(larder()).toBeUndefined();
    expect(document.querySelector(".rp-site-madefor")).toBeNull();
    await click(button("Open Larder"));
    expect(part("website-page")).not.toBeNull();
  });
});
