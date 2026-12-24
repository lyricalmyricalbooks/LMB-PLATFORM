// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { LazyMotion, domAnimation } from "motion/react";

const save = vi.fn();
vi.mock("./accountHome", () => ({ saveAddresses: save }));
window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
const { AddressBook } = await import("./AddressBook");

const home = { name: "Maya", phone: "", street: "18 Alder Lane", unit: "", city: "Halifax", state: "NS", zip: "B3H 2N4", country: "Canada" };
const pier = { ...home, name: "Elin", street: "5 Pier Road" };
let root: any;
async function show(addresses: any[]) {
  const onSaved = vi.fn();
  const el = document.body.appendChild(document.createElement("div"));
  root = createRoot(el);
  await act(async () => root.render(<LazyMotion features={domAnimation}><AddressBook design={{}} addresses={addresses} name="Maya" onSaved={onSaved} /></LazyMotion>));
  return onSaved;
}
const button = (text: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").startsWith(text))!;
const click = (text: string) => act(async () => { button(text).click(); });
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ""; save.mockReset(); });

describe("the address book", () => {
  it("puts another address first", async () => {
    save.mockResolvedValue([pier, home]);
    const onSaved = await show([home, pier]);
    await click("Use this one first: Elin");
    expect(save).toHaveBeenCalledWith([pier, home]);
    expect(onSaved).toHaveBeenCalledWith([pier, home]);
  });
  it("removes one from its panel, and says so when it can't be saved", async () => {
    save.mockResolvedValue(null);
    const onSaved = await show([home, pier]);
    await click("Edit: Elin");
    await click("Remove this address");
    expect(save).toHaveBeenCalledWith([home]);
    expect(onSaved).not.toHaveBeenCalled();
    expect(document.querySelector('[role="alert"]')?.textContent).toMatch(/couldn't save your address/);
  });
  it("offers only adding when there is none", async () => {
    await show([]);
    expect(document.querySelectorAll("li")).toHaveLength(0);
    expect(button("Add an address")).toBeTruthy();
  });
});
