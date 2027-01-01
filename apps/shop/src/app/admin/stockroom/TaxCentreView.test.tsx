// @vitest-environment jsdom
// Tax & Bookkeeping › Tax centre: what it leads with, typing the tax on several costs, telling it what you run, ticking a
// date off and back, the stock count, and an accountant who changes nothing.
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, app: {}, db: {} }));
let kept: Record<string, any> = {};
vi.mock("./stockroomWrite", async (real) => ({ ...(await real<object>()), stockroomWriteApi: { updateSetting: async (_k: string, change: (v: any) => any) => { kept = change(kept); return { status: "saved", value: kept, conflicts: [], merged: false }; } } }));
import { TaxCentreView } from "./TaxCentreView";
import { inPersonTaxInUse } from "./inPersonTax";
import { salesTaxReturns } from "./salesTaxReturns";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const settle = () => act(async () => { for (let i = 0; i < 15; i += 1) await Promise.resolve(); });
const click = async (el: Element | null | undefined) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click(); }); await settle(); };
const button = (words: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").trim().startsWith(words));
const tab = (words: string) => [...document.querySelectorAll(".rp-tc-bar button")].find((b) => b.textContent === words);
const type = async (el: Element | null | undefined, value: string) => { expect(el).toBeTruthy(); await act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value); el!.dispatchEvent(new Event("input", { bubbles: true })); }); };
const text = () => document.body.textContent || "";

const NOW = Date.parse("2026-12-24T17:00:00Z");
const cost = (id: number, desc: string, amount: number, more = {}) => ({ id, date: "2026-11-12", desc, amount, baseAmount: amount, currency: "CAD", cat: "Office Supplies", ...more });
const order = { id: "o1", orderId: "1001", createdAt: "2026-11-03T15:00:00Z", paidAt: "2026-11-03T15:00:00Z", paymentStatus: "paid", subtotal: 200, total: 226, tax: 26, taxLines: [{ name: "HST ON", cents: 2600 }] };
const START = () => ({ settings: { baseCurrency: "CAD" }, businessExpenses: [cost(1, "Tape", 113), cost(2, "Boxes", 226), cost(3, "Labels", 56.5, { taxPaid: 6.5 })],
  salesTaxReturns: { "ca-cra:2026-07-01": {} } });
const settings = { location: { country: "Canada", state: "ON" }, taxes: { setup: { country: "CA", registered: true, method: "regular", frequency: "quarterly", doneAt: "2026-10-05T12:00:00Z" } } };
const books = [{ id: "mug", title: "Mug", maxPrint: 100, productionCost: 500, listPrice: 20, currency: "CAD" }], states = { mug: { stock: 40, hist: [] as any[] } };

let sold: any[] = [];
function Page({ owner, shop }: { owner: boolean; shop: any }) {
  const [tc, setTc] = useState<Record<string, any>>(kept);
  const input = { books, states, taxCenter: tc, fxRateCache: {}, orders: [order] } as any;
  return <TaxCentreView settings={shop} orders={[order]} ledgerRows={sold} input={input} inPerson={inPersonTaxInUse(shop, tc, "CAD")} year="2026" currency="CAD" now={NOW} today="2026-12-24" services={false} onTaxCenter={owner ? setTc : undefined} />;
}
async function show(owner = true, shop: any = settings) {
  document.body.innerHTML = "";
  const host = document.body.appendChild(document.createElement("div"));
  await act(async () => { createRoot(host).render(<MemoryRouter><Page owner={owner} shop={shop} /></MemoryRouter>); });
  await settle();
}
beforeEach(() => { kept = START(); sold = []; states.mug.hist = []; });

