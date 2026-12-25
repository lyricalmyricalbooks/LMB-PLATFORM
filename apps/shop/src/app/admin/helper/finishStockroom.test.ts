import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { assembleParts, stitchState } from "@stockroom/merge-state.js";
import { MemoryStockroom } from "../stockroom/stockroomMemory";

const { it: world } = vi.hoisted(() => ({ it: { sells: "books", mails: [] as any[], links: [] as any[], pages: [] as any[], failSetting: "", site: [] as any[] } }));
vi.mock("../api", () => ({ adminApi: { getAllBooks: async () => [], getSettings: async () => ({}), getFirstWeek: async () => ({ sells: world.sells }) } }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: {} }));
vi.mock("../messagesApi", () => ({ messagesData: {} }));
vi.mock("../Customers", () => ({ emailHash: async () => "" }));
for (const page of ["../bookingsApi", "../eventsApi", "../rentalsApi", "../givingApi", "../membersApi"]) vi.doMock(page, () => ({}));
vi.mock("../inventoryApi", () => ({ inventoryApi: { adjustStock: async (...a: unknown[]) => { world.site.push(a); return { ok: true }; } } }));
vi.mock("../stockroom/stockistReceipt", () => ({ stockistReceiptApi: {
  sendNote: async (m: any) => { world.mails.push(m); return { to: m.to }; }, sendOrder: async (m: any) => { world.mails.push(m); return { to: m.to }; },
} }));
vi.mock("../stockroom/stockistPagesApi", () => ({ stockistPagesApi: {
  list: async () => world.pages, open: async (name: string) => { const p = { key: name.toLowerCase(), url: "https://shop.example/s/abc", count: null }; world.pages.push(p); return p; },
  close: async (name: string) => { world.pages = world.pages.filter((p) => p.key !== name.toLowerCase()); }, take: async () => ({ paid: false }), done: async () => { world.pages[0].count = null; },
} }));

import { invoiceCardPayApi } from "../stockroom/invoiceCardPay";
import { stockroomApi } from "../stockroom/stockroomData";
import { createStockroomWriter, stockroomWriteApi } from "../stockroom/stockroomWrite";
import { canUndo, FINISHERS, LATER } from "./finish";
import { STOCKROOM } from "./finishStockroom";
import { STOCKISTS } from "./finishStockists";
import { INVOICES } from "./finishInvoices";
import { MONEY } from "./finishMoney";
import { downloadFile } from "./downloads";
import { showMoney } from "./showMoney";
import { showCustomers, showOrder } from "./showPeople";
import { showGaps, showLeft, showReviews, showVisitors, switchWay } from "./showShop";
import { DELIVERY } from "./finishDelivery";
import { SETTINGS } from "./finishSettings";
import { EMAILS } from "./finishEmails";
import { EXTRAS } from "./finishExtras";

const need = createRequire(import.meta.url);
const plans = { ...need("../../../../functions/shopDo/stockroom.js").opens, ...need("../../../../functions/shopDo/stockists.js").opens } as Record<string, any>;
const NOW = Date.now();
let mem: MemoryStockroom, turn = 0;
const state = (id: string): any => stitchState(assembleParts(mem.parts.get(id)!).parts);
const records = async () => ({
  books: Object.values(JSON.parse(mem.settings.get("catalog") || "{}")) as any[], states: Object.fromEntries([...mem.parts.keys()].map((id) => [id, state(id)])),
  taxCenter: null, invoiceSettings: JSON.parse(mem.settings.get("invoiceSettings") || "null"),
});
/** Asked in the owner's words, planned by the server's own code, shown and finished by the browser's. */
async function ask(action: string, request: Record<string, unknown> = {}) {
  const open = await plans[action].plan({ now: NOW }, { action, ...request }), { run, args } = open.finish, does = FINISHERS[run], id = `card${++turn}`;
  const saw: any = await does.check(args), row = (name: string) => saw.rows?.find(([n]: [string]) => n === name)?.[1];
  return { open, saw, row, id, args, yes: () => does.run(args, id), undo: () => does.undo!(args, id), undoable: canUndo({ run, args } as never) };
}
beforeEach(() => {
  Object.assign(world, { sells: "books", mails: [], links: [], pages: [], site: [] });
  mem = new MemoryStockroom();
  mem.putCatalog([{ id: "mug", title: "Blue Mug", listPrice: 20, maxPrint: 100, currency: "CAD" }, { id: "zine", title: "Night Zine", listPrice: 10, maxPrint: 50, currency: "CAD" }]);
  const store = (over = {}) => ({ id: 1, name: "Corner Books", email: "corner@example.com", rate: 40, sent: 0, sold: 0, returned: 0, outstanding: 0, amountOwed: 0, ...over });
  mem.putBook("mug", { hist: [], ledger: [], stores: [store()], invoices: [] }); mem.putBook("zine", { hist: [], ledger: [], stores: [], invoices: [] });
  mem.settings.set("invoiceSettings", JSON.stringify({ name: "Lane Studio" }));
  const writer = createStockroomWriter(mem.device());
  stockroomApi.load = records as never;
  stockroomApi.setting = (async (key: string) => JSON.parse(mem.settings.get(key) || "null")) as never;
  stockroomWriteApi.saveBookState = (async (id: string, change: any) => writer.saveBookState(id, change)) as never;
  stockroomWriteApi.updateSetting = (async (key: string, change: any) => (key === world.failSetting ? { status: "failed", reason: "offline", message: "No connection." } : writer.updateSetting(key, change))) as never;
  invoiceCardPayApi.make = (async (a: any) => { world.links.push(a); return { url: "https://pay.example/1", token: "t", amount: a.amount, currency: a.currency }; }) as never;
});

