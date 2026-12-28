// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ColourPicker } from "./StudioColour";
import { StudioFooterPart } from "./StudioFooterPart";
import { StudioHelper } from "./StudioHelper";
import { StudioOutline } from "./StudioOutline";
import { StudioTour, TOUR_STOPS } from "./StudioTour";
import { placesFor, SHOP_ONLY_PLACES } from "./studioPlaces";
import { findGroups } from "./StudioSearch.tsx";
import { addPublish, resetChat, sayInStudio, siteWaiting } from "../helper/chat";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const mount = async (node: any) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root!.render(node); });
  return host;
};

afterEach(async () => {
  await act(async () => { root?.unmount(); });
  root = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("Studio overhaul regressions", () => {
  it("flushes pending colour changes to the latest onChange callback on unmount", async () => {
    let rafCb: FrameRequestCallback | null = null;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => { rafCb = cb; return 42; });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => { rafCb = null; });
    const first = vi.fn();
    const second = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => { root!.render(h(ColourPicker, { label: "Background", value: "#224466", onChange: first })); });
    await act(async () => { root!.render(h(ColourPicker, { label: "Background", value: "#224466", onChange: second })); });
    const hue = host.querySelector<HTMLInputElement>(".studio-colour-hue")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(hue, "120");
      hue.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(rafCb).not.toBeNull();
    await act(async () => { root!.unmount(); });
    root = null;
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(second.mock.calls[0][0]).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("shows a plain fallback message instead of undefined for unconfigured footer pieces", async () => {
    const onNotice = vi.fn();
    const design = { footer: { pieces: { social: false, policies: false, hours: false, currency: false, language: false, contact: false, payment: false, top: false } } };
    const host = await mount(h(StudioFooterPart, {
      view: "add",
      onView: vi.fn(),
      design,
      settings: {},
      pages: [],
      device: "desktop",
      scope: "all",
      pageLabel: "Home",
      onScope: vi.fn(),
      change: vi.fn(),
      onNotice,
      renderField: () => null,
      onCopy: vi.fn(),
      onReveal: vi.fn(),
      onOpenShared: vi.fn(),
      sharedCount: 0,
      paymentIcons: null,
      schemes: [],
      onSaveColours: vi.fn(),
      onBack: vi.fn(),
      backLabel: "Footer",
    }));
    const hoursBtn = host.querySelector<HTMLButtonElement>("[data-add-piece='hours']") || host.querySelector<HTMLButtonElement>("[data-add-piece='currency']") || host.querySelector<HTMLButtonElement>("[data-add-piece='social']");
    expect(hoursBtn).toBeTruthy();
    await act(async () => { hoursBtn!.click(); });
    expect(onNotice).toHaveBeenCalledTimes(1);
    expect(typeof onNotice.mock.calls[0][0]).toBe("string");
    expect(onNotice.mock.calls[0][0].length).toBeGreaterThan(10);
  });

  it("keeps Helper edits waiting (not marked kept) when onPublish rejects or returns 'no'", async () => {
    resetChat(true);
    await sayInStudio("make it white", async () => [
      { site: { status: "waiting", edits: [{ key: "bg", label: "Change background", act: { a: "colour", path: "backgroundColor", to: "#ffffff" } as any }] } },
    ]);
    addPublish();
    const onPublish = vi.fn().mockRejectedValueOnce(new Error("boom"));
    const host = await mount(h(StudioHelper, {
      host: { onOpenDraft: vi.fn(), onOpenTab: vi.fn() },
      ctx: { design: {}, templates: [], pages: [], settings: {}, media: [], books: [] } as any,
      publishAsked: 0,
      onPreview: vi.fn(),
      onPage: vi.fn(),
      onShow: vi.fn(),
      onKeep: vi.fn(),
      summary: () => ({ count: 1, lines: ["Background"] }),
      onPublish,
      busy: false,
      onClose: vi.fn(),
    }));
    const pubBtn = [...host.querySelectorAll("button")].find(b => /publish/i.test(b.textContent || "") && b.className.includes("rp-btn-primary"))!;
    expect(pubBtn).toBeTruthy();
    await act(async () => { pubBtn.click(); });
    await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    expect(onPublish).toHaveBeenCalledTimes(1);
    expect(siteWaiting()?.site?.status).toBe("waiting");
    resetChat(true);
  });

  it("filters shop-only places in beforeShop mode", () => {
    const before = placesFor(true).flatMap(g => g.places.map(i => i.go));
    for (const shopOnly of SHOP_ONLY_PLACES) {
      expect(before).not.toContain(shopOnly);
    }
    const { groups } = findGroups([], "media", { context: [], recent: [], beforeShop: true });
    const placeIds = groups.flatMap(g => g.entries.map(e => e.target.type === "place" ? e.target.go : ""));
    expect(placeIds).not.toContain("nav:media");
  });

  it("supports keyboard Arrow, Home, End, and Escape navigation in StudioOutline row menus", async () => {
    const host = await mount(h(StudioOutline, {
      sections: [
        { id: "s1", type: "RichTextSection", settings: {} },
        { id: "s2", type: "RichTextSection", settings: {} },
      ],
      selectedId: null,
      blockId: null,
      onSelect: vi.fn(),
      onReorder: vi.fn(),
      onPatch: vi.fn(),
      onAdd: vi.fn(),
      onDuplicate: vi.fn(),
      onDelete: vi.fn(),
      onToggle: vi.fn(),
    }));
    const details = host.querySelector<HTMLDetailsElement>(".studio-row-menu")!;
    const summary = details.querySelector<HTMLElement>("summary")!;
    const items = [...details.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)")];
    expect(items.length).toBeGreaterThan(2);
    details.open = true;
    items[0].focus();
    await act(async () => { details.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); });
    expect(document.activeElement).toBe(items[1]);
    await act(async () => { details.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })); });
    expect(document.activeElement).toBe(items.at(-1));
    await act(async () => { details.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true })); });
    expect(document.activeElement).toBe(items[0]);
    await act(async () => { details.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(summary);
  });

  it("omits the desktop phone-button hint in StudioTour on narrow viewports", async () => {
    const trigger = document.createElement("button");
    trigger.className = "studio-picker-trigger";
    trigger.getBoundingClientRect = () => ({ top: 10, left: 10, right: 120, bottom: 50, width: 110, height: 40, x: 10, y: 10, toJSON() {} }) as DOMRect;
    document.body.appendChild(trigger);
    vi.spyOn(window, "innerWidth", "get").mockReturnValue(390);
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(844);
    const pickerIndex = TOUR_STOPS.findIndex(s => s.target === ".studio-picker-trigger");
    expect(pickerIndex).toBeGreaterThanOrEqual(0);
    const host = await mount(h(StudioTour, { restart: 1, hold: true }));
    expect(host.textContent).not.toContain("The phone button shows it on a phone.");
  });
});
