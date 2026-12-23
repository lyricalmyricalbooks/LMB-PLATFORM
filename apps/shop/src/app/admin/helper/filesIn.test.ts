import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { ai, data, asked } = vi.hoisted(() => ({ ai: vi.fn(), asked: [] as any[], data: { who: () => "o", keepsBills: vi.fn(() => true), costWaiting: vi.fn(async (): Promise<any> => null), newCosts: vi.fn(async (l: string[]) => l), products: async () => [], upload: async () => "u" } }));
vi.mock("./data", () => ({ helperData: data }));
vi.mock("./photos", () => ({ fileData: async () => ({ fileType: "image/png", fileData: "AA" }), smallImage: async () => "small", photoStart: (r: any, urls: string[]) => ({ prefill: { title: r.title, photos: urls.map((url) => ({ url })) }, review: { check: [] } }), PRODUCT_TYPES_FOR_AI: () => [], MAX_PHOTOS: 4 }));
vi.mock("../aiWriter", async (real) => ({ ...(await real<typeof import("../aiWriter")>()), askAi: (...a: unknown[]) => ai(...a) }));
const money = createRequire(import.meta.url)("../../../../functions/shopDo/money.js") as { opens: Record<string, any> };
// The server's own check, so a file can't ask for something it would refuse.
vi.mock("../shopHelper", () => ({ shopActionsApi: { call: async (body: any) => { asked.push(body); return { open: money.opens[body.request.action].plan({ now: Date.now() }, body.request) }; } } }));
import { bringIn, fileIs, importClosed, resetChat, takeFiles, useChat } from "./chat";

const chat = () => { let c!: ReturnType<typeof useChat>; renderToStaticMarkup(createElement(() => { c = useChat(); return null; })); return c; };
const said = () => chat().messages.filter((m) => m.from === "helper");
const csv = (name: string, text: string) => new File([text], name, { type: "text/csv" }), png = (name: string) => new File(["x"], name, { type: "image/png" });
const paper = (kind: string, over = {}) => ai.mockResolvedValueOnce({ kind, vendor: "Paper & Co", what: "Labels", date: "2026-12-19", due: "", total: "46.20", tax: "5.31", currency: "CAD", number: "R-2", ...over });
beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-12-22T15:00:00Z"), toFake: ["Date"] }); resetChat(); vi.clearAllMocks(); asked.length = 0; globalThis.URL.createObjectURL = () => "blob:x"; });

describe("a file dropped in the chat", () => {
  it("tells a list by its headings, without the AI, and opens its window on the owner's press", async () => {
    await takeFiles([csv("people.csv", "First Name,Last Name,Email,Accepts Email Marketing\nPriya,Shah,priya@example.com,yes\n")]);
    const card = said().at(-1)!;
    expect(card.file).toMatchObject({ kind: "customers", lines: 1, waits: true, name: "people.csv" });
    expect(ai).not.toHaveBeenCalled(); expect(asked).toEqual([]);
    expect(chat().importing).toBeNull();
    bringIn(card.id); expect(chat().importing).toMatchObject({ kind: "customers", from: card.id });
    importClosed(false); expect(said().at(-1)!.file!.status).toBeUndefined();
    bringIn(card.id); importClosed(true); expect(said().at(-1)!.file!.status).toBe("in");
  });
  it("writes down a bank file's costs, a dozen to a card, never what came in", async () => {
    await takeFiles([csv("dec.csv", `Date,Description,Debit,Credit,Balance\n${Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")},SHOP ${i},${i + 1}.00,,9`).join("\n")}\n2026-12-15,DEPOSIT,,50,59`)]);
    expect(asked.map((a) => a.request.lines.length)).toEqual([12, 2]);
    expect(said()[0].text).toContain("14 new costs"); expect(said()[0].text).toContain("1 line of money coming in");
  });
  it("makes a receipt a cost with its picture, or puts it on the one that waits", async () => {
    paper("receipt"); await takeFiles([png("r.png")]);
    expect(said().at(-1)!.open!.finish).toMatchObject({ run: "addExpense", args: { what: "Paper & Co: Labels", amount: 46.2, day: "2026-12-19", tax: 5.31 } });
    expect(said().at(-1)!.open!.finish!.args.file).toMatch(/r\.png$/);
    data.costWaiting.mockResolvedValueOnce({ what: "Labels", amount: 46.2, day: "2026-12-18" });
    paper("receipt"); await takeFiles([png("r2.png")]);
    expect(said().at(-1)!.open!.finish).toMatchObject({ run: "addReceipt" });
  });
  it("makes a bill one to pay, with its day, and asks for words when no amount can be read", async () => {
    paper("bill", { due: "2027-01-15" }); await takeFiles([png("b.png")]);
    expect(said().at(-1)!.open!.finish).toMatchObject({ run: "addBill", args: { supplier: "Paper & Co", due: "2027-01-15" } });
    paper("receipt", { total: "" }); await takeFiles([png("b.png")]);
    expect(said().at(-1)!.open).toBeUndefined(); expect(said().at(-1)!.text).toContain("can’t read the amount");
  });
  it("asks what it is when it can't tell, and reads it again as that", async () => {
    paper("unsure"); await takeFiles([png("x.png")]);
    const card = said().at(-1)!; expect(card.file).toMatchObject({ kind: "", sheet: false });
    ai.mockResolvedValueOnce({ supplier: "Clay", lines: [{ name: "Vase", qty: 3 }] });
    await fileIs(card.id, "delivery");
    expect(ai).toHaveBeenLastCalledWith("slipRead", expect.anything());
    expect(said().at(-1)!.stock!.lines).toHaveLength(1);
  });
  it("turns down the wrong card when the owner says it is something else", async () => {
    paper("receipt"); await takeFiles([png("x.png")]);
    const card = said().at(-1)!; paper("receipt", { due: "2027-01-02" });
    await fileIs(card.id, "bill");
    expect(said().find((m) => m.id === card.id)!.open!.finish!.status).toBe("dismissed");
    expect(said().at(-1)!.open!.finish!.run).toBe("addBill");
  });
  it("makes one product of several photos, and carries on past a file that fails", async () => {
    paper("product"); await takeFiles([png("1.png"), png("2.png")].slice(0, 1));
    ai.mockReset(); paper("product"); ai.mockRejectedValueOnce(new Error("Too big.")).mockResolvedValueOnce({ title: "Vase" });
    await takeFiles([png("1.png"), png("2.png"), new File(["x"], "r.pdf", { type: "application/pdf" })]);
    expect(said().some((m) => m.error === "r.pdf: Too big.")).toBe(true);
    expect(said().at(-1)!.product!.prefill.photos).toHaveLength(2);
  });
  it("keeps no costs where there are no books, and takes nothing it doesn't know", async () => {
    data.keepsBills.mockReturnValue(false); paper("receipt"); await takeFiles([png("x.png")]); expect(said().at(-1)!.text).toContain("stockroom’s books"); expect(asked).toEqual([]);
    data.keepsBills.mockReturnValue(true);
    await takeFiles([new File(["x"], "song.mp3", { type: "audio/mpeg" })]); expect(said().at(-1)!.text).toContain("can’t open song.mp3");
  });
});
