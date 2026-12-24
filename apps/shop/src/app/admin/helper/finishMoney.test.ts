import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { assembleParts, stitchState } from "@stockroom/merge-state.js";
import { MemoryStockroom } from "../stockroom/stockroomMemory";

const { it: world } = vi.hoisted(() => ({ it: { sells: "books", orders: [] as any[], settings: {} as any, turnedOn: null as unknown } }));
vi.mock("../api", () => ({ adminApi: { getAllBooks: async () => [], getSettings: async () => world.settings, getFirstWeek: async () => ({ sells: world.sells }), updateFirstWeek: async (change: unknown) => { world.turnedOn = change; } } }));
vi.mock("../ordersCache", () => ({ getOrdersCached: async () => world.orders, invalidateOrders: () => {} }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: {} }));
vi.mock("../messagesApi", () => ({ messagesData: {} }));
vi.mock("../Customers", () => ({ emailHash: async () => "" }));
for (const page of ["../eventsApi", "../rentalsApi"]) vi.doMock(page, () => ({}));
vi.mock("../givingApi", () => ({ givingAdmin: async () => ({}) }));
vi.mock("../membersApi", () => ({ membersAdmin: async () => ({}) }));
vi.mock("../bookingsApi", () => ({ bookingsAdmin: async () => ({}), readBookingsBetween: async () => [] }));

vi.mock("../stockroom/receiptUpload", () => ({ receiptProblem: (f: File) => (f.type.startsWith("image/") ? "" : "Add a picture or a PDF."), uploadReceipt: vi.fn(async (f: File) => { if (f.name === "lost.png") throw new Error("offline"); return `https://files.example/${f.name}`; }) }));
import { holdFile } from "./heldFiles";
import { costWaiting } from "./finishMoney";
import { stockroomApi } from "../stockroom/stockroomData";
import { createStockroomWriter, stockroomWriteApi } from "../stockroom/stockroomWrite";
import { taxRatesApi } from "../stockroom/taxRates";
import { canUndo, FINISHERS } from "./finish";
import { VIEWS } from "./showMoney";

const money = createRequire(import.meta.url)("../../../../functions/shopDo/money.js") as { opens: Record<string, any>; VIEWS: string[] };
const NOW = Date.parse("2026-12-22T15:00:00Z");
let mem: MemoryStockroom, turn = 0;
const state = (id: string): any => stitchState(assembleParts(mem.parts.get(id)!).parts);
const tc = (): any => JSON.parse(mem.settings.get("taxCenter") || "{}");
const put = (value: unknown) => mem.settings.set("taxCenter", JSON.stringify(value));
const costs = () => (tc().businessExpenses || []).filter((e: any) => !e.voided);
const records = async () => ({ books: Object.values(JSON.parse(mem.settings.get("catalog") || "{}")) as any[], states: Object.fromEntries([...mem.parts.keys()].map((id) => [id, state(id)])), taxCenter: tc(), invoiceSettings: null });
async function ask(action: string, request: Record<string, unknown> = {}) {
  const open = await money.opens[action].plan({ now: NOW }, { action, ...request }), { run, args } = open.finish, does = FINISHERS[run], id = `card${++turn}`;
  const saw: any = await does.check(args), row = (name: string) => saw.rows?.find(([n]: [string]) => n === name)?.[1];
  expect(new Set((saw.rows || []).map(([n]: [string]) => n)).size).toBe((saw.rows || []).length);
  expect([open.title, ...(saw.rows || []).flat(), saw.yes, saw.stop].join(" ")).not.toMatch(/undefined|NaN|\[object|null/);
  return { open, saw, row, args, yes: () => does.run(args, id), undo: () => does.undo!(args, id), undoable: canUndo({ run, args } as never) };
}
/** Does it, then puts it back: the books read the same as before. */
async function there(action: string, request: Record<string, unknown>) {
  const before = tc(), c = await ask(action, request);
  expect(c.saw.stop).toBeUndefined(); expect(c.row("You can")).toBe("Undo it");
  await c.yes();
  const after = tc();
  await c.undo();
  const lists = (t: any) => Object.fromEntries(["businessExpenses", "pendingExpenses", "recurring", "bills", "trips", "drives", "expenseRules"].map((k) => [k, [...(t[k] || [])].sort((a: any, b: any) => String(a.id).localeCompare(String(b.id)))]));
  expect(lists(tc())).toEqual(lists(before)); expect(tc().salesTaxReturns || {}).toEqual(before.salesTaxReturns || {}); expect(tc().tripBudgets || {}).toEqual(before.tripBudgets || {});
  return { c, after };
}
const spent = (id: number, desc: string, amount: number, date: string, over = {}) => ({ id, desc, vendor: "", cat: "Other", currency: "CAD", amount, origCurrency: "CAD", origAmount: amount, fxRate: 1, baseAmount: amount, date, ref: "", receipt: "", ...over });
beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  Object.assign(world, { sells: "books", orders: [], settings: {} });
  mem = new MemoryStockroom();
  mem.putCatalog([{ id: "mug", title: "Blue Mug", listPrice: 20, maxPrint: 100, productionCost: 500, currency: "CAD" }, { id: "zine", title: "Night Zine", author: "Ada Lovelace", listPrice: 10, maxPrint: 50, currency: "CAD", profitTiers: [{ revenueUpTo: null, artistPct: 50 }] }]);
  mem.putBook("mug", { hist: [], ledger: [], stores: [], invoices: [], stock: 100 });
  mem.putBook("zine", { hist: [{ id: 1, num: "S1", date: "2026-11-02", qty: 4, price: 10, channel: "Shop" }], ledger: [], stores: [], invoices: [], artistPayouts: [], revenue: 40, stock: 46 });
  put({ businessExpenses: [spent(1, "Bubble wrap", 42.5, "2026-12-01"), spent(2, "Bubble wrap", 12, "2026-12-10"), spent(3, "Train to Montreal", 90, "2026-10-04", { trip: "Montreal fair" })] });
  const writer = createStockroomWriter(mem.device());
  stockroomApi.load = records as never;
  stockroomWriteApi.saveBookState = (async (id: string, change: any) => writer.saveBookState(id, change)) as never;
  stockroomWriteApi.updateSetting = (async (key: string, change: any) => writer.updateSetting(key, change)) as never;
  taxRatesApi.expenseRatesFor = (async (items: any[]) => Object.fromEntries(items.map((i) => [`${i.currency}@${i.date}`, i.currency === "USD" ? 1.4 : 0]))) as never;
});

