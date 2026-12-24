// @vitest-environment jsdom
// Products › Filters: it fills itself from the products, saves only what the owner changed, and a failed save loses nothing.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getAllBooks: vi.fn(), getPublicSettings: vi.fn(), saveShopFilters: vi.fn(), turnOnShopFilters: vi.fn() }));
vi.mock("./api", () => ({ adminApi: api }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { default: Filters, tidyFilters } = await import("./FiltersPage");
const { NO_FILTER_SETTINGS } = await import("../features/site/catalogFilters");

const item = (id: string, price: number, colour: string, fabric: string) => ({
  id, title: id, kind: "clothing", status: "published", stock: 4, retailPrice: price, options: [{ name: "Colour", values: [colour] }],
  variants: [{ id: "v1", name: colour, price, stock: 4, options: { Colour: colour } }], kindFacets: { fabric: { name: "Fabric", values: [["~", fabric]] } },
});
const items = [item("a", 20, "Navy", "Cotton"), item("b", 80, "Moonstone", "Wool")];
let root: Root | null = null;
beforeEach(() => {
  api.getAllBooks.mockResolvedValue(items);
  api.getPublicSettings.mockResolvedValue({ design: { showCatalogControls: true } });
  api.saveShopFilters.mockReset().mockImplementation(async (f: any) => f);
  api.turnOnShopFilters.mockReset().mockResolvedValue(undefined);
});
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
const open = async () => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root!.render(h(Filters)));
  for (let i = 0; i < 5; i++) await act(async () => { await Promise.resolve(); });
};
const at = <T extends HTMLElement>(label: string) => document.querySelector(`[aria-label="${label}"]`) as T;
const press = (label: string) => act(async () => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === label)!.click());
const type = (label: string, value: string) => act(async () => {
  const field = at<HTMLInputElement>(label);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value);
  field.dispatchEvent(new Event(field.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
});

it("lists what the products have, and saves a switch, a name, a place and a shade", async () => {
  await open();
  expect(at("Show Fabric").getAttribute("aria-checked")).toBe("true");
  // The shade that fits no colour comes first.
  expect(document.querySelector(".fl-shade-name")?.textContent).toBe("Moonstone");
  await act(async () => at("Show Price").click());
  await type("Name shoppers see for Fabric", "Made of");
  await type("Colour for Moonstone", "grey");
  await press("Save changes");
  expect(api.saveShopFilters.mock.calls[0][0]).toMatchObject({ shown: { price: false }, names: { "d-fabric": "Made of" }, colours: { moonstone: "grey" } });
});

it("keeps only real changes: a blank or unchanged name follows the products again", () => {
  expect(tidyFilters({ ...NO_FILTER_SETTINGS, names: { "d-fabric": "Fabric", price: "  ", colour: "Shade" } }, items, {}).names).toEqual({ colour: "Shade" });
});

it("offers to turn filters on, and a failed save keeps the changes", async () => {
  api.getPublicSettings.mockResolvedValue({ design: {} });
  api.saveShopFilters.mockRejectedValue(new Error("offline"));
  await open();
  await press("Turn on filters");
  expect(api.turnOnShopFilters).toHaveBeenCalled();
  expect(document.body.textContent).not.toContain("doesn't show filters yet");
  await type("Name shoppers see for Fabric", "Made of");
  await press("Save changes");
  expect(at<HTMLInputElement>("Name shoppers see for Fabric").value).toBe("Made of");
});
