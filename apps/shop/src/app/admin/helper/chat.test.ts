// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const { ask, ai, data } = vi.hoisted(() => ({ ask: vi.fn(), ai: vi.fn(), data: { off: vi.fn(), live: vi.fn(), photoSchema: vi.fn(), places: vi.fn(), products: vi.fn(), upload: vi.fn(), adjust: vi.fn(), messages: vi.fn(), reply: vi.fn(), keepsBills: () => true, addBill: vi.fn(), orders: vi.fn(), books: vi.fn(), reorder: vi.fn(), reorderTab: () => "reorder", pages: vi.fn(), settings: vi.fn(), searched: vi.fn(), who: () => "owner-1" } }));
vi.mock("../shopHelper", () => ({ shopActionsApi: { call: (...a: unknown[]) => ask(...a) } }));
vi.mock("../aiWriter", async (real) => ({ ...(await real<typeof import("../aiWriter")>()), askAi: (...a: unknown[]) => ai(...a) }));
vi.mock("./data", () => ({ helperData: data }));
vi.mock("./photos", () => ({ fileData: async () => ({ fileType: "image/jpeg", fileData: "AA" }), smallImage: vi.fn(), photoStart: vi.fn(), PRODUCT_TYPES_FOR_AI: () => [], MAX_PHOTOS: 4 }));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { takeStep, addPublish, ask as askHelper, askInChat, askInStudio, sayInStudio, siteWaiting, takePending, draftReply, readSlip, resetChat, say, sendReply, settle, settleStock, settleWrite, pickLine, readNotices, writeInChat, useChat, reportFor, planSale, improveSeo, readProductFile, importClosed, openMiss, sendMiss, newThread, openThread, removeThread, saveOwnerShortcut, removeOwnerShortcut, type HelperMessage } from "./chat";

function last(): HelperMessage {
  let chat!: ReturnType<typeof useChat>;
  renderToStaticMarkup(createElement(() => { chat = useChat(); return null; }));
  return chat.messages.at(-1)!;
}
const change = { id: "c1", status: "proposed", summary: "Change a price", changes: [], skipped: [] };

