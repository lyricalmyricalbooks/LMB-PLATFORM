// Receipt finder: many receipts kept and added in one save, attached to their costs, and safe to run twice.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, app: {}, db: {} }));
let kept: Record<string, any> = {}, saves = 0, refuse = false;
vi.mock("./stockroomWrite", async (real) => ({ ...(await real<object>()), stockroomWriteApi: { updateSetting: async (_k: string, change: (v: any) => any) => { if (refuse) throw new Error("offline"); saves += 1; kept = change(kept); return { status: "saved", value: kept, conflicts: [], merged: false }; } } }));
import { costIdOf, saveReceipts, type ToSave } from "./receiptSave";
import { blankExpense } from "./taxExpense";
import { taxRatesApi } from "./taxRates";

vi.spyOn(taxRatesApi, "expenseRatesFor").mockResolvedValue({});
const item = (id: string, more: Partial<ToSave> = {}): ToSave => ({ id, name: `Seller ${id}`, form: { ...blankExpense("CAD", "2026-11-01"), desc: `Thing ${id}`, vendor: `Seller ${id}`, amount: "12.50", cat: "Other" }, ...more });
const api = () => ({ file: vi.fn(async (id: string) => { if (id === "bad") throw new Error("gone"); return new File(["x"], "receipt.pdf"); }), doneAll: vi.fn(async (_ids: string[]) => {}) });
const upload = vi.fn(async (_f: File, now?: number) => `https://files.example/${now}`);
beforeEach(() => { kept = { businessExpenses: [{ id: 7, desc: "Clay", amount: 90, cat: "Other", date: "2026-11-02" }] }; saves = 0; refuse = false; upload.mockClear(); vi.spyOn(console, "error").mockImplementation(() => {}); });

describe("saving receipts", () => {
  it("adds them all in one save, each with a file of its own, then clears the emails", async () => {
    const a = api(), steps: number[] = [];
    const r = await saveReceipts([item("a"), item("b"), item("c"), item("d")], kept, { api: a, upload, onStep: (n) => steps.push(n) });
    expect(r).toMatchObject({ saved: ["a", "b", "c", "d"], failed: [], note: { tone: "ok" } });
    expect(saves).toBe(1);
    expect(kept.businessExpenses).toHaveLength(5);
    expect(new Set(upload.mock.calls.map((c) => c[1])).size).toBe(4);
    expect(steps.at(-1)).toBe(4);
    expect(a.doneAll).toHaveBeenCalledWith(["a", "b", "c", "d"]);
  });
  it("adds nothing twice when it runs again", async () => {
    await saveReceipts([item("a")], kept, { api: api(), upload });
    await saveReceipts([item("a")], kept, { api: api(), upload });
    expect(kept.businessExpenses.filter((e: any) => e.id === costIdOf("a"))).toHaveLength(1);
  });
  it("puts one on the cost it fits instead of making a new one", async () => {
    const r = await saveReceipts([item("a", { costId: "7" })], kept, { api: api(), upload });
    expect(kept.businessExpenses).toHaveLength(1);
    expect(JSON.stringify(kept.businessExpenses[0])).toContain("https://files.example/");
    expect(r.note.text).toContain("1 receipt attached");
  });
  it("leaves a receipt in the list when its cost was taken out on another device", async () => {
    const a = api(), r = await saveReceipts([item("a", { costId: "99" }), item("b")], kept, { api: a, upload });
    expect(r).toMatchObject({ saved: ["b"], failed: ["a"], note: { tone: "warn" } });
    expect(r.note.text).toContain("Seller a");
    expect(a.doneAll).toHaveBeenCalledWith(["b"]);
  });
  it("names one that can't be opened and leaves it in the list", async () => {
    const a = api(), r = await saveReceipts([item("a"), item("bad")], kept, { api: a, upload });
    expect(r).toMatchObject({ saved: ["a"], failed: ["bad"], note: { tone: "warn" } });
    expect(r.note.text).toContain("Seller bad");
    expect(a.doneAll).toHaveBeenCalledWith(["a"]);
  });
  it("clears no email when the books couldn't be saved", async () => {
    refuse = true;
    const a = api(), r = await saveReceipts([item("a")], kept, { api: a, upload });
    expect(r).toMatchObject({ saved: [], note: { tone: "error" } });
    expect(a.doneAll).not.toHaveBeenCalled();
  });
  it("remembers the category for that seller when asked", async () => {
    await saveReceipts([item("a", { always: true, form: { ...item("a").form, cat: "Travel" } })], kept, { api: api(), upload });
    expect(kept.expenseRules).toEqual([expect.objectContaining({ match: "Seller a", cat: "Travel" })]);
  });
  it("gives different receipts different numbers", () => {
    const ids = Array.from({ length: 500 }, (_, i) => costIdOf(`m1_${i}`));
    expect(new Set(ids).size).toBe(500);
    expect(ids.every(Number.isSafeInteger)).toBe(true);
  });
});
