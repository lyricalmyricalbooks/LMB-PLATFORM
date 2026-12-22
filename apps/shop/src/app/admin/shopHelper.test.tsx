// @vitest-environment jsdom
// The writing buttons follow the shop helper's switch on a Colophon shop, and always show on a shop with its own keys.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const shop = { colophon: true };
vi.mock("../../lib/firebase", () => ({ auth: { currentUser: { getIdToken: async () => "pass" } } }));
vi.mock("../../lib/shopProfile", async (orig) => ({ ...(await orig() as any), runsOnColophon: () => shop.colophon }));
const askAi = vi.fn();
vi.mock("./aiWriter", async (orig) => ({ ...(await orig() as any), askAi: (...args: any[]) => askAi(...args) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { noteShopHelper, resetShopHelper, shopHelperApi, useAiWriter } = await import("./shopHelper");
const { NewsletterAiDraft } = await import("./NewsletterAiDraft");

const STATUS = { available: true, on: true, limitCents: 500, usedCents: 0, currency: "CAD" as const, trial: false, stopped: "" as const };
let root: Root | null = null;
beforeEach(() => { shop.colophon = true; });
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; act(() => resetShopHelper()); askAi.mockReset(); vi.restoreAllMocks(); });
const flush = async () => { for (let i = 0; i < 5; i++) await act(async () => { await Promise.resolve(); }); };
const mount = async (node: any) => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(node));
  await flush();
};
const text = () => document.body.textContent || "";
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.includes(name)) as HTMLButtonElement;
function Probe() { return h("p", null, useAiWriter() ? "buttons" : "none"); }

describe("useAiWriter", () => {
  it("asks once for the whole screen and shows the buttons only when the helper is on", async () => {
    const call = vi.spyOn(shopHelperApi, "call").mockResolvedValue(STATUS);
    await mount(h("div", null, h(Probe), h(Probe), h(Probe)));
    expect(text()).toBe("buttonsbuttonsbuttons");
    expect(call).toHaveBeenCalledTimes(1);
    act(() => noteShopHelper({ ...STATUS, on: false }));
    expect(text()).toBe("nonenonenone");
  });

  it("stays hidden when the helper isn't offered, waits for a bill or can't be read", async () => {
    for (const status of [{ ...STATUS, available: false }, { ...STATUS, stopped: "unpaid" as const }]) {
      vi.spyOn(shopHelperApi, "call").mockResolvedValue(status);
      await mount(h(Probe));
      expect(text()).toBe("none");
      act(() => root!.unmount()); root = null; document.body.innerHTML = ""; act(() => resetShopHelper());
    }
    vi.spyOn(shopHelperApi, "call").mockRejectedValue(new Error("no"));
    await mount(h(Probe));
    expect(text()).toBe("none");
  });

  it("never asks on a shop with its own keys, where the buttons always show", async () => {
    shop.colophon = false;
    const call = vi.spyOn(shopHelperApi, "call");
    await mount(h(Probe));
    expect(text()).toBe("buttons");
    expect(call).not.toHaveBeenCalled();
  });
});

describe("Newsletter › Draft with AI", () => {
  const EMPTY = { subject: "", body: "" };
  const type = (value: string) => act(() => {
    const box = document.querySelector("textarea")!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box, value);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });

  it("sends only the notes, fills the boxes, and Undo puts the old words back", async () => {
    vi.spyOn(shopHelperApi, "call").mockResolvedValue(STATUS);
    askAi.mockResolvedValue({ subject: "Winter hours", body: "We open at ten." });
    const onWords = vi.fn();
    const old = { subject: "Old", body: "Old words", to: "list" } as any;
    await mount(h(NewsletterAiDraft, { words: old, onWords }));
    act(() => button("Draft with AI").click());
    type("Winter hours start Monday");
    await act(async () => { button("Write it").click(); });
    await flush();
    expect(askAi).toHaveBeenCalledWith("newsletterDraft", { brief: "Winter hours start Monday" });
    expect(onWords).toHaveBeenLastCalledWith({ subject: "Winter hours", body: "We open at ten." });
    act(() => root!.render(h(NewsletterAiDraft, { words: { subject: "Winter hours", body: "We open at ten." }, onWords })));
    act(() => button("Undo the draft").click());
    expect(onWords).toHaveBeenLastCalledWith({ subject: "Old", body: "Old words" });
  });

  it("keeps the notes and says why when the month's limit is used up", async () => {
    vi.spyOn(shopHelperApi, "call").mockResolvedValue(STATUS);
    askAi.mockRejectedValue(new Error("This month's limit for the shop helper is used up."));
    const onWords = vi.fn();
    await mount(h(NewsletterAiDraft, { words: EMPTY, onWords }));
    act(() => button("Draft with AI").click());
    type("New mugs");
    await act(async () => { button("Write it").click(); });
    await flush();
    expect(text()).toContain("limit for the shop helper is used up");
    expect(document.querySelector("textarea")!.value).toBe("New mugs");
    expect(onWords).not.toHaveBeenCalled();
  });
});
