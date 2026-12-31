// @vitest-environment jsdom
// A website's card in the list: its picture first, the working shop once it is in view, and the picture again when a shop
// can't run or doesn't come. The wheel itself is checked in a real browser (scripts/online-store-check.mjs).
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveStage } from "./StarterLive";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const sample = vi.hoisted(() => ({ fails: false }));
vi.mock("./WebsitePage", () => ({ sampleShopState: (id: string, style: string) => { if (sample.fails) throw new Error("offline"); return { id, style }; } }));
vi.mock("./WebsiteFrame", () => ({ WebsiteFrame: ({ state, device, src, onDrawn }: any) => h("div", { "data-frame": device, "data-shows": state?.id ?? "", "data-src": src, onClick: onDrawn }) }));

let root: Root | null = null, seen: (on: boolean) => void = () => {}, mouse = true;
beforeEach(() => {
  sample.fails = false; mouse = true;
  vi.useFakeTimers();
  (globalThis as any).IntersectionObserver = class { constructor(tell: any) { seen = (on) => tell([{ isIntersecting: on }]); } observe() {} disconnect() {} };
  (window as any).matchMedia = (q: string) => ({ matches: q.includes("hover: hover") && mouse });
});
afterEach(() => { act(() => root?.unmount()); document.body.innerHTML = ""; vi.useRealTimers(); delete (window as any).matchMedia; delete (globalThis as any).IntersectionObserver; delete (navigator as any).connection; });
const show = async (props: any = {}) => {
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => { root!.render(h(LiveStage, { id: "starter-larder", style: null, name: "Larder", ...props })); });
};
const view = async (on = true) => { await act(async () => { seen(on); await vi.advanceTimersByTimeAsync(300); }); };
const frames = () => [...document.querySelectorAll<HTMLElement>("[data-frame]")];
const draw = async (el: HTMLElement) => { await act(async () => { el.click(); await vi.advanceTimersByTimeAsync(0); }); };

describe("a website's card", () => {
  it("is pictures until it is in view, then the computer wakes, then the phone, over their pictures", async () => {
    await show();
    expect([frames().length, document.querySelectorAll("img").length]).toEqual([0, 2]);
    await view();
    expect(frames().map((f) => [f.dataset.frame, f.dataset.shows])).toEqual([["desktop", "starter-larder"]]);
    await draw(frames()[0]);
    expect(frames().map((f) => f.dataset.frame)).toEqual(["desktop", "phone"]);
    expect(document.querySelectorAll("img").length).toBe(2);
  });
  it("one only passed by never wakes", async () => {
    await show();
    await act(async () => { seen(true); await vi.advanceTimersByTimeAsync(100); seen(false); await vi.advanceTimersByTimeAsync(600); });
    expect(frames()).toEqual([]);
  });
  it("keeps its picture and its button when the sample shop doesn't come", async () => {
    sample.fails = true;
    const onOpen = vi.fn();
    await show({ onOpen, tries: true });
    await view();
    expect(frames().every((f) => !f.dataset.shows)).toBe(true);
    expect(document.querySelectorAll("img").length).toBe(2);
    document.querySelector<HTMLButtonElement>("button[aria-label='Try Larder']")!.click();
    expect(onOpen).toHaveBeenCalled();
  });
  it("stays pictures without a mouse, and when the owner's browser is saving data", async () => {
    mouse = false;
    await show();
    await view().catch(() => {});
    expect(frames()).toEqual([]);
    act(() => root!.unmount());
    mouse = true;
    (navigator as any).connection = { saveData: true };
    await show();
    await view().catch(() => {});
    expect(frames()).toEqual([]);
  });
  it("before there is a shop, shows Colophon's own sample shop", async () => {
    await show({ setup: true });
    await view();
    expect(frames()[0].dataset.src).toContain("/demo/");
  });
  it("is one of a set of choices in setup", async () => {
    await show({ pick: { on: true } });
    expect(document.querySelector("[role=radio][aria-checked=true]")!.getAttribute("aria-label")).toBe("Larder");
  });
});
