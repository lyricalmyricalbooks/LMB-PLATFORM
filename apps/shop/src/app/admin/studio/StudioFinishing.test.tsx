// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FinishingTouches, touchesOn } from "./StudioFinishing";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
async function mount(props: any, open = true) {
  const el = document.createElement("div"), onPatch = vi.fn(); document.body.appendChild(el); root = createRoot(el);
  await act(async () => { root!.render(h(FinishingTouches, { type: "ImageWithTextSection", settings: {}, hasBlocks: false, onPatch, ...props })); });
  if (open) await act(async () => { el.querySelector<HTMLElement>(".studio-finish-head")!.click(); });
  return { el, onPatch };
}
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; });

describe("Finishing touches in a part's panel", () => {
  it("stays closed, and says what is on in one line", async () => {
    const { el } = await mount({ settings: { edgeShape: "wave", photoFrame: "oval" } }, false);
    expect(el.textContent).toContain("Wave edge, oval photo");
    expect(el.querySelector("[data-finish]")).toBeNull();
    expect(touchesOn("RichTextSection", { photoFrame: "oval" })).toEqual([]);
  });
  it("offers only what the part can show", async () => {
    const { el } = await mount({ type: "RichTextSection", first: true });
    expect([...el.querySelectorAll("[data-finish]")].map(x => x.getAttribute("data-finish"))).toEqual(["edge", "enter"]);
    expect(el.textContent).not.toContain("One by one");
  });
  it("an edge and a hanging photo swap, since the edge would cut the photo", async () => {
    const { el, onPatch } = await mount({ settings: { photoHang: "more" } });
    await act(async () => { el.querySelector<HTMLElement>("[data-pick=curve]")!.click(); });
    expect(onPatch.mock.calls[0][0]).toEqual({ edgeShape: "curve", photoHang: undefined });
  });
  it("shows nothing as picked for a motion set more finely under More choices", async () => {
    const { el } = await mount({ settings: { animation: "zoom" } });
    expect(el.querySelector("[data-finish=enter] [aria-pressed=true]")).toBeNull();
  });
});
