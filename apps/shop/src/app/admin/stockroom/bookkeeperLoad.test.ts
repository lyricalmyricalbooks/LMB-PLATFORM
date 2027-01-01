// The accountant's desk (Team role "bookkeeper", BookkeeperDesk.tsx) reads the books as the owner's pages do, but takes
// the Tax centre from its key-free copy and never asks for the documents the stockroom's rules keep from the role.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, app: {}, db: {} }));
import { FIGURE_KEYS, bookkeeperTaxCopy } from "@stockroom/bookkeeper-copy.js";
import { loadForBookkeeper, taxCenterFromCopy, type StockroomReads } from "./stockroomData";
import { mileageYear } from "./mileage";
import { catchUpBookkeeper } from "./bookkeeperReports";
import { stockroomWriteApi } from "./stockroomWrite";

const TAX_CENTER = {
  settings: { baseCurrency: "CAD", geminiKey: "secret-gemini", rates: { USD_CAD: 1.37 } },
  businessExpenses: [{ id: 1, date: "2026-02-03", desc: "Paper", cat: "Printing", currency: "CAD", amount: 120, baseAmount: 120, receipt: "https://files.example/r.pdf", sourceSnippet: "Dear publisher" }],
};

function fakeReads(asked: string[]): StockroomReads {
  const settings: Record<string, unknown> = {
    catalog: JSON.stringify({ "salt-hours": { title: "Salt Hours", listPrice: 20 }, "test-book": { title: "Test", isTest: true } }),
    taxCentreForBookkeeper: JSON.stringify(bookkeeperTaxCopy(TAX_CENTER, "2026-05-01T00:00:00.000Z")),
  };
  return {
    flags: async () => ({ fs_mode_global: true }),
    setting: async (key) => { asked.push(key); if (!(key in settings)) throw Object.assign(new Error("denied"), { code: "permission-denied" }); return settings[key]; },
    oldSetting: async () => { throw Object.assign(new Error("denied"), { code: "PERMISSION_DENIED" }); },
    bookParts: async () => ({}),
    oldBook: async (id) => (id === "salt-hours" ? JSON.stringify({ hist: [{ qty: 2, price: 20, date: "2026-03-01" }] }) : null),
    submissions: async () => { asked.push("submissions"); return null; },
  };
}

describe("the accountant's books", () => {
  it("reads the catalogue, each item's records and the key-free Tax centre copy, and nothing else", async () => {
    const asked: string[] = [];
    const records = await loadForBookkeeper(fakeReads(asked));
    // The reports copy is one the role may read too; here it was never saved, and the books stand without it.
    expect(asked.sort()).toEqual(["catalog", "reportsForBookkeeper", "taxCentreForBookkeeper"]);
    expect(records.books.map((b) => b.id)).toEqual(["salt-hours"]);
    expect(records.states["salt-hours"]).toEqual({ hist: [{ qty: 2, price: 20, date: "2026-03-01" }] });
    expect(records.taxCenter).toEqual({
      settings: { baseCurrency: "CAD", rates: { USD_CAD: 1.37 } },
      businessExpenses: [{ id: 1, date: "2026-02-03", desc: "Paper", cat: "Printing", currency: "CAD", amount: 120, baseAmount: 120, receipt: "https://files.example/r.pdf" }], bookkeeperQuestions: [],
    });
    expect(JSON.stringify(records)).not.toContain("secret-gemini");
    expect(JSON.stringify(records)).not.toContain("Dear publisher");
  });

  it("counts till and fair tax as the owner does: their own rate, and what each item is", async () => {
    const reads = fakeReads([]), setting = reads.setting, itemTax = { "salt-hours": { kind: "book", group: "group:books", taxed: true } };
    reads.setting = async (key) => (key === "reportsForBookkeeper" ? JSON.stringify({ day: "2026-05-01", itemTax }) : setting(key));
    expect((await loadForBookkeeper(reads)).itemTax).toEqual(itemTax);
    const inPersonTax = { rate: "13", bookName: "HST ON", included: false };
    expect(taxCenterFromCopy(bookkeeperTaxCopy({ ...TAX_CENTER, settings: { ...TAX_CENTER.settings, inPersonTax } }))).toMatchObject({ settings: { inPersonTax } });
  });

  it("puts the owner's rate and what each item is in copies saved before they held them, once", async () => {
    const write = vi.spyOn(stockroomWriteApi, "updateSetting").mockImplementation(async (_k, change) => { const value = await change({ day: "2026-12-30" }); return { status: "saved", value, conflicts: [], merged: false }; });
    await catchUpBookkeeper({ settings: {} }, undefined);
    expect(write).not.toHaveBeenCalled();
    const itemTax = { novel: { kind: "book", group: "group:books", taxed: true } }, tc = { settings: { inPersonTax: { rate: "0" } } };
    await catchUpBookkeeper(tc, itemTax); await catchUpBookkeeper(tc, itemTax);
    expect(write.mock.calls.map(([key]) => key)).toEqual(["taxCenter", "reportsForBookkeeper"]);
    expect((await write.mock.results[1].value).value).toEqual({ day: "2026-12-30", itemTax });
    write.mockRestore();
  });

  it("an owner who never saved the Tax centre leaves it empty, not broken", () => {
    expect(taxCenterFromCopy(null)).toBeNull();
    expect(taxCenterFromCopy({})).toEqual({ settings: { baseCurrency: "CAD", rates: {} }, businessExpenses: [], bookkeeperQuestions: [] });
  });

  it("works out the drives as the owner's page does", () => {
    const tc = { ...TAX_CENTER, carYears: { "2026": { total: 1000, unit: "km", costs: 500 } }, drives: [{ id: "d1", date: "2026-03-01", from: "Home", to: "Fair", purpose: "Fair", distance: 100, unit: "km", roundTrip: false }] };
    const read = taxCenterFromCopy(bookkeeperTaxCopy(tc));
    expect(mileageYear(read, "2026", "CAD").deduction).toBe(50);
    expect(mileageYear(read, "2026", "CAD").deduction).toBe(mileageYear(tc, "2026", "CAD").deduction);
  });

  it("reads back every figure the owner's copy carries", () => {
    const parts = Object.fromEntries(FIGURE_KEYS.map((k: string) => [k, { "2026": { kept: k } }]));
    expect(taxCenterFromCopy(bookkeeperTaxCopy({ ...TAX_CENTER, ...parts }))).toMatchObject(parts);
  });

  it("the desk draws the money pages without their save handlers, so it offers no change", () => {
    const desk = readFileSync(new URL("../BookkeeperDesk.tsx", import.meta.url), "utf8");
    expect(desk).toContain("await stockroomApi.loadForBookkeeper()");
    expect(desk).not.toMatch(/onTaxCenter|onState|onSaved=/);
    expect(desk).not.toMatch(/stockroomWrite|saveTaxCenter/);
  });
});