describe("the stockroom's cards", () => {
  it("has a page's code behind every name the chat knows, and the same word on Undo", async () => {
    const all = { ...STOCKROOM, ...STOCKISTS, ...INVOICES, ...MONEY, downloadFile: downloadFile, showMoney: showMoney, showCustomers, showOrder, showVisitors, showGaps, showLeft, showReviews, switchWay, ...DELIVERY, ...SETTINGS, ...EMAILS, ...EXTRAS };
    expect(Object.keys(LATER).sort()).toEqual(Object.keys(all).sort());
    for (const [name, does] of Object.entries(LATER)) expect([name, !!does.undo]).toEqual([name, !!all[name].undo]);
  });
  it("only shows a question, with nothing to say yes to", async () => {
    const all = await ask("stock.show");
    expect(all.saw.yes).toBe(""); expect(all.row("In all")).toBe("2 products, 150 on hand");
    expect((await ask("stock.show", { product: "blue mugs" })).row("On hand")).toBe("100");
    expect((await ask("stock.show", { product: "kettle" })).saw.stop).toContain("can't find kettle");
  });
  it("adds copies that came in, once, and takes them off again", async () => {
    const c = await ask("stock.received", { product: "mugs", how_many: "12" });
    expect(c.row("On hand")).toBe("100 → 112");
    await c.yes(); await c.yes();
    expect((await ask("stock.show", { product: "mug" })).row("On hand")).toBe("112");
    await c.undo();
    expect((await ask("stock.show", { product: "mug" })).row("On hand")).toBe("100");
  });
  it("moves copies between places and back", async () => {
    const c = await ask("stock.move_place", { product: "mug", how_many: 10, to: "Market stall" });
    expect(c.row("Market stall")).toBe("10, a new place");
    await c.yes();
    expect((await ask("stock.show", { product: "mug" })).row("At Market stall")).toBe("10");
    expect((await ask("stock.move_place", { product: "mug", how_many: 11, from: "market stall" })).saw.stop).toContain("only 10");
    await (await ask("stock.close_place", { product: "mug", place: "market stall" })).yes();
    expect((await ask("stock.show", { product: "mug" })).row("At Market stall")).toBeUndefined();
  });
  it("keeps author copies for shops that sell books only", async () => {
    world.sells = "clothing";
    expect((await ask("stock.author_copies", { product: "zine", how_many: 2 })).saw.stop).toContain("sells books");
    world.sells = "books";
    const c = await ask("stock.author_copies", { product: "zine", how_many: 2 });
    expect(c.row("With the author")).toBe("0 → 2");
    await c.yes(); await c.undo();
    expect((await ask("stock.author_copies", { product: "zine", how_many: 1, back: "yes" })).saw.stop).toContain("has 0");
  });
  it("adds and corrects an item, and puts the old words back", async () => {
    await (await ask("stock.item_add", { name: "Tote", price: "15", made: 40 })).yes();
    const c = await ask("stock.item_change", { product: "tote", price: "$18" });
    expect(c.row("Price")).toMatch(/15\.00 → \D*18\.00/);
    await c.yes(); expect((await records()).books.find((b) => b.title === "Tote").listPrice).toBe(18);
    await c.undo(); expect((await records()).books.find((b) => b.title === "Tote").listPrice).toBe(15);
    expect((await ask("stock.item_add", { name: "tote" })).saw.stop).toBeTruthy();
  });
  it("writes a sale down at the usual price, takes it back, and voids one rung up by mistake", async () => {
    const c = await ask("sale.record", { product: "mug", how_many: 2, where: "at the fair" });
    expect(c.saw.yes).toMatch(/^Record \D*40\.00$/); expect(c.row("Where")).toBe("Fair or market");
    await c.yes(); expect(state("mug").hist).toHaveLength(1);
    await c.undo(); expect(state("mug").hist[0].voided).toBe(true);
    expect((await ask("sale.void", { product: "mug" })).saw.stop).toContain("can't find a sale");
    await (await ask("sale.record", { product: "mug", how_many: 3, price: 18 })).yes();
    const v = await ask("sale.void", { product: "mug" });
    expect(v.row("The sale")).toBe("3 × Blue Mug"); expect(v.undoable).toBe(false);
    await v.yes(); expect((await ask("stock.show", { product: "mug" })).row("On hand")).toBe("100");
    expect((await ask("sale.record", { product: "mug", how_many: 101 })).saw.stop).toContain("Only 100");
  });
  it("sends a supplier's order, then puts part of it away", async () => {
    expect((await ask("stock.order", { supplier: "Kiln Co", lines: "20 x mug at 6" })).saw.stop).toContain("email");
    const c = await ask("stock.order", { supplier: "Kiln Co", email: "kiln@example.com", lines: "20 x mug at 6; 5 x zine" });
    expect(c.open.finish.also).toEqual(["send"]); expect(c.undoable).toBe(false);
    expect(JSON.stringify([c.open.title, c.open.rows])).not.toContain("kiln@");
    await c.yes(); expect(world.mails[0]).toMatchObject({ to: "kiln@example.com", lines: [{ title: "Blue Mug", qty: 20 }, { title: "Night Zine", qty: 5 }] });
    await (await ask("stock.order_arrived", { lines: "8 x mug" })).yes();
    expect((await ask("stock.show", { product: "mug" })).row("On hand")).toBe("108");
    const rest = await ask("stock.order_close");
    expect(rest.row("Not coming")).toBe("12 × Blue Mug, 5 × Night Zine");
    await rest.yes(); expect((await ask("stock.order_arrived")).saw.stop).toContain("on its way");
  });
  it("says so when the email went but the order wasn't kept", async () => {
    const c = await ask("stock.order", { supplier: "Kiln Co", email: "kiln@example.com", lines: "1 x mug at 6" });
    world.failSetting = "supplierOrders";
    await expect(c.yes()).rejects.toThrow("The email went to Kiln Co"); world.failSetting = "";
  });
});

