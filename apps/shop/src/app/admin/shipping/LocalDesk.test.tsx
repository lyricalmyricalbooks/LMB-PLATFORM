// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getSettings: vi.fn(), updateLocalFulfillment: vi.fn() }));
vi.mock("../api", () => ({ adminApi: api }));
import { useLocalFulfillmentDraft } from "../LocalFulfillmentSettings";
import { LocalDesk } from "./LocalDesk";

const HOME = { street: "18 Harbour Road", city: "Lunenburg", state: "NS", zip: "B0J 2C0", country: "Canada" };
const spot = (id: string, more: any = {}) => ({ id, enabled: true, name: `Spot ${id}`, price: 0, address: { ...HOME }, postalPrefixes: [], instructions: "", hours: "", estimate: "", ...more });
const zone = (id: string, more: any = {}) => ({ id, enabled: true, name: `Area ${id}`, price: 6, minimumSubtotal: 40, postalPrefixes: ["B0J"], postalCodes: [], instructions: "", estimate: "", ...more });
let box: HTMLElement, root: Root;
const Page = () => <LocalDesk draft={useLocalFulfillmentDraft()} />;
const show = async (localFulfillment: any, location: any = HOME) => { // null = no address yet
  api.getSettings.mockResolvedValue({ location, localFulfillment });
  root = createRoot(box); await act(async () => root.render(<Page />)); await act(async () => {});
};
const button = (text: string | RegExp) => [...document.querySelectorAll("button")].find((b) => (typeof text === "string" ? b.textContent === text : text.test(b.textContent || "")))!;
const press = (text: string | RegExp) => act(async () => { button(text).click(); });
const field = (label: string) => { const l = [...document.querySelectorAll("label")].find((x) => x.textContent === label)!; return document.getElementById(l.htmlFor) as HTMLInputElement; };
const type = (label: string, v: string) => act(async () => { const el = field(label); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, v); el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true })); });
const master = () => act(async () => { (box.querySelector('.rp-btile [role="switch"], .rp-btile input[type="checkbox"]') as HTMLElement).click(); });
const saved = () => api.updateLocalFulfillment.mock.calls.at(-1)![0];

beforeEach(() => { (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; box = document.body.appendChild(document.createElement("div")); api.updateLocalFulfillment.mockReset().mockImplementation(async (next: unknown) => next); });
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ""; });

it("shows each spot and area as a row, and what the shop's own postal code gets", async () => {
  await show({ enabled: true, pickupLocations: [spot("a")], deliveryZones: [zone("b")] });
  expect(box.textContent).toContain("Shoppers can collect from 1 spot or have it brought to 1 area nearby.");
  expect(button(/Spot a/).textContent).toBe("Spot a18 Harbour Road, LunenburgFree");
  expect(box.querySelector(".shn-offers")!.textContent).toContain("Area b");
  await type("Order total", "20");
  expect(box.querySelector(".shn-offers")!.textContent).not.toContain("Area b");
});