describe("the helper's conversation", () => {
  beforeEach(() => { resetChat(); vi.clearAllMocks(); ask.mockResolvedValue({ items: [] }); });

  it("shows the change it is offered and makes it only on yes", async () => {
    ask.mockResolvedValueOnce({ change });
    await say("make the vase 20");
    expect(ask).toHaveBeenCalledTimes(1);
    ask.mockResolvedValueOnce({ change: { ...change, status: "done" } });
    await settle(last().id, "apply");
    expect(ask).toHaveBeenLastCalledWith({ op: "apply", id: "c1" });
    expect(last().change!.status).toBe("done");
  });

  it("opens pages, products, orders and people itself, and none of it reaches the AI", async () => {
    const open = vi.fn(), around = { open, pages: [{ id: "discounts", label: "Discounts", path: "Marketing › Discounts" }, { id: "customers", label: "Customers", path: "Customers" }] };
    data.orders = vi.fn().mockResolvedValue([{ id: "o1", orderId: "1042" }]); data.books = vi.fn().mockResolvedValue([{ id: "mug", title: "Blue Mug", status: "published" }]);
    data.people = vi.fn().mockResolvedValue([{ name: "Ana Diaz", email: "ana@example.com" }, { name: "Bo Diaz", email: "bo@example.com" }]);
    for (const [words, place] of [["take me to discounts", "discounts"], ["discounts", "discounts"], ["open order 1042", "orders/o1"], ["open the blue mug", "products/mug"], ["open customer Ana", "customers/ana@example.com"]]) {
      await say(words, undefined, around);
      expect(open, words).toHaveBeenLastCalledWith(place);
    }
    open.mockClear();
    await say("where are my discounts?", undefined, around);
    await say("open customer Diaz", undefined, around);
    expect(last().report!.groups[0].rows.map((r) => r.open)).toEqual(["customers/ana@example.com", "customers/bo@example.com"]);
    await say("open customer Zed", undefined, around);
    expect(last().report!.title).toMatch(/^Nobody called zed/i);
    expect(open).not.toHaveBeenCalled(); expect(ask).not.toHaveBeenCalled();
    // Nor does a later ask carry them along.
    ask.mockResolvedValueOnce({ say: "Yes." });
    await say("is it going well", undefined, around);
    expect(ask).toHaveBeenCalledWith({ op: "ask", words: "is it going well" });
  });

  it("offers what comes next once it is made, only what this shop can do, and takes it back with an undo", async () => {
    const lower = { ...change, action: "product.update", changes: [{ product: "Vase", productId: "vase", variantId: "", field: "retailPrice", label: "Price", from: 20, to: 15 }] };
    const wait = () => new Promise((r) => setTimeout(r, 0));
    data.off.mockResolvedValue(["social", "wishlist"]); data.live.mockResolvedValue(["vase"]);
    ask.mockResolvedValueOnce({ change: lower });
    await say("make the vase 15");
    const { id } = last();
    ask.mockResolvedValueOnce({ change: { ...lower, status: "done" } });
    await settle(id, "apply"); await wait(); await wait();
    expect(last().next).toEqual([{ label: "Put it on the home page", op: "propose", request: { action: "site.products", title: "Now for less", products: ["vase"], where: "top" } }]);
    ask.mockResolvedValueOnce({ change: { ...change, id: "c2" } });
    await takeStep(id, last().next![0]);
    expect(ask).toHaveBeenLastCalledWith({ op: "propose", request: expect.objectContaining({ action: "site.products" }) });
    expect(last().change!.id).toBe("c2");
    ask.mockResolvedValueOnce({ change: { ...lower, status: "undone" } });
    await settle(id, "undo");
    // A product that isn't in the shop has nothing to tell.
    data.live.mockResolvedValue([]);
    ask.mockResolvedValueOnce({ change: { ...lower, status: "done" } });
    await settle(id, "apply"); await wait(); await wait();
    expect(last().next).toBeUndefined();
  });

  it("sends what was just said with a follow-up, and shows that the change it corrects was replaced", async () => {
    const line = { product: "Vase", productId: "vase", variantId: "", field: "retailPrice", label: "Price", from: 10, to: 20 };
    ask.mockResolvedValueOnce({ change: { ...change, changes: [line] } });
    await say("make the vase 20");
    const { id } = last();
    ask.mockResolvedValueOnce({ change: { ...change, id: "c2" }, replaced: ["c1"] });
    await say("make it 18 instead");
    expect(ask).toHaveBeenLastCalledWith({ op: "ask", words: "make it 18 instead", waiting: ["c1"], before: [{ asked: "make the vase 20", got: "Change, waiting for a yes: Change a price. Vase (vase) retailPrice: 20" }] });
    await settle(id, "dismiss");
    expect(last().change!.id).toBe("c2");
  });

  it("tells Colophon about a wrong answer only when asked to, with what it said", async () => {
    ask.mockResolvedValueOnce({ change });
    await say("make the vase 20");
    const { id } = last();
    await sendMiss(id, "x");
    expect(ask).toHaveBeenCalledTimes(1);
    openMiss(id, true);
    ask.mockRejectedValueOnce(new Error("Try later."));
    await sendMiss(id, "The jug");
    expect(last()).toMatchObject({ miss: "open", missError: "Try later." });
    ask.mockResolvedValueOnce({});
    await sendMiss(id, " The jug ");
    expect(ask).toHaveBeenLastCalledWith({ op: "miss", asked: "make the vase 20", said: "Change a price", want: "The jug" });
    expect(last().miss).toBe("sent");
  });

  it("answers a how-to from the help article without calling the helper, until told that wasn't meant", async () => {
    const entry = { id: "shipping", topic: "Selling", question: "How do I set my shipping prices?", answer: ["Open Settings."] };
    await say("how do I set shipping prices", () => entry);
    expect(ask).not.toHaveBeenCalled();
    expect(last().help).toEqual({ entry, words: "how do I set shipping prices" });
    ask.mockResolvedValueOnce({ say: "Which place?" });
    await askHelper("how do I set shipping prices");
    expect(last().text).toBe("Which place?");
  });

  it("hands words from the Help page to the chat once", () => {
    askInChat("  how do I get paid? ");
    expect(takePending()).toBe("how do I get paid?");
    expect(takePending()).toBe("");
  });

  it("makes a report only for plain asks, and leaves the rest to the helper", () => {
    expect(["How was my week?", "What should I restock?", "which orders need me", "What do I need to ship today?", "what am I running low on", "How did last week go?", "Plan a sale", "Improve my SEO", "get found on Google"].map(reportFor)).toEqual(["week", "restock", "orders", "orders", "restock", "week", "sale", "seo", "seo"]);
    for (const more of ["How was my week compared to last year?", "Restock the mug to 20", "Plan a sale on mugs", "start a sale", "Improve my SEO for the mug"]) expect(reportFor(more)).toBeNull();
  });

  it("answers an everyday question from the records, tells the next ask what it said, and asks the AI when it can't", async () => {
    data.books.mockResolvedValue([{ id: "mug", title: "Mug", status: "published", trackInventory: true, stockLevel: 3 }]);
    await say("How many mugs do I have left?");
    expect(last().report!.title).toBe("Mug"); expect(ask).not.toHaveBeenCalled();
    ask.mockResolvedValueOnce({ say: "Which size?" });
    await say("set it to 20");
    expect(ask).toHaveBeenCalledWith({ op: "ask", words: "set it to 20", before: [{ asked: "How many mugs do I have left?", got: "Mug; In your shop: 3 left" }] });
    ask.mockResolvedValueOnce({ say: "You have no teapots." });
    await say("How many teapots do I have left?");
    expect(last().text).toBe("You have no teapots.");
    data.books.mockRejectedValueOnce(new Error("offline")); ask.mockResolvedValueOnce({ say: "Three." });
    await say("How many mugs do I have left?");
    expect(last().text).toBe("Three.");
  });

  it("answers a report from the shop's records without asking the AI", async () => {
    data.reorder.mockResolvedValue([]);
    await say("What should I restock?");
    expect(last().report!.title).toBe("Nothing to restock");
    expect(ask).not.toHaveBeenCalled();
    expect(ai).not.toHaveBeenCalled();
  });

  it("only proposes the sale it plans, and says so when nothing has stalled", async () => {
    data.orders.mockResolvedValue([]); data.books.mockResolvedValue([]);
    await planSale();
    expect(ask).not.toHaveBeenCalled();
    data.books.mockResolvedValue([{ id: "p", title: "Print", status: "published", retailPrice: 45, stockLevel: 9, trackInventory: true, createdAt: "2020-01-01T00:00:00Z" }]);
    ask.mockResolvedValueOnce({ change });
    await planSale();
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask).toHaveBeenCalledWith({ op: "propose", request: expect.objectContaining({ action: "sale.start", productIds: ["p"], percentOff: 30 }) });
    expect(last().change).toEqual(change);
  });

  it("writes Google words as one change to say yes to, and moves on to other products next time", async () => {
    const book = (id: string) => ({ id, title: `Mug ${id}`, slug: id, status: "published", retailPrice: 20, description: "A stoneware mug glazed in moss green and thrown by hand", photos: [{ url: "u", altText: "A green mug" }] });
    data.books.mockResolvedValue([book("a")]); data.pages.mockResolvedValue([]); data.orders.mockResolvedValue([]); data.searched.mockResolvedValue(null);
    data.places.mockResolvedValue({ collections: [], services: [], events: [] });
    data.settings.mockResolvedValue({ info: { name: "Kiln", description: "Mugs, bowls and plates thrown by hand in our studio in Halifax since 2019." }, design: { copy: { siteDefaultTitle: "Kiln: mugs made by hand" } } });
    const metaDescription = "A hand-thrown stoneware mug in a moss green glaze, made in small batches for tea, coffee and slow mornings.";
    ai.mockResolvedValue({ metaTitle: "Ignored: the title is fine", metaDescription });
    ask.mockResolvedValueOnce({ change });
    await improveSeo();
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask).toHaveBeenCalledWith({ op: "propose", request: { action: "search.words", items: [{ kind: "product", id: "a", description: metaDescription }] }, routine: "search-look" });
    expect(last()).toMatchObject({ change, report: { title: "1 of 2 pages ready for Google" } });
    await improveSeo();
    expect(ai).toHaveBeenCalledTimes(1);
    expect(last().change).toBeUndefined();
  });

  it("shows the home page's words as Google gets them, and is honest when there is nothing to write about", async () => {
    data.books.mockResolvedValue([{ id: "z", title: "Moss green stoneware mug, thrown by hand", slug: "z", status: "published", retailPrice: 20, metaDescription: "A hand-thrown stoneware mug in a moss green glaze, made in small batches for tea, coffee and slow mornings.", description: "A stoneware mug glazed in moss green and thrown by hand in our studio", photos: [{ url: "u", altText: "A green mug" }] }]); data.pages.mockResolvedValue([]); data.orders.mockResolvedValue([]); data.searched.mockResolvedValue(null);
    data.places.mockResolvedValue({ collections: [], services: [], events: [] });
    data.settings.mockResolvedValue({ info: { name: "Kiln" }, location: { city: "Halifax" }, design: { copy: { siteDefaultTitle: "{name} — Independent shop" } } });
    ai.mockResolvedValue({ seoTitle: "Kiln: mugs thrown by hand in Halifax", metaDescription: "Mugs, bowls and plates thrown by hand in our studio in Halifax, glazed in small batches and sent across Canada." });
    ask.mockResolvedValueOnce({ change: { ...change, action: "search.words", changes: [{ key: "home:home:title", kind: "home", product: "Home page", label: "Google title", from: "{name} — Independent shop", to: "Kiln: mugs" }] } });
    await improveSeo();
    expect(last().change!.changes[0].show!.from).toBe("Kiln — Independent shop");
    await say("Write introductions for my collections");
    expect(last().text).toContain("You have no collections yet");
  });

  it("sends only what was ticked, and tells the Search page beside it to look again", async () => {
    ask.mockResolvedValueOnce({ change: { ...change, action: "search.words" } });
    await say("get found on google");
    const heard = vi.fn(); window.addEventListener("colophon:search-words", heard, { once: true });
    ask.mockResolvedValueOnce({ change: { ...change, action: "search.words", status: "done" } });
    await settle(last().id, "apply", [{ key: "home:home:title", to: "Kiln, Halifax" }]);
    expect(ask).toHaveBeenLastCalledWith({ op: "apply", id: "c1", picks: [{ key: "home:home:title", to: "Kiln, Halifax" }] });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("opens a spreadsheet to check, and reads a price list into one first", async () => {
    const chat = () => { let c!: ReturnType<typeof useChat>; renderToStaticMarkup(createElement(() => { c = useChat(); return null; })); return c; };
    const sheet = new File(["Title"], "stock.csv", { type: "text/csv" });
    await readProductFile(sheet);
    expect(chat().importing).toEqual({ file: sheet, kind: "products" });
    expect(ai).not.toHaveBeenCalled();
    importClosed(2);
    expect(chat().importing).toBeNull();
    expect(last().text).toContain("2 new products are saved as drafts");
    ai.mockResolvedValueOnce({ prices: "cost", lines: [{ name: "Taper", sku: "", price: "", description: "" }] });
    await readProductFile(new File(["x"], "list.pdf", { type: "application/pdf" }));
    expect(chat().importing!.file.name).toBe("list.csv");
    expect(last().text).toContain("what you pay");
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

  it("asks which message when several are waiting", async () => {
    data.messages.mockResolvedValue([{ id: "m1", name: "Priya", status: "new", message: "When?" }, { id: "m2", name: "Sam", status: "read", message: "Refund?" }]);
    await draftReply();
    expect(last().waiting!.map((v) => v.name)).toEqual(["Priya", "Sam"]);
    expect(ai).not.toHaveBeenCalled();
  });

  it("adds a line the owner has matched by hand", async () => {
    ai.mockResolvedValue({ lines: [{ name: "Blue glaze pot", qty: 2 }] });
    data.products.mockResolvedValue([{ id: "v", title: "Bud vase", trackInventory: true, stockLevel: 1 }]);
    data.adjust.mockResolvedValue({ ok: true });
    await readSlip(new File(["x"], "slip.pdf", { type: "application/pdf" }));
    pickLine(last().id, 0, "v:");
    await settleStock(last().id, "apply");
    expect(data.adjust.mock.calls[0].slice(0, 3)).toEqual(["v", null, { kind: "delta", delta: 2 }]);
  });

  it("puts a draft on the page only when used, can take it back, and says when the page has gone", async () => {
    const undo = vi.fn();
    const use = vi.fn().mockReturnValueOnce(undo).mockReturnValue(null);
    const writeJob = { ask: "Write it", draft: async () => ({ lines: [{ label: "Description", text: "A vase." }], use }) };
    await writeInChat(writeJob);
    expect(use).not.toHaveBeenCalled();
    settleWrite(last().id, "use");
    expect(last().write!.status).toBe("used");
    settleWrite(last().id, "undo");
    expect(undo).toHaveBeenCalled();
    await writeInChat(writeJob);
    settleWrite(last().id, "use");
    expect(last().write!.status).toBe("gone");
  });

  it("keeps the conversation over a reload, and marks a stock change that was cut off", async () => {
    ai.mockResolvedValue({ lines: [{ name: "Bud vase", qty: 3 }] });
    data.products.mockResolvedValue([{ id: "v", title: "Bud vase", trackInventory: true, stockLevel: 1 }]);
    data.adjust.mockReturnValue(new Promise(() => {}));
    await readSlip(new File(["x"], "slip.pdf", { type: "application/pdf" }));
    void settleStock(last().id, "apply");
    resetChat(false);
    readNotices();
    expect(last().stock!.status).toBe("interrupted");
  });
});

describe("changing the website by chatting", () => {
  beforeEach(() => { resetChat(); vi.clearAllMocks(); ask.mockResolvedValue({ items: [] }); });
  const edits = [{ key: "colours", label: "Warm cream", where: "On every page", act: { a: "colours" } }] as any;
  it("shows what waits on the page, and never asks the shop's helper as well", async () => {
    await sayInStudio("make it warmer", async () => [{ text: "Here it is.", site: { edits, status: "waiting" } }]);
    expect(siteWaiting()?.site?.edits).toHaveLength(1);
    expect(ask).not.toHaveBeenCalled();
  });
  it("goes on to the helper when it isn't about the website, saying the words once", async () => {
    ask.mockResolvedValueOnce({ say: "You sold 12." });
    await sayInStudio("how much did I sell?", async () => null);
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ op: "ask", words: "how much did I sell?" }));
    expect(last().text).toBe("You sold 12.");
  });
  it("says so when it couldn't be reached, and changes nothing", async () => {
    await sayInStudio("make it warmer", async () => { throw new Error("The helper couldn't answer just now."); });
    expect(last().error).toContain("couldn't answer");
    expect(siteWaiting()).toBeUndefined();
  });
  it("asks about publishing once at a time, and carries the last words to the designer", async () => {
    await sayInStudio("publish it", async () => []);
    addPublish(); const first = last().id; addPublish();
    expect(last().id).not.toBe(first);
    expect(last().publish).toBe("asked");
    askInStudio();
    expect(takePending()).toBe("publish it");
  });
});