describe("stockists", () => {
  it("sends, sells and takes back, and every one can be undone", async () => {
    const sent = await ask("stockist.send", { stockist: "corner", product: "mug", how_many: 10 });
    expect(sent.row("On your shelf")).toBe("100 → 90"); await sent.yes(); await sent.yes();
    const sold = await ask("stockist.sold", { stockist: "corner", product: "mug", how_many: 4 });
    expect(sold.row("Yours")).toMatch(/48\.00/); await sold.yes();
    expect(state("mug").stores[0]).toMatchObject({ sent: 10, sold: 4, outstanding: 6, amountOwed: 48 });
    const back = await ask("stockist.returned", { stockist: "corner", product: "mug", how_many: 2 });
    expect(back.row("On your shelf")).toBe("90 → 92"); await back.yes();
    await expect(sent.undo()).rejects.toThrow("stays as it is");
    await back.undo(); await sold.undo(); await sold.undo();
    expect(state("mug").stores[0]).toMatchObject({ sold: 0, returned: 0, outstanding: 10, amountOwed: 0 });
    expect(state("mug").hist[0].voided).toBe(true);
    await sent.undo();
    expect((await ask("stock.show", { product: "mug" })).row("On hand")).toBe("100");
    expect((await ask("stockist.sold", { stockist: "corner", product: "mug", how_many: 1 })).saw.stop).toContain("has none");
  });
  it("sends a product they haven't had before with the details they already have", async () => {
    await (await ask("stockist.send", { stockist: "corner books", product: "zine", how_many: 5, commission: "35%" })).yes();
    expect(state("zine").stores[0]).toMatchObject({ name: "Corner Books", email: "corner@example.com", outstanding: 5 });
  });
  it("adds a stockist and changes one everywhere", async () => {
    expect((await ask("stockist.add", { stockist: "Harbour Gifts" })).saw.stop).toContain("which product");
    await (await ask("stockist.add", { stockist: "Harbour Gifts", products: "mug; zine", commission: 30 })).yes();
    const c = await ask("stockist.change", { stockist: "harbour", commission: "45", to_name: "Harbour House" });
    expect(c.row("They keep")).toBe("30% → 45%"); await c.yes();
    for (const id of ["mug", "zine"]) expect(state(id).stores.find((s: any) => s.name === "Harbour House").rate).toBe(45);
    await c.undo(); expect(state("zine").stores[0]).toMatchObject({ name: "Harbour Gifts", rate: 30 });
    expect((await ask("stockist.change", { stockist: "harbour", to_name: "corner books" })).saw.stop).toContain("already have");
  });
  it("opens their page and adds the count they sent", async () => {
    const c = await ask("stockist.page", { stockist: "corner" });
    expect(await c.yes()).toContain("https://shop.example");
    expect((await ask("stockist.count_add", { stockist: "corner" })).saw.stop).toContain("hasn't sent");
    await (await ask("stockist.send", { stockist: "corner", product: "mug", how_many: 5 })).yes();
    world.pages[0].count = { id: 77, at: NOW, copies: 2, paid: false, unpriced: 0, totals: [{ currency: "CAD", due: 24 }], lines: [{ bookId: "mug", title: "Blue Mug", sold: 2, price: 20, rate: 40 }] };
    const count = await ask("stockist.count_add", { stockist: "corner" });
    expect(count.row("Blue Mug")).toBe("2 sold"); await count.yes();
    expect(state("mug").stores[0]).toMatchObject({ sold: 2, amountOwed: 24 });
    await (await ask("stockist.page", { stockist: "corner", on: "no" })).yes(); expect(world.pages).toEqual([]);
  });
});

