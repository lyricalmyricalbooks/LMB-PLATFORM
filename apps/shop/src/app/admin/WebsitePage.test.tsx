// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { demoChoice, demoDesign } from "../../demoShop/demoShop";
import { keepWalkInFrame, sampleShopState, WebsitePage } from "./WebsitePage";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
afterEach(async () => { await act(async () => { root?.unmount(); }); root = null; document.body.innerHTML = ""; });

describe("a website's own page", () => {
  it("shows the same sample shop as /demo/ and the pictures: same words, colours, products and pages", () => {
    const demo = demoDesign(demoChoice({ starter: "starter-larder", style: "olive" }));
    const state: any = sampleShopState("starter-larder", "olive");
    expect(state.type).toBe("STUDIO_PREVIEW_STATE");
    expect(state.design.copy).toEqual(JSON.parse(JSON.stringify(demo.design.copy)));
    expect(state.design.themeBase).toEqual(JSON.parse(JSON.stringify(demo.design.themeBase)));
    expect(state.books.map((b: any) => b.id)).toEqual(demo.books.map((b) => b.id));
    expect(state.settings.info.name).toBe(demo.shopName);
    // Nothing of the owner's shop is left on in the frame.
    expect((sampleShopState("starter-commission", null) as any).settings.bookingsLive).toBe(false);
    expect(state.design.showUnderConstruction).toBe(false);
    expect((sampleShopState("starter-salon", null) as any).settings.bookingsLive).toBe(true);
  });

  it("keeps every step of a walk in the preview and out of the browser's Back button", () => {
    const calls: string[] = [], pushed = vi.fn();
    const win: any = { location: { href: "https://shop.example/?preview=true", origin: "https://shop.example" }, history: { pushState: pushed, replaceState: (_d: any, _t: string, u: string) => { calls.push(u); } } };
    keepWalkInFrame(win);
    keepWalkInFrame(win);
    win.history.pushState({}, "", "/collections/all?q=jam");
    win.history.replaceState({}, "", "/books/mug#top");
    expect(calls).toEqual(["/collections/all?q=jam&preview=true", "/books/mug?preview=true#top"]);
    expect(pushed).not.toHaveBeenCalled();
  });

  it("has the shop, Computer and Phone, Use this website, the sample shop's link and the colours, and no page buttons or menus", async () => {
    const box = document.createElement("div");
    document.body.append(box);
    root = createRoot(box);
    const onStyle = vi.fn(), onUse = vi.fn(), onClose = vi.fn();
    await act(async () => { root!.render(<WebsitePage overlay id="starter-larder" style="olive" onStyle={onStyle} onUse={onUse} onClose={onClose} />); });
    expect(box.querySelectorAll("select, nav").length).toBe(0);
    expect(box.querySelector("h2")?.textContent).toBe("Larder");
    expect(box.querySelector("a")?.getAttribute("href")).toBe("https://lmb-platform-prod.web.app/demo/?starter=starter-larder&style=olive&frame=1");
    const colours = [...box.querySelectorAll<HTMLElement>(".rp-site-colours [role=radio]")];
    expect(colours.length).toBe(4);
    await act(async () => { colours[2].click(); });
    expect(onStyle).toHaveBeenCalledTimes(1);
    const press = (label: string) => act(async () => { [...box.querySelectorAll("button")].find((b) => b.textContent?.trim() === label)!.click(); });
    await press("Phone");
    expect(box.querySelector(".rp-site-view")?.getAttribute("data-screen")).toBe("phone");
    await press("Use this website");
    expect(onUse).toHaveBeenCalledTimes(1);
    await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