describe("photos with no description", () => {
  beforeEach(() => { resetChat(); vi.clearAllMocks(); });
  it("describes photos on products, the website and in posts, main photos first, as one change", async () => {
    const up = (name: string) => `https://firebasestorage.googleapis.com/v0/b/x/o/${name}`;
    data.books.mockResolvedValue([{ id: "a", title: "Mug", status: "published", photos: [{ id: "p1", url: up("a"), altText: "Mug" }, { id: "p2", url: up("b") }, { id: "p3", url: up("z"), altText: "A speckled mug held in two hands" }] }, { id: "d", title: "Draft", status: "draft", photos: [{ id: "p", url: up("c") }] }]);
    data.pages.mockResolvedValue([]);
    data.settings.mockResolvedValue({ info: { name: "Kiln" }, design: { heroPage: { sections: [{ id: "s", type: "Banner", settings: { title: "Our studio", imageUrl: up("k") } }] } } });
    data.photoSchema.mockResolvedValue({ sectionFields: () => [{ key: "imageUrl", kind: "image", label: "Photo" }, { key: "imageAlt", kind: "text" }], blockFields: () => [], blocksKey: () => "items" });
    for (let i = 0; i < 3; i++) ai.mockImplementationOnce(async (_task: string, input: any) => ({ alt: `Words for ${input.imageUrl.slice(-1)}` }));
    ask.mockResolvedValueOnce({ change: { ...change, action: "photo.describe" } });
    await say("Describe my photos");
    expect(ai).toHaveBeenCalledWith("photoAlt", { title: "Our studio", place: "Photo in the part “Our studio”", words: "Our studio", imageUrl: up("k") }, { siteName: "Kiln" });
    expect(ask).toHaveBeenLastCalledWith({ op: "propose", request: { action: "photo.describe", items: [
      { productId: "a", photoId: "p1", alt: "Words for a" },
      { at: ["heroPage", "sections", "#s", "settings"], photo: "imageUrl", box: "imageAlt", url: up("k"), on: "Our studio", label: "Photo", alt: "Words for k" },
      { productId: "a", photoId: "p2", alt: "Words for b" },
    ] } });
    expect(last()).toMatchObject({ text: "I looked at 3 photos.", change: { action: "photo.describe" } });
  });
});

