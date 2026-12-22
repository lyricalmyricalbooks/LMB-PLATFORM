// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const { ask, ai, data } = vi.hoisted(() => ({ ask: vi.fn(), ai: vi.fn(), data: { products: vi.fn(), upload: vi.fn(), adjust: vi.fn(), messages: vi.fn(), reply: vi.fn(), keepsBills: () => true, addBill: vi.fn() } }));
vi.mock("../shopHelper", () => ({ shopActionsApi: { call: (...a: unknown[]) => ask(...a) } }));
vi.mock("../aiWriter", () => ({ askAi: (...a: unknown[]) => ai(...a) }));
vi.mock("./data", () => ({ helperData: data }));
vi.mock("./photos", () => ({ fileData: async () => ({ fileType: "image/jpeg", fileData: "AA" }), smallImage: vi.fn(), photoStart: vi.fn(), PRODUCT_TYPES_FOR_AI: () => [], MAX_PHOTOS: 4 }));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { draftReply, readSlip, resetChat, say, sendReply, settle, settleStock, useChat, type HelperMessage } from "./chat";

function last(): HelperMessage {
  let chat!: ReturnType<typeof useChat>;
  renderToStaticMarkup(createElement(() => { chat = useChat(); return null; }));
  return chat.messages.at(-1)!;
}
const change = { id: "c1", status: "proposed", summary: "Change a price", changes: [], skipped: [] };

describe("the helper's conversation", () => {
  beforeEach(() => { resetChat(); vi.clearAllMocks(); });

  it("shows the change it is offered and makes it only on yes", async () => {
    ask.mockResolvedValueOnce({ change });
    await say("make the vase 20");
    expect(ask).toHaveBeenCalledTimes(1);
    ask.mockResolvedValueOnce({ change: { ...change, status: "done" } });
    await settle(last().id, "apply");
    expect(ask).toHaveBeenLastCalledWith({ op: "apply", id: "c1" });
    expect(last().change!.status).toBe("done");
  });

  it("says what went wrong in the server's words", async () => {
    ask.mockRejectedValueOnce(new Error("This month's limit is used up."));
    await say("anything");
    expect(last().error).toBe("This month's limit is used up.");
  });

  it("adds only the matched lines of a slip to stock, keeps the bill, and can take the stock back", async () => {
    ai.mockResolvedValue({ supplier: "Clay Co", number: "1", date: "", total: "30.00", currency: "CAD", lines: [{ name: "Bud vase", qty: 3 }, { name: "Glaze", qty: 1 }] });
    data.products.mockResolvedValue([{ id: "v", title: "Bud vase", trackInventory: true, stockLevel: 1 }]);
    data.adjust.mockResolvedValue({ ok: true });
    await readSlip(new File(["x"], "slip.jpg", { type: "application/pdf" }));
    expect(data.adjust).not.toHaveBeenCalled();
    await settleStock(last().id, "apply");
    expect(data.adjust).toHaveBeenCalledTimes(1);
    expect(data.adjust.mock.calls[0][2]).toEqual({ kind: "delta", delta: 3 });
    expect(data.addBill).toHaveBeenCalledTimes(1);
    await settleStock(last().id, "undo");
    expect(data.adjust.mock.calls[1][2]).toEqual({ kind: "delta", delta: -3 });
  });

  it("never sends a reply until Send, and sends it once", async () => {
    data.messages.mockResolvedValue([{ id: "m1", name: "Priya", status: "new", message: "When?" }]);
    ai.mockResolvedValue({ reply: "Soon." });
    await draftReply();
    expect(data.reply).not.toHaveBeenCalled();
    const id = last().id;
    await sendReply(id, "This week.");
    await sendReply(id, "This week.");
    expect(data.reply).toHaveBeenCalledTimes(1);
    expect(data.reply).toHaveBeenCalledWith("m1", "This week.");
  });
});