describe("the Tax centre", () => {
  it("leads with the next return in three figures, and typing the tax on costs works it out again", async () => {
    await show();
    const boxes = () => [...document.querySelectorAll(".rp-tc-boxes dd")].map((d) => d.textContent?.replace(/[^\d.]/g, ""));
    expect(boxes()).toEqual(["26.00", "6.50", "19.50"]);
    expect(text()).toContain("2 costs have no tax typed in, about");
    await click(button("Add it"));
    await click([...document.querySelectorAll(".rp-tc-quick button")].find((b) => b.textContent === "Use 26.00"));
    await click([...document.querySelectorAll(".rp-tc-quick button")].filter((b) => b.textContent === "No tax").at(-1));
    await click(button("Save"));
    expect(kept.businessExpenses.map((e: any) => [e.taxPaid, e.noTax])).toEqual([[undefined, true], [26, false], [6.5, undefined]]);
    expect(boxes()).toEqual(["26.00", "32.50", "6.50"]);
    expect(text()).toContain("Comes back to you");
    expect(text()).not.toContain("no tax typed in");
  });

  it("counts the tax on till and fair sales, and the rate can be changed there", async () => {
    sold = [{ sourceType: "sale", sourceId: "mug", saleKey: "f1", date: "2026-11-20", baseAmount: 113, origCurrency: "CAD" }];
    states.mug.hist = [{ sheetsId: "f1", chan: "Book Fair" }];
    const charged = () => document.querySelector(".rp-tc-boxes dd")!.textContent?.replace(/[^\d.]/g, "");
    await show(true, { ...settings, taxes: { ...settings.taxes, rates: [{ country: "Canada", region: "Ontario", rate: "13", bookName: "HST ON" }] } });
    expect(charged()).toBe("39.00");
    expect(text()).toContain("1 till or fair sale counted with HST ON at 13%, in the prices");
    await click(button("What makes up these figures"));
    expect(text()).toContain("Till and fair sales, HST ON");
    await click(button("Close"));
    await click(button("Change"));
    await type(document.querySelector('.rp-money-form input[inputmode="decimal"]'), "5");
    await click(button("Save"));
    expect(kept.settings.inPersonTax).toMatchObject({ rate: "5", included: true });
    expect(charged()).toBe("31.38");
  });

  it("says what an older return left out, and never puts it on the next one", async () => {
    sold = [{ sourceType: "sale", sourceId: "mug", saleKey: "f1", date: "2026-08-20", baseAmount: 113, origCurrency: "CAD" }];
    states.mug.hist = [{ sheetsId: "f1", chan: "Book Fair" }];
    const shop = { ...settings, taxes: { setup: { ...settings.taxes.setup, doneAt: "2026-07-02T12:00:00Z" }, rates: [{ country: "Canada", region: "Ontario", rate: "13", bookName: "HST ON" }] } };
    const q3 = salesTaxReturns({ setup: shop.taxes.setup as any, home: "ON", services: false, orders: [], ledgerRows: [], states: {}, taxCenter: null, currency: "CAD", now: NOW }).find((r) => r.period.start === "2026-07-01")!;
    kept.salesTaxReturns = { [q3.key]: { filedAt: "2026-10-20T12:00:00Z", netCents: 0 } };
    await show(true, shop);
    expect(document.querySelector(".rp-tc-boxes dd")!.textContent).toContain("26.00");
    await click([...document.querySelectorAll(".rp-tc-past button")].find((b) => b.textContent!.includes(q3.period.label)));
    expect(text()).toMatch(/sent before tax on till and fair sales was counted here\. That tax comes to about \D*13\.00/);
  });

  it("asks what they run, then puts the income tax dates on the line; one can be ticked and put back", async () => {
    await show();
    expect(text()).not.toContain("Pay your 2026 income tax");
    await click(button("Add them"));
    await click(button("Just me"));
    expect(kept.incomeTax).toMatchObject({ runs: "me", since: "2026-12-24" });
    await click(button("Apr 30, 2027"));
    await click(button("I paid it"));
    expect(Object.keys(kept.incomeTax.done)).toEqual(["income:2026:pay"]);
    expect(text()).not.toContain("Pay your 2026 income tax");
    await click(button("Undo"));
    expect(text()).toContain("Pay your 2026 income tax");
  });

  it("counts the stock: a missing one is a cost of the year, and the stock itself is left alone", async () => {
    await show();
    await click(tab("Income tax"));
    await click(button("See the list"));
    await type(document.querySelector('[aria-label="Counted: Mug"]'), "38");
    await click(button("Save the count"));
    expect(kept.stockCounts["2026"]).toMatchObject({ value: 190, expected: 200, opening: null, items: { mug: 38 } });
    expect(states.mug.stock).toBe(40);
    expect(text()).toContain("Stock counted");
  });

  it("lets the accountant look and change nothing", async () => {
    await show(false);
    expect(button("Add it")).toBeUndefined(); expect(button("Add them")).toBeUndefined();
    await click(tab("Income tax"));
    for (const words of ["Just me", "See the list", "Pick", "Change which line"]) expect(button(words)).toBeUndefined();
    expect(button("Copy all")).toBeTruthy();
  });

  it("a shop that doesn't collect sales tax keeps its watch", async () => {
    await show(true, { location: settings.location, taxes: { setup: { country: "CA", registered: false } } });
    expect(text()).toContain("You don't collect sales tax yet");
    expect(document.querySelector(".rp-tc-boxes")).toBeNull();
  });
});