describe("F14 quick-asks, F16 playbooks, and F18 threads/shortcuts", () => {
  beforeEach(() => {
    resetChat();
    vi.clearAllMocks();
    localStorage.clear();
    ask.mockResolvedValue({ items: [] });
  });

  const snap = () => {
    let chat!: ReturnType<typeof useChat>;
    renderToStaticMarkup(createElement(() => { chat = useChat(); return null; }));
    return chat;
  };

  it("answers new quick-asks and playbooks locally without calling op: ask", async () => {
    data.books.mockResolvedValue([{ id: "mug", title: "Blue Mug", status: "published", retailPrice: 20, isOnSale: true, salePrice: 15, trackInventory: true, stockLevel: 0 }]);
    data.orders.mockResolvedValue([]);
    data.settings.mockResolvedValue({ linkPage: { on: true, layout: "stack", cards: [] } });
    (data as any).discounts = vi.fn().mockResolvedValue([{ code: "SAVE10", isActive: true, type: "percentage", value: 10 }]);
    (data as any).bookings = vi.fn().mockResolvedValue([{ id: "b1", serviceName: "Studio tour", start: "2026-12-26T16:00:00Z", status: "confirmed", customerName: "Jane Doe" }]);
    (data as any).linkPageCounts = vi.fn().mockResolvedValue({ days: [{ visits: 12, taps: 3, places: { instagram: 8 } }] });

    await say("What's on sale?");
    expect(last().report?.title).toBe("1 product on sale");
    await say("What discount codes are active?");
    expect(last().report?.title).toBe("1 active discount");
    await say("What's booked today?");
    expect(JSON.stringify(last().report)).toContain("Studio tour");
    expect(JSON.stringify(last().report)).not.toContain("Jane Doe");
    await say("How's my link page doing?");
    expect(last().report?.title).toBe("Your link page is on");
    ask.mockResolvedValueOnce({ rules: [{ id: "r1", kind: "note", text: "No exclamation marks" }] });
    await say("What do you remember?");
    expect(last().report?.title).toBe("I’m remembering 1 rule");

    await say("Run the weekend sale prep");
    expect(last().report?.title).toBe("Weekend sale prep");
    expect(ask.mock.calls.some(([body]: any[]) => body.op === "ask")).toBe(false);
  });

  it("creates, switches, deletes threads and manages saved shortcuts", async () => {
    data.books.mockResolvedValue([{ id: "mug", title: "Blue Mug", status: "published", trackInventory: true, stockLevel: 4 }]);
    await say("What's sold out?");
    const firstThread = snap().threadId;
    expect(snap().threads).toHaveLength(1);

    newThread();
    expect(snap().messages).toHaveLength(0);
    expect(snap().threadId).not.toBe(firstThread);

    openThread(firstThread);
    expect(snap().threadId).toBe(firstThread);
    expect(snap().messages.length).toBeGreaterThan(0);

    saveOwnerShortcut("Stockouts", "What's sold out?");
    expect(snap().shortcuts).toHaveLength(1);
    removeOwnerShortcut(snap().shortcuts[0].id);
    expect(snap().shortcuts).toHaveLength(0);

    removeThread(firstThread);
    expect(snap().threads).toHaveLength(0);
    expect(snap().messages).toHaveLength(0);
  });
});
