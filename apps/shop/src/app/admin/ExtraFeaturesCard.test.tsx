// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const setExtraFeature = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("./api", () => ({ adminApi: { setExtraFeature } }));
vi.mock("../../lib/firebase", () => ({ db: {} }));
import { ExtraFeaturesCard } from "./ExtraFeaturesCard";
import { extrasData, useExtrasShown } from "./extrasApi";
import { shareAds } from "./ads/adsOn";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const shop = (settings: any, left: string[] = []) => {
  extrasData.watch = (onChange) => { onChange(settings); return () => {}; };
  extrasData.leftover = async (id) => left.includes(id);
};
let box: HTMLDivElement;
let root: Root;
beforeEach(() => { setExtraFeature.mockClear(); box = document.createElement("div"); document.body.replaceChildren(box); root = createRoot(box); });
afterEach(() => act(async () => root.unmount()));
const show = (what: ReactNode) => act(async () => root.render(what));
const named = (name: string) => [...box.querySelectorAll<HTMLElement>("button")].find((b) => (b.getAttribute("aria-label") || document.getElementById(b.getAttribute("aria-labelledby") || "")?.textContent) === name)!;
const isOn = (name: string) => named(name).getAttribute("aria-checked");
const click = (el: HTMLElement) => act(async () => { el.click(); });
const Shown = () => <p>{useExtrasShown().join(",")}</p>;

describe("Extra features", () => {
  it("start off, and one switch saves only that one", async () => {
    shop({});
    const onOpen = vi.fn();
    await show(<ExtraFeaturesCard onOpen={onOpen} />);
    expect([isOn("Trade accounts"), isOn("Repeat deliveries")]).toEqual(["false", "false"]);
    await click(named("Trade accounts"));
    expect(setExtraFeature).toHaveBeenCalledWith("trade", true);
    expect([isOn("Trade accounts"), isOn("Repeat deliveries")]).toEqual(["true", "false"]);
    await click(named("Open Trade accounts"));
    expect(onOpen).toHaveBeenCalledWith("trade");
  });
  it("a new shop has neither page in its menu", async () => {
    shop({});
    await show(<Shown />);
    expect(box.textContent).toBe("");
  });
  it("a page stays while customers still have repeats, and a switched-off trade page goes", async () => {
    shop({ extras: { repeats: false, trade: false } }, ["repeats", "trade"]);
    await show(<Shown />);
    expect(box.textContent).toBe("repeats");
  });
  it("offers Ads only once a place takes them", async () => {
    shop({});
    await show(<ExtraFeaturesCard onOpen={() => {}} />);
    expect(named("Ads")).toBeUndefined();
    await act(async () => { shareAds({ enabled: true, places: [{ place: "google", connected: true }] as any, ads: [] }); });
    expect(isOn("Ads")).toBe("false");
    await click(named("Ads"));
    expect(setExtraFeature).toHaveBeenCalledWith("ads", true);
  });
  it("trade shops approved before the switch keep their page", async () => {
    shop({}, ["trade"]);
    await show(<Shown />);
    expect(box.textContent).toBe("trade");
    await show(<ExtraFeaturesCard onOpen={() => {}} />);
    expect([isOn("Trade accounts"), isOn("Repeat deliveries")]).toEqual(["true", "false"]);
  });
});