const invoice = async () => (await records()).states.mug.invoices as any[];
describe("invoices, quotes and repeats", () => {
  const bill = (over = {}) => ask("invoice.make", { person: "Ada Example", email: "ada@example.com", lines: "3 x mug; 1 x Wrapping at 5", tax: 0, ...over });
  it("keeps a person's name and address out of what the chat hears", async () => {
    const c = await bill();
    expect(JSON.stringify([c.open.title, c.open.rows, c.open.hint])).not.toMatch(/Ada|example\.com/);
    expect(c.row("For")).toBe("Ada Example, ada@example.com"); expect(c.row("Total")).toMatch(/65\.00/);
  });
  it("makes a draft, takes it away, and won't once it is sent", async () => {
    const c = await bill(); await c.yes(); expect(await invoice()).toHaveLength(1);
    await c.undo(); expect(await invoice()).toHaveLength(0);
    const again = await bill(); await again.yes(); await (await ask("invoice.sent", { who: "ada" })).yes();
    await expect(again.undo()).rejects.toThrow("stays");
  });
  it("makes and emails one in a single yes, with no Undo", async () => {
    const c = await bill({ send: "yes" }); expect(c.undoable).toBe(false); expect(c.saw.yes).toBe("Make and email it");
    await c.yes(); expect(world.mails[0]).toMatchObject({ to: "ada@example.com" }); expect((await invoice())[0].status).toBe("sent");
    expect((await bill({ send: "yes", email: "" })).saw.stop).toContain("no email");
  });
  it("bills a stockist's unpaid sales at their price, then marks it paid", async () => {
    await (await ask("stockist.send", { stockist: "corner", product: "mug", how_many: 10 })).yes();
    await (await ask("stockist.sold", { stockist: "corner", product: "mug", how_many: 4 })).yes();
    const c = await ask("invoice.make", { stockist: "corner", unpaid_sales: "yes", tax: 0 });
    expect(c.row("Total")).toMatch(/48\.00/); await c.yes();
    expect((await ask("invoice.make", { stockist: "corner", unpaid_sales: "yes", tax: 0 })).saw.stop).toContain("no unpaid sales");
    // The AI doesn't see who is a stockist: a person with a stockist's exact name is that stockist.
    const named = await ask("invoice.make", { person: "corner books", lines: "1 x Shelf space at 40", tax: 0 });
    await named.yes(); expect((await invoice()).at(-1)).toMatchObject({ billTo: "store", storeName: "Corner Books" }); await named.undo();
    await (await ask("invoice.sent", { who: "corner" })).yes();
    expect((await ask("stockist.show", { stockist: "corner" })).row("They owe you")).toMatch(/48\.00/);
    const paid = await ask("invoice.paid", { who: "corner" }); expect(paid.saw.yes).toMatch(/48\.00 is paid/); await paid.yes();
    expect((await invoice())[0].status).toBe("paid"); expect(state("mug").stores[0].amountOwed).toBe(0);
    expect((await ask("invoice.delete", { who: "corner" })).saw.stop).toBeTruthy();
  });
  it("asks which when a name has several, and finds one by the end of its number", async () => {
    await (await bill()).yes(); await (await bill()).yes();
    expect((await ask("invoice.send", { who: "ada" })).saw.stop).toContain("more than one");
    const num = (await invoice())[0].num, end = String(Number(/(\d+)$/.exec(num)![1]));
    await (await ask("invoice.send", { number: end })).yes(); expect(world.mails).toHaveLength(1);
  });
  it("changes, reminds, holds, links and copies", async () => {
    await (await bill({ send: "yes" })).yes();
    const c = await ask("invoice.change", { who: "ada", discount: 10, add_lines: "1 x zine" });
    expect(c.row("Total")).toMatch(/65\.00 → \D*67\.50/); await c.yes(); expect((await invoice())[0].status).toBe("sent");
    await (await ask("invoice.remind", { who: "ada" })).yes(); expect(world.mails.at(-1).to).toBe("ada@example.com"); expect((await invoice())[0].reminders).toHaveLength(1);
    const until = new Date(NOW + 5 * 864e5).toISOString().slice(0, 10);
    await (await ask("invoice.promised", { who: "ada", until })).yes(); expect((await invoice())[0].remindAfter).toBe(until);
    await (await ask("invoice.card_link", { who: "ada" })).yes(); expect(world.links[0]).toMatchObject({ amount: 67.5, currency: "CAD" });
    const copy = await ask("invoice.copy", { who: "ada" }); await copy.yes(); expect(await invoice()).toHaveLength(2); await copy.undo(); expect(await invoice()).toHaveLength(1);
    expect((await ask("invoice.show", { which: "unpaid" })).row("In all")).toMatch(/1 invoice/);
    await (await ask("invoice.delete", { who: "ada" })).yes(); expect(await invoice()).toHaveLength(0);
  });
  it("makes a quote, sends it, and turns it into an invoice", async () => {
    const q = await ask("quote.make", { person: "Ada Example", email: "ada@example.com", lines: "10 x mug at 15", tax: 0 });
    await q.yes(); await (await ask("quote.send", { who: "ada" })).yes(); expect(world.mails[0].to).toBe("ada@example.com");
    await expect(q.undo()).rejects.toThrow("stays");
    const no = await ask("quote.answer", { who: "ada", answer: "declined" }); await no.yes(); await no.undo();
    await (await ask("quote.answer", { who: "ada", answer: "accepted" })).yes(); expect((await invoice())[0]).toMatchObject({ status: "draft" });
    expect((await ask("quote.delete", { who: "ada" })).saw.stop).toBeTruthy();
  });
  it("sets up a repeat, pauses it and deletes it", async () => {
    const r = await ask("invoice.repeat", { person: "Ada Example", email: "ada@example.com", lines: "1 x mug", tax: 0, every: "month" });
    expect(r.open.finish.also).toEqual(["send"]); await r.yes();
    const p = await ask("invoice.repeat_change", { who: "ada", do: "pause" }); await p.yes(); await p.undo(); await p.yes();
    await (await ask("invoice.repeat_change", { who: "ada", do: "resume" })).yes();
    await (await ask("invoice.repeat_change", { who: "ada", do: "delete" })).yes();
    expect((await ask("invoice.repeat_change", { who: "ada", do: "pause" })).saw.stop).toContain("can't find");
  });
});