it("saves one spot from its own window and leaves the rest alone", async () => {
  await show({ enabled: true, pickupLocations: [spot("a"), spot("c")], deliveryZones: [zone("b")] });
  await press(/Spot a/); await type("Name shoppers see", "The studio"); await press("Save");
  expect(saved().pickupLocations.map((r: any) => r.name)).toEqual(["The studio", "Spot c"]);
  expect(saved().deliveryZones).toHaveLength(1);
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it("says what is missing at its box, and keeps the window open when saving fails", async () => {
  await show({ enabled: true, pickupLocations: [spot("a")], deliveryZones: [] });
  await press("Add an area");
  expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
  await press("Save");
  expect(api.updateLocalFulfillment).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain("List at least one area you deliver to.");
  await type("Name shoppers see", "Nearby"); await type("Postal areas", "B0J");
  api.updateLocalFulfillment.mockRejectedValueOnce(new Error("offline")); await press("Save");
  expect(field("Name shoppers see").value).toBe("Nearby");
  await press("Save");
  expect(saved().deliveryZones[0]).toMatchObject({ name: "Nearby", enabled: true });
});

it("turns pickup on with one press from the shop's address, and asks for the province without one", async () => {
  await show(undefined); await master();
  expect(saved()).toMatchObject({ enabled: true, pickupLocations: [{ enabled: true, price: 0, address: { city: "Lunenburg", state: "NS" } }] });
  await act(async () => root.unmount()); api.updateLocalFulfillment.mockClear();
  await show(undefined, null); await master();
  expect(api.updateLocalFulfillment).not.toHaveBeenCalled();
  await type("Province", "Nova Scotia"); await press("Save");
  expect(saved()).toMatchObject({ enabled: true, pickupLocations: [{ enabled: true, address: { state: "Nova Scotia" } }] });
});

it("pauses everything with one switch, and an edit does not end the pause", async () => {
  await show({ enabled: true, pickupLocations: [spot("a")], deliveryZones: [zone("b")] });
  await master(); expect(saved().enabled).toBe(false);
  await press(/Spot a/); await type("Name shoppers see", "The studio"); await press("Save");
  expect(saved()).toMatchObject({ enabled: false, pickupLocations: [{ name: "The studio" }] });
  await master(); expect(saved()).toMatchObject({ enabled: true });
});

it("saves nothing until every broken spot is fixed, and says what is left", async () => {
  await show({ enabled: true, pickupLocations: [{ id: "x", enabled: true, price: 0, address: HOME }, spot("y", { price: undefined })], deliveryZones: [] });
  expect(box.textContent).toContain("Hidden until this is fixed");
  await press(/Pickup spot.*Fix/); await type("Name shoppers see", "One"); await press("Save");
  expect(api.updateLocalFulfillment).not.toHaveBeenCalled();
  expect(box.textContent).toContain("Spot y: add a fee");
  await press(/Spot y/); await type("Pickup fee (CA$)", "0"); await press("Save");
  expect(saved().pickupLocations.map((r: any) => r.name)).toEqual(["One", "Spot y"]);
});

it("fills in the area around the shop with one press, and Enter saves", async () => {
  await show({ enabled: true, pickupLocations: [spot("a")], deliveryZones: [] });
  await press("Add an area"); await type("Name shoppers see", "Nearby"); await press("Add B0J, around your shop");
  await act(async () => { field("Name shoppers see").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
  expect(saved().deliveryZones[0]).toMatchObject({ name: "Nearby", postalPrefixes: ["B0J"] });
});

it("keeps a pause when the only spot is edited, and ends it when the only spot is switched on", async () => {
  await show({ enabled: false, pickupLocations: [spot("a")], deliveryZones: [] });
  await press(/Spot a/); await type("Name shoppers see", "The studio"); await press("Save");
  expect(saved()).toMatchObject({ enabled: false, pickupLocations: [{ name: "The studio" }] });
  await act(async () => root.unmount());
  await show({ enabled: false, pickupLocations: [spot("a", { enabled: false })], deliveryZones: [] });
  await press(/Spot a/); await act(async () => { (document.querySelector('[role="dialog"] [role="switch"]') as HTMLElement).click(); }); await press("Save");
  expect(saved()).toMatchObject({ enabled: true, pickupLocations: [{ enabled: true }] });
});

it("keeps a pause that is still saving when a spot is edited meanwhile", async () => {
  await show({ enabled: true, pickupLocations: [spot("a")], deliveryZones: [zone("b")] });
  let done = () => {}; api.updateLocalFulfillment.mockImplementationOnce((next: unknown) => new Promise((ok) => { done = () => ok(next); }));
  await master();
  await press(/Spot a/); await type("Name shoppers see", "The studio"); await press("Save");
  expect(api.updateLocalFulfillment).toHaveBeenCalledTimes(1);
  await act(async () => done());
  expect(saved()).toMatchObject({ enabled: false, pickupLocations: [{ name: "The studio" }] });
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});
