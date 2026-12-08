// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChooseLookWelcome } from "./ChooseLookWelcome";
import { startersForKind } from "../websiteChoice";
import { STARTER_SITES } from "../lookGallery";

// Every starter shown, as the control room does once each is ticked.
const ALL = { known: STARTER_SITES, hidden: [] };

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const mount = async (props: Record<string, unknown> = {}) => {
  const onDone = vi.fn(async () => {});
  const apply = vi.fn(async () => {});
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(ChooseLookWelcome, { publishes: "books", settings: { info: { name: "Moth Press" } }, onDone, apply, ...props })));
  await flush();
  return { onDone, apply };
};
const text = () => document.body.textContent || "";
const cards = (list: string) => [...document.querySelectorAll(`ul[aria-label='${list}'] [data-starter-card]`)].map(li => li.getAttribute("data-starter-card"));
const useOn = (id: string) => [...document.querySelectorAll(`[data-starter-card='${id}'] button`)].find(b => b.textContent?.trim() === "Use this") as HTMLButtonElement;
const button = (label: string) => [...document.querySelectorAll("button")].find(b => b.textContent?.trim() === label) as HTMLButtonElement;

describe("Choose your website (one website picker, step 4)", () => {
  it("shows the same starter cards as Online store: everybody gets the full list, with no shortlist and no categories", async () => {
    await mount({ starters: ALL });
    expect(text()).toContain("Welcome to Moth Press. Choose your website");
    const all = startersForKind("products", ALL);
    expect(all.length).toBe(STARTER_SITES.length);
    expect(cards("All websites")).toEqual(all);
    expect(document.querySelectorAll("ul.rp-website-grid").length).toBe(1);
    expect(text()).not.toMatch(/Picked for you|More websites|See every look|Quiet & classic|Bold & loud/);
    // Each card has a real picture and its colour versions.
    expect(document.querySelector(`[data-starter-card='${all[0]}'] img`)?.getAttribute("src")).toMatch(/starters\/thumbs\//);
    expect(document.querySelector(`[data-starter-card='${all[0]}'] [role=radiogroup]`)).not.toBeNull();
  });

  it("a services shop sees the starters made for appointments first", async () => {
    await mount({ publishes: "services", kind: "services", starters: ALL });
    const list = cards("All websites");
    expect(list.slice(0, 3)).toEqual(["starter-salon", "starter-workshop", "starter-commission"]);
    expect(list.length).toBe(STARTER_SITES.length);
  });

  it("Use this records the starter in the colour picked", async () => {
    const { onDone, apply } = await mount();
    const id = startersForKind("products")[0];
    const radios = document.querySelectorAll<HTMLButtonElement>(`[data-starter-card='${id}'] [role=radio]`);
    await act(async () => { radios[radios.length - 1].click(); });
    await act(async () => { useOn(id).click(); });
    await flush();
    expect(apply).toHaveBeenCalledTimes(1);
    const theme: any = (apply.mock.calls[0] as any[])[0];
    expect(theme.id).toBe(id);
    expect(theme.styleId || theme.style || "").not.toBe("");
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ theme: id }));
  });

  it("Skip for now takes the first of the list and says it was skipped", async () => {
    const { onDone } = await mount();
    await act(async () => { button("Skip for now").click(); });
    await flush();
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ theme: startersForKind("products")[0], skipped: true }));
  });

  it("opens on the website chosen before the shop was made, and setup mode shows it settled with no Use this", async () => {
    await mount({ chosen: { theme: "starter-larder" }, starters: ALL });
    expect(text()).toContain("Here's the website you chose");
    expect(cards("The website you chose")).toEqual(["starter-larder"]);
    expect(cards("All websites")).not.toContain("starter-larder");
    expect(text()).toContain("Or pick another");
    act(() => root?.unmount()); document.body.innerHTML = "";
    await mount({ chosen: { theme: "starter-larder" }, settled: true, starters: ALL });
    expect(text()).toContain("Your website: Larder");
    expect(useOn("starter-larder")).toBeUndefined();
  });

  it("setup mode has no shop to preview, so its cards have no Preview", async () => {
    await mount();
    expect(button("Preview")).toBeUndefined();
  });

  it("a refused pick never asks to sign in again, says the website is in the draft, and Try again repeats it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const refused = Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
    const onDone = vi.fn().mockRejectedValueOnce(refused).mockResolvedValue(undefined);
    const { apply } = await mount({ onDone, starters: ALL });
    await act(async () => { useOn("juniper-catalogue").click(); }); await flush();
    const alert = document.querySelector("[data-testid='website-pick-failed']")!;
    expect(alert.textContent).toMatch(/^“Catalogue” is in your draft, but this step couldn't be ticked off\. Your shop didn't accept the change\./);
    expect(alert.textContent).not.toMatch(/sign in/i);
    await act(async () => { button("Try again").click(); }); await flush();
    expect(apply).toHaveBeenCalledTimes(2);
    expect(onDone).toHaveBeenCalledTimes(2);
    expect(document.querySelector("[data-testid='website-pick-failed']")).toBeNull();
  });

  it("stayHere={true} keeps the owner in place instead of navigating to Studio", async () => {
    window.location.hash = "#overview";
    const { onDone } = await mount({ apply: undefined, stayHere: true });
    // Even without a custom apply, stayHere prevents #designer?yours=1 redirect
    expect(onDone).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("#overview");
  });
});
