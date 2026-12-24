// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ShippingOverview, fromPrice } from "./ShippingOverview";
import { RateEditor, blankRate } from "./RateEditor";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const profiles = [{ id: "general-profile", name: "General", zones: [{ id: "z", name: "Canada", countries: ["CA"], rates: [{ id: "r", type: "flat", base: 8, additional: 3 }] }] }];
const render = async (node: any) => { const el = document.createElement("div"); document.body.appendChild(el); await act(async () => createRoot(el).render(node)); return el; };

describe("shipping overview", () => {
  it("shows blocking issues with a Fix button and the profile's from price", async () => {
    const onFix = vi.fn();
    const issue = { id: "i1", severity: "block", label: "No price for the US", detail: "Add a zone.", profileId: "general-profile" } as any;
    const el = await render(h(ShippingOverview, { profiles, books: [{ id: "b" }], issues: [issue], liveRates: false, onFix, onOpenProfile: vi.fn(), onNewProfile: vi.fn(), onOpenProfiles: vi.fn(), onOpenCarrier: vi.fn() }));
    expect(el.textContent).toContain("1 thing stops customers buying");
    expect(el.textContent).toContain("from CA$8.00");
    await act(async () => (el.querySelector('[aria-label="Fix: No price for the US"]') as HTMLElement).click());
    expect(onFix).toHaveBeenCalledWith(issue);
    expect(fromPrice({ zones: [] })).toBeNull();
  });
});

describe("rate editor", () => {
  it("won't save without a name and price, then saves a cleaned rate", async () => {
    const onSave = vi.fn();
    const el = await render(h(RateEditor, { open: true, rate: blankRate("n"), zoneName: "Canada", otherNames: [], canDelete: false, onSave, onDelete: vi.fn(), onClose: vi.fn() }));
    const save = () => [...document.querySelectorAll("button")].find((b) => b.textContent === "Save rate") as HTMLElement;
    await act(async () => save().click());
    expect(onSave).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Give the rate a name");
    const set = async (i: HTMLInputElement, v: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(i, v); i.dispatchEvent(new Event("input", { bubbles: true })); });
    const inputs = [...document.querySelectorAll("input")] as HTMLInputElement[];
    await set(inputs[0], "Standard");
    await set(inputs[1], "10");
    await act(async () => save().click());
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].name).toBe("Standard");
    void el;
  });
});
