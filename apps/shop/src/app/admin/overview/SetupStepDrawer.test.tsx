// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  updateSettings: vi.fn(async () => {}),
  getShippingProfiles: vi.fn(async () => [] as any[]),
}));
const theme = vi.hoisted(() => ({ draftFieldUpdate: vi.fn(async () => {}) }));
vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../themeStore", () => theme);
vi.mock("../CustomDomainCard", () => ({ CustomDomainCard: () => h("p", null, "Domains here") }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { SetupStepDrawer, INLINE_STEPS } = await import("./SetupStepDrawer");

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const text = () => document.body.textContent || "";
const button = (label: string) => [...document.querySelectorAll("button")].find(b => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
const step = (id: string, title: string) => ({ id, title, why: "Why it matters.", action: "Go", kind: "auto", done: false, group: "sell" }) as any;

async function mount(id: string, title: string, settings: any = {}, services = false) {
  const props = { onShipping: vi.fn(async () => {}), onTick: vi.fn(), onChanged: vi.fn(), onOpenPage: vi.fn(), onClose: vi.fn() };
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(SetupStepDrawer, { step: step(id, title), settings, services, ...props })));
  await flush();
  return props;
}

describe("Setup steps inside the guide (calmer admin plan, choice F)", () => {
  it("covers exactly the five short steps", () => {
    expect([...INLINE_STEPS].sort()).toEqual(["address", "logo", "policies", "shipping", "taxes"]);
  });

  it("policies start from our wording, keep the owner's own words, and save in one go", async () => {
    const props = await mount("policies", "Add your store policies", { info: { name: "Moth Press" }, policies: { terms: "Our own terms.", accessibility: "Kept." } });
    const boxes = [...document.querySelectorAll("textarea")] as HTMLTextAreaElement[];
    expect(boxes).toHaveLength(4);
    expect(boxes.every(b => b.value.trim().length > 0)).toBe(true);
    expect(boxes[3].value).toBe("Our own terms.");
    await act(async () => { button("Save policies")!.click(); });
    await flush();
    const saved = (api.updateSettings.mock.calls[0] as any[])[0].policies;
    expect(Object.keys(saved).sort()).toEqual(["accessibility", "privacy", "returns", "shipping", "terms"]);
    expect(saved.terms).toBe("Our own terms.");
    expect(saved.accessibility).toBe("Kept.");
    expect(text()).toContain("Saved.");
    await act(async () => { button("Done")!.click(); });
    expect(props.onChanged).toHaveBeenCalledTimes(1);
    expect(props.onClose).toHaveBeenCalled();
  });

  it("a services shop writes only privacy and terms", async () => {
    await mount("policies", "Add your store policies", {}, true);
    expect(document.querySelectorAll("textarea")).toHaveLength(2);
  });

  it("tax asks the sales tax questions and saves the rates they call for; not yet ticks the step", async () => {
    const props = await mount("taxes", "Set up sales tax", { taxes: { rates: [] } });
    const click = async (label: string) => { await act(async () => { button(label)!.click(); }); await flush(); };
    expect(text()).toContain("Are you registered for GST/HST?");
    await click("Yes");
    for (let i = 0; i < 5; i++) await click("Next");
    expect(text()).toContain("Here's what your checkout will charge");
    await click("Save and start collecting");
    const taxes = (api.updateSettings.mock.calls[0] as any[])[0].taxes;
    expect(taxes.collect).toBe(true);
    expect(taxes.setup).toMatchObject({ country: "CA", registered: true });
    expect(taxes.rates.find((r: any) => r.region === "Ontario" && !r.kinds)?.rate).toBe("13");
    expect(props.onChanged).toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalled();
    act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks();

    const later = await mount("taxes", "Set up sales tax", { taxes: { rates: [] } });
    await click("Next");
    await click("Save");
    expect((api.updateSettings.mock.calls[0] as any[])[0].taxes.collect).toBe(false);
    expect(later.onTick).toHaveBeenCalledWith("taxes");
  });

  it("web address keeps the free one with one press, and closing without a save reads nothing again", async () => {
    const props = await mount("address", "Choose your web address");
    expect(text()).toContain("Domains here");
    act(() => button("Keep the free address")!.click());
    expect(props.onTick).toHaveBeenCalledWith("address");
    expect(props.onChanged).not.toHaveBeenCalled();
  });

  it("every panel keeps its full page one tap away", async () => {
    const props = await mount("logo", "Add your logo");
    act(() => button("More in Studio")!.click());
    expect(props.onOpenPage).toHaveBeenCalled();
  });
});