describe("the cards for the books", () => {
  it("writes down a cost once, with its own kind, and takes it away again", async () => {
    const { c, after } = await there("expense.log", { what: "Packing tape", amount: "$8.50", category: "Packaging Materials", tax_paid: 1 });
    expect(c.saw.yes).toMatch(/8\.50/); expect(after.businessExpenses[0]).toMatchObject({ desc: "Packing tape", amount: 8.5, cat: "Packaging Materials", taxPaid: 1, date: "2026-12-22" });
    const again = await ask("expense.log", { what: "Stamps", amount: 5 });
    await again.yes(); await again.yes();
    expect(costs().filter((e: any) => e.desc === "Stamps")).toHaveLength(1);
    expect((await ask("expense.log", { what: "Stamps", amount: 5 })).row("Careful")).toContain("already");
  });
  it("uses the day's rate for another currency, and says when there isn't one yet", async () => {
    const c = await ask("expense.log", { what: "Fonts", amount: 10, currency: "usd" });
    expect(c.row("In your books")).toMatch(/14\.00/);
    await c.yes(); expect(costs()[0]).toMatchObject({ currency: "USD", baseAmount: 14 });
    expect((await ask("expense.log", { what: "Paper", amount: 10, currency: "JPY" })).row("In your books")).toContain("once the rate");
  });
  it("writes down several, and leaves out one that is there already", async () => {
    const { c, after } = await there("expense.log_several", { lines: "2026-12-20, Canva, 16.99; 2026-12-21, Tape, 8; 2026-12-01, Bubble wrap, 42.50" });
    expect(c.saw.yes).toBe("Write down 2 costs"); expect(c.row("Left out")).toBe("1 cost already written down");
    expect(after.businessExpenses.map((e: any) => e.desc)).toEqual(expect.arrayContaining(["Canva", "Tape"])); expect(after.businessExpenses).toHaveLength(5);
    expect((await ask("expense.log_several", { lines: "Canva" })).saw.stop).toContain("Canva");
  });
  it("asks which cost when two could be meant, then changes just that one", async () => {
    expect((await ask("expense.change", { what: "bubble wrap", to_amount: 15 })).saw.stop).toContain("Which one");
    const { c, after } = await there("expense.change", { what: "bubble wrap", amount: 12, to_amount: 15, to_category: "Packaging Materials", tax_paid: 2 });
    expect(c.row("Amount")).toMatch(/12\.00 → .*15\.00/);
    expect(after.businessExpenses.find((e: any) => e.id === 2)).toMatchObject({ amount: 15, baseAmount: 15, cat: "Packaging Materials", taxPaid: 2 }); expect(after.businessExpenses.find((e: any) => e.id === 1).amount).toBe(42.5);
  });
  it("won't put back what someone changed since", async () => {
    const c = await ask("expense.change", { what: "train", to_amount: 95 });
    await c.yes();
    put({ ...tc(), businessExpenses: tc().businessExpenses.map((e: any) => (e.id === 3 ? { ...e, amount: 99 } : e)) });
    await expect(c.undo()).rejects.toThrow("changed since");
    expect(costs().find((e: any) => e.id === 3).amount).toBe(99);
  });
  it("deletes a cost and brings it back, but keeps a bill's payment", async () => {
    const { after } = await there("expense.delete", { what: "train" });
    expect(after.businessExpenses.filter((e: any) => !e.voided).map((e: any) => e.id)).toEqual([1, 2]);
    put({ ...tc(), businessExpenses: [spent(9, "Printer Co", 100, "2026-12-01", { fromBill: "b1" })] });
    expect((await ask("expense.delete", { what: "printer" })).saw.stop).toContain("bill you paid");
  });
  it("notes a cost to come, and clears the note when it comes", async () => {
    await (await ask("expense.expect", { what: "Table at the fair", about: 200, day: "2027-02-01" })).yes();
    expect(tc().pendingExpenses).toHaveLength(1);
    await there("expense.expected", { what: "table at the fair", do: "remind", day: "2027-01-20" });
    await there("expense.expected", { what: "table", do: "delete" });
    const { after } = await there("expense.expected", { what: "table", do: "came", amount: 210 });
    expect(after.pendingExpenses).toEqual([]); expect(after.businessExpenses[0].amount).toBe(210);
  });
  it("adds a repeating cost with what is due already, and takes both away", async () => {
    const { c, after } = await there("expense.repeat", { what: "Studio rent", amount: 400, every: "month", first_day: "2026-10-15" });
    expect(c.row("Written down now")).toBe("3 charges already due"); expect(after.businessExpenses.filter((e: any) => e.recurringId)).toHaveLength(3);
    await (await ask("expense.repeat", { what: "Studio rent", amount: 400, every: "month" })).yes();
    expect((await ask("expense.repeat", { what: "Studio rent", amount: 400, every: "month" })).saw.stop).toContain("already repeats");
    expect((await there("expense.repeat_change", { what: "rent", amount: 450 })).after.recurring[0].amount).toBe(450);
    expect((await there("expense.repeat_change", { what: "rent", do: "pause" })).after.recurring[0].paused).toBe(true);
    expect((await there("expense.repeat_change", { what: "rent", do: "delete" })).after.recurring).toEqual([]);
  });
  it("keeps a supplier's bill until it is paid, then counts it once", async () => {
    await (await ask("bill.add", { supplier: "Printer Co", amount: 300, due: "2027-01-10", number: "A-12" })).yes();
    expect((await ask("bill.add", { supplier: "printer co", amount: 300, due: "2027-01-10", number: "a-12" })).saw.stop).toContain("already there");
    expect((await there("bill.change", { supplier: "printer", to_due: "2027-01-20" })).after.bills[0].dueDate).toBe("2027-01-20");
    await there("bill.delete", { number: "A-12" });
    const { after } = await there("bill.paid", { supplier: "printer" });
    expect(after.bills[0].status).toBe("paid"); expect(after.businessExpenses.filter((e: any) => e.fromBill)).toHaveLength(1);
    await (await ask("bill.paid", { supplier: "printer" })).yes();
    expect((await ask("bill.paid", { supplier: "printer" })).saw.stop).toContain("already paid");
  });
  it("adds, renames and deletes a trip without losing its costs", async () => {
    await there("trip.add", { trip: "Halifax show", from: "2027-03-01", until: "2027-03-04", budget: 800 });
    await (await ask("trip.add", { trip: "Montreal fair", from: "2026-10-04", until: "2026-10-06" })).yes();
    const c = await ask("trip.change", { trip: "montreal", to_name: "Montreal book fair" });
    expect(c.undoable).toBe(false); expect(c.row("Its costs")).toContain("1 cost");
    await c.yes(); expect(costs().find((e: any) => e.id === 3).trip).toBe("Montreal book fair");
    await (await ask("trip.delete", { trip: "Montreal book fair" })).yes();
    expect(costs()).toHaveLength(3); expect(costs().find((e: any) => e.id === 3).trip || "").toBe("");
  });
  it("writes down a drive and a sorting rule", async () => {
    expect((await there("drive.add", { to: "Hamilton", distance: "42 km", why: "Fair" })).c.row("Distance")).toContain("84");
    await (await ask("drive.add", { to: "Hamilton", distance: 42 })).yes(); await there("drive.delete", { to: "hamilton" });
    await (await ask("expense.sort", { words: "Uline", category: "Packaging Materials" })).yes();
    expect((await ask("expense.log", { what: "Uline boxes", amount: 30 })).row("Kind")).toBe("Packaging Materials");
    expect((await there("expense.sort", { words: "uline", category: "Office Supplies" })).c.row("Go under")).toContain("→ Office Supplies");
    await there("expense.sort", { words: "uline", stop: "yes" });
  });
  it("marks the oldest finished return filed, then paid, and never the wrong one", async () => {
    expect((await ask("tax.filed")).saw.stop).toContain("don't collect sales tax");
    world.settings = { location: { state: "Ontario", country: "Canada" }, taxes: { setup: { country: "CA", registered: true, frequency: "quarterly", periodStart: "2026-04-01", doneAt: "2026-04-01" } } };
    world.orders = [{ id: "o1", createdAt: "2026-05-05T12:00:00Z", paidAt: "2026-05-05T12:00:00Z", paymentStatus: "paid", status: "paid", currency: "CAD", total: 113, subtotal: 100, taxAmount: 13, tax: 13, taxLabel: "HST 13%", taxLines: [{ name: "HST", rate: 13, amount: 13 }] }];
    const c = await ask("tax.filed", { confirmation: "9911" });
    expect(c.row("For")).toMatch(/Apr.*Jun/); expect(c.row("This")).toContain("yourself");
    expect((await ask("tax.filed", { period: "2026-Q4" })).saw.stop).toContain("no finished return");
    expect((await ask("tax.paid")).saw.stop).toContain("filed first");
    await c.yes(); expect(Object.values(tc().salesTaxReturns)[0]).toMatchObject({ confirmation: "9911" });
    expect((await ask("tax.filed")).row("For")).toMatch(/Jul.*Sep/);
    await there("tax.filed", { period: "2026-Q2", undo: "yes" });
    expect((await ask("money.show", { about: "tax" })).saw.rows.length).toBeGreaterThan(2);
  });
  it("lowers what stock is worth, and writes off what is gone", async () => {
    const { c } = await there("stock.write_down", { product: "mug", how_many: 10, worth_each: 2, why: "Faded", proof: "Photos" });
    expect(c.row("Cost this year")).toMatch(/30\.00/);
    const off = await ask("stock.write_down", { product: "mug", how_many: 5, thrown_away: "yes", why: "Water damage", proof: "Photos" });
    expect(off.undoable).toBe(false); expect(off.row("On hand")).toBe("100 → 95");
    await off.yes(); expect(state("mug").stock).toBe(95); expect(costs().some((e: any) => e.inventoryAdjustment)).toBe(true);
    expect((await ask("stock.write_down", { product: "mug", how_many: 500, thrown_away: "yes", why: "Fire", proof: "Photos" })).saw.stop).toBeTruthy();
  });
  it("settles an author's whole share, never another amount, in any kind of shop", async () => {
    const c = await ask("share.paid", { who: "ada lovelace" });
    expect(c.saw.stop).toBeUndefined(); expect(c.row("You paid them")).toMatch(/20\.00/);
    expect((await ask("share.paid", { who: "ada lovelace", amount: 5 })).saw.stop).toMatch(/comes to .*20\.00/);
    await c.yes(); expect((await ask("share.paid", { who: "night zine" })).saw.stop).toContain("settled already");
    await c.undo(); expect((await ask("share.paid", { who: "night zine" })).saw.stop).toBeUndefined();
    world.sells = "clothing"; expect((await ask("share.paid", { who: "ada" })).saw.stop).toBeUndefined();
  });
  it("sets what someone gets of each sale, and puts the old share back", async () => {
    const c = await ask("share.set", { product: "night zine", percent: "12.5%", who: "Bo Diaz" });
    expect(c.saw.yes).toBe("Set the share"); expect(c.row("Of the sale price")).toMatch(/→ 12\.5%$/); expect(c.row("Who")).toContain("Bo Diaz");
    const book = () => (JSON.parse(mem.settings.get("catalog")!) as any).zine, was = structuredClone(book());
    await c.yes(); expect(book()).toMatchObject({ author: "Bo Diaz", profitTiers: [{ revenueUpTo: null, artistPct: 12.5 }] });
    expect((await ask("share.set", { product: "night zine", percent: 12.5 })).saw.stop).toContain("already");
    await c.undo(); expect(book()).toEqual({ ...was, author: was.author ?? "", profitTiers: was.profitTiers ?? [] });
    await expect(ask("share.set", { product: "night zine" })).rejects.toThrow("percentage");
    world.sells = "clothing"; const other = await ask("share.set", { product: "night zine", percent: 10, who: "Bo" });
    expect(world.turnedOn).toBeNull(); await other.yes(); expect(world.turnedOn).toEqual({ sellsMakers: true });
  });
  it("shows every view the chat can ask for, with nothing to say yes to", async () => {
    expect(Object.keys(VIEWS)).toEqual(money.VIEWS);
    await (await ask("bill.add", { supplier: "Printer Co", amount: 300, due: "2026-12-10" })).yes();
    await (await ask("expense.repeat", { what: "Rent", amount: 400, every: "month" })).yes();
    for (const about of money.VIEWS) { const c = await ask("money.show", { about }); if (about === "tax") expect(c.saw.stop).toContain("sales tax"); else { expect([about, c.saw.yes, c.saw.stop]).toEqual([about, "", undefined]); expect(c.saw.rows.length).toBeGreaterThan(0); } }
    expect((await ask("money.show", { about: "year" })).row("Sales")).toMatch(/40\.00/);
    expect((await ask("money.show", { about: "costs", words: "bubble wrap" })).row("In all")).toMatch(/54\.50, 2 costs/);
    expect((await ask("money.show", { about: "costs", period: "2026-Q1" })).row("Costs")).toBe("None written down");
    expect((await ask("money.show", { about: "due" })).row("Printer Co")).toContain("was due");
    expect((await ask("money.show", { about: "shares" })).row("You owe in all")).toMatch(/20\.00/);
  });
});

