// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getShippingProfiles: vi.fn(async () => [] as any[]),
  updateSettings: vi.fn(async (_c: any) => {}),
  createShippingProfile: vi.fn(async (p: any) => ({ id: "p1", ...p })),
}));
vi.mock("../api", () => ({ adminApi: api }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { ShippingStage } = await import("./ShippingStage");

let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; vi.clearAllMocks(); });
const flush = async () => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise(r => setTimeout(r, 0)); }); };
const text = () => document.body.textContent || "";
const button = (label: string) => [...document.querySelectorAll("button")].find(b => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
const complete = { street: "12 Queen Street", city: "Toronto", state: "ON", zip: "M5H 2N2", country: "Canada" };

async function mount(settings: any, onDone = vi.fn(async () => {})) {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(h(ShippingStage, { settings, onDone })));
  await flush();
  return onDone;
}

const price = (zone: string, flag = "") => document.querySelector(`input[aria-label="Delivery to ${zone}"${flag && ` ${flag}`}]`) as HTMLInputElement;

const street = (words: string) => act(() => {
  const label = [...document.querySelectorAll("label")].find((l) => l.textContent === "Street address")!;
  const input = document.getElementById(label.htmlFor)!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, words);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

describe("Get started: shipping (plan 17.11)", () => {
  it("a Canadian press sees its ship-from address, Canada's starter and the starter's prices", async () => {
    await mount({ location: complete });
    expect(text()).toContain("What should delivery cost?");
    expect(text()).toContain("12 Queen Street, Toronto, ON, M5H 2N2, Canada");
    expect(price("Canada").value).toBe("8.00");
    expect(price("everywhere else", "i").value).toBe("20.00");
  });

  it("confirming makes one shipping profile with the starter's zones, then records the starter", async () => {
    const onDone = await mount({ location: complete });
    await act(async () => { button("Save")!.click(); });
    await flush();
    expect(api.createShippingProfile).toHaveBeenCalledTimes(1);
    expect(api.createShippingProfile.mock.calls[0][0]).toMatchObject({ name: "Standard shipping" });
    expect(api.createShippingProfile.mock.calls[0][0].zones).toHaveLength(4);
    expect(onDone).toHaveBeenCalledWith({ at: expect.any(String), starter: "world" });
  });

  it("saves the owner's own prices and pick-up, with free delivery off when they turn it off", async () => {
    await mount({ location: complete });
    const input = price("Canada");
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "5,50"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    act(() => button("Add pick-up")!.click());
    act(() => (document.querySelector("[role=switch]") as HTMLElement).click());
    await act(async () => { button("Save")!.click(); });
    await flush();
    const rates = api.createShippingProfile.mock.calls[0][0].zones[0].rates;
    expect(rates[0].base).toBe(5.5);
    expect(rates[0].freeOver ?? null).toBeNull();
    expect(rates[1]).toMatchObject({ type: "pickup" });
  });

  it("a price that can't be read is named, and nothing is made", async () => {
    await mount({ location: complete });
    const input = price("Canada");
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "lots"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => { button("Save")!.click(); });
    expect(document.querySelector("[role=alert]")?.textContent).toContain("Enter a price for Canada");
    expect(api.createShippingProfile).not.toHaveBeenCalled();
  });

  it("if the step can't be saved after the profile is made, a retry doesn't make a second profile", async () => {
    const onDone = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    await mount({ location: complete }, onDone);
    await act(async () => { button("Save")!.click(); });
    await flush();
    await act(async () => { button("Save")!.click(); });
    await flush();
    expect(api.createShippingProfile).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenLastCalledWith({ at: expect.any(String), starter: "world" });
  });

  it("the starting-shipping list never offers Start empty, which hid the list with no way back", async () => {
    await mount({ location: complete });
    act(() => button("Something else")!.click());
    const values = [...document.querySelectorAll("select option")].map(o => (o as HTMLOptionElement).value);
    expect(values).not.toContain("blank");
  });

  it("a shop that already has shipping and its address passes the step by itself, making nothing new", async () => {
    api.getShippingProfiles.mockResolvedValueOnce([{ id: "old", name: "Standard" }]);
    const onDone = await mount({ location: complete });
    expect(text()).not.toContain("nothing new is added");
    expect(api.createShippingProfile).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ at: expect.any(String), skipped: true });
  });

  it("if passing by itself can't be saved, the step shows with Save and a plain message", async () => {
    api.getShippingProfiles.mockResolvedValueOnce([{ id: "old", name: "Standard" }]);
    const onDone = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    await mount({ location: complete }, onDone);
    expect(document.querySelector("[role=alert]")).not.toBeNull();
    await act(async () => { button("Save")!.click(); });
    await flush();
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it("a shop with prices but no full address is asked for it, and nothing else", async () => {
    api.getShippingProfiles.mockResolvedValueOnce([{ id: "old", name: "Standard" }]);
    const onDone = await mount({ location: { ...complete, street: "" } });
    expect(price("Canada")).toBeNull();
    await act(async () => { button("Save")!.click(); });
    expect(text()).toContain("Add the street address your orders ship from.");
    expect(onDone).not.toHaveBeenCalled();
    street("12 Queen Street");
    await act(async () => { button("Save")!.click(); });
    await flush();
    expect(api.updateSettings).toHaveBeenCalledWith({ location: expect.objectContaining({ street: "12 Queen Street", city: "Toronto", country: "Canada" }) });
    expect(api.createShippingProfile).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("a country that needs its shipping by hand makes nothing and says so", async () => {
    const onDone = await mount({ location: { ...complete, country: "Japan" } });
    expect(text()).toContain("starts empty");
    await act(async () => { button("Save")!.click(); });
    await flush();
    expect(api.createShippingProfile).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledWith({ at: expect.any(String), skipped: true });
  });

  it("a missing ship-from address is asked for here, named when left blank, and saved with the prices", async () => {
    const onDone = await mount({ location: { country: "Canada" } });
    expect(text()).toContain("Where do you send from?");
    await act(async () => { button("Save")!.click(); });
    expect(text()).toContain("Add the street address your orders ship from.");
    expect(text()).toContain("Add your postal code.");
    expect(api.createShippingProfile).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("a failed save keeps the step open with a plain message and records nothing", async () => {
    api.createShippingProfile.mockRejectedValueOnce(new Error("offline"));
    const onDone = await mount({ location: complete });
    await act(async () => { button("Save")!.click(); });
    await flush();
    expect(document.querySelector("[role=alert]")).not.toBeNull();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("setting shipping up later records the step as skipped", async () => {
    const onDone = await mount({ location: complete });
    await act(async () => { button("Not now")!.click(); });
    await flush();
    expect(api.createShippingProfile).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledWith({ at: expect.any(String), skipped: true });
  });
});