describe("a receipt dropped in the chat", () => {
  const png = (name: string) => holdFile(new File(["x"], name, { type: "image/png" }));
  it("is kept with the cost it is for, and both go back together", async () => {
    const { after, c } = await there("expense.log", { what: "Labels", amount: 46.2, day: "2026-12-19", file: png("labels.png") });
    expect(c.row("Attached")).toBe("labels.png");
    expect(JSON.stringify(after.businessExpenses.find((e: any) => e.desc === "Labels"))).toContain("https://files.example/labels.png");
  });
  it("writes nothing when the picture can't be stored", async () => {
    const c = await ask("expense.log", { what: "Labels", amount: 46.2, file: png("lost.png") }), before = tc();
    await expect(c.yes()).rejects.toThrow("nothing was written down");
    expect(tc()).toEqual(before);
  });
  it("says so when the page was reloaded and the picture is gone", async () => {
    expect((await ask("expense.log", { what: "Labels", amount: 5, file: "99/gone.png" })).row("Careful")).toContain("picture is gone");
    expect((await ask("expense.receipt", { what: "Train" })).saw.stop).toContain("paperclip");
  });
  it("goes on the one cost that waits for it", async () => {
    expect(await costWaiting(90, "2026-10-06")).toEqual({ what: "Train to Montreal", amount: 90, day: "2026-10-04" });
    expect(await costWaiting(90, "2026-12-06")).toBeNull();
    const { after } = await there("expense.receipt", { what: "Train to Montreal", amount: 90, day: "2026-10-04", file: png("train.png") });
    expect(JSON.stringify(after.businessExpenses.find((e: any) => e.id === 3))).toContain("train.png");
    expect(after.businessExpenses).toHaveLength(3);
  });
  it("stays with a supplier's bill", async () => {
    const { after } = await there("bill.add", { supplier: "Paper & Co", amount: 46.2, due: "2027-01-15", file: png("bill.png") });
    expect(JSON.stringify(after.bills)).toContain("https://files.example/bill.png");
  });
  it("warns when a bank file repeats a cost under another name", async () => {
    expect((await ask("expense.log_several", { lines: ["2026-12-10, ULINE, 12.00", "2026-12-11, CANVA, 9.00"] })).row("Careful")).toContain("same day and amount");
  });
});
