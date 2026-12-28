import { describe, expect, it, vi } from "vitest";
vi.mock("../overview/OverviewParts", () => ({ money: (n: number) => `$${n.toFixed(2)}` }));
import { afterChange, afterFinish } from "./nextSteps";

const line = (field: string, from: unknown, to: unknown, over = {}) => ({ product: "Fig candle", productId: "fig", variantId: "", field, label: field, from, to, ...over });
const change = (over: object): any => ({ id: "c1", action: "product.update", summary: "", status: "done", changes: [], make: null, skipped: [], ...over });
const labels = (list: { label: string }[]) => list.map((s) => s.label);

describe("what comes after a job", () => {
  it("a lower price is told to those who saved it, posted and shown", () => {
    const steps = afterChange(change({ changes: [line("retailPrice", 22, 18)] }));
    expect(labels(steps)).toEqual(["Tell people who saved it", "Post about it", "Put it on the home page"]);
    expect(steps[0].request).toEqual({ action: "product.tell_savers", product: "fig", was: 22 });
    expect(steps[1].request).toMatchObject({ words: "Fig candle is now $18.00, down from $22.00." });
  });
  it("offers nothing for a higher price, one not made, one put back or several at once", () => {
    expect(afterChange(change({ changes: [line("retailPrice", 18, 22)] }))).toEqual([]);
    for (const status of ["proposed", "undone", "dismissed"]) expect(afterChange(change({ status, changes: [line("retailPrice", 22, 18)] }))).toEqual([]);
    expect(afterChange(change({ changes: [line("retailPrice", 22, 18), line("retailPrice", 9, 8, { productId: "b" })] }))).toEqual([]);
  });
  it("back in stock only from nothing", () => {
    expect(labels(afterChange(change({ changes: [line("stockLevel", 0, 12)] })))).toEqual(["Post about it", "Put it on the home page"]);
    expect(afterChange(change({ changes: [line("stockLevel", 3, 12)] }))).toEqual([]);
  });
  it("a sale names its last day, and one that starts later says nothing yet", () => {
    const sale = (start: string | null) => afterChange(change({ action: "sale.start", changes: [line("isOnSale", false, true), line("salePrice", null, 17.6), line("saleStartsAt", null, start), line("saleEndsAt", null, "2027-01-04T20:00:00Z")] }));
    expect(sale(null)[0].request).toMatchObject({ words: "Fig candle is on sale for $17.60. It ends on Monday, January 4." });
    expect(sale("2999-01-01T00:00:00Z")).toEqual([]);
  });
  it("claims no single price for a product with sizes", () => {
    const [post] = afterChange(change({ action: "sale.start", changes: [line("salePrice", null, 9), line("salePrice", null, 12, { variantId: "l" })] }));
    expect(post.request).toMatchObject({ words: "Fig candle is on sale." });
  });
  it("a code is told as it was made, and not before it works", () => {
    const code = (over = {}) => afterChange(change({ action: "discount.create", make: { type: "discount", data: { code: "WINTER", type: "percentage", value: 10, startDate: null, expiryDate: "2027-01-04", ...over } } }));
    expect(code().map((s) => s.request)).toEqual([expect.objectContaining({ body: "Use the code WINTER for 10% off at checkout. It works until Monday, January 4." }), { action: "site.announcement", words: "Use the code WINTER for 10% off", to: "2027-01-04" }]);
    expect(code({ startDate: "2999-01-01" })).toEqual([]);
  });
  it("a launch day taken off has nothing to tell", () => {
    expect(afterChange(change({ action: "product.launch", changes: [line("comingSoon", true, false), line("launchAt", "2027-01-04T14:00:00Z", null)] }))).toEqual([]);
  });
  it("a new draft can be published, under the name it was saved with", () => {
    expect(afterChange(change({ id: "abc", action: "product.draft", make: { type: "product", data: { title: "Mug" } } }))[0].request).toEqual({ action: "product.publish", product: "helper-abc" });
  });
  it("after publishing, and after a parcel", () => {
    const done = { status: "done", id: "f", request: {} } as const;
    expect(afterFinish({ ...done, run: "publishProduct", args: { id: "fig" } }, [["Product", "Fig candle"]]).map((s) => s.request?.action)).toEqual(["social.draft", "newsletter.draft", "site.products"]);
    expect(afterFinish({ ...done, run: "send", args: { orderId: "o" } })[0].say).toBe("What do I need to ship?");
    expect(afterFinish({ ...done, run: "refund", args: {} })).toEqual([]);
    expect(afterFinish({ ...done, status: "failed", run: "send", args: {} })).toEqual([]);
  });
  it("offers zero-AI follow-ups for sale.end, link page, rule.add, redirect.add, discount.disable_expired, and single-product launch", () => {
    expect(afterChange(change({ action: "sale.end" })).map((s) => s.say)).toEqual(["What’s on sale?", "Plan a sale"]);
    expect(afterChange(change({ action: "linkpage.switch", changes: [line("linkPage", { on: false }, { on: true })] }))[0].say).toBe("How’s my link page doing?");
    expect(afterChange(change({ action: "linkpage.switch", changes: [line("linkPage", { on: true }, { on: false })] }))).toEqual([]);
    expect(afterChange(change({ action: "linkpage.feature" }))[0].say).toBe("How’s my link page doing?");
    expect(afterChange(change({ action: "linkpage.card_add" }))[0].say).toBe("How’s my link page doing?");
    expect(afterChange(change({ action: "rule.add" }))[0].say).toBe("What do you remember?");
    expect(afterChange(change({ action: "redirect.add" }))[0].say).toBe("Which links lead nowhere?");
    expect(afterChange(change({ action: "discount.disable_expired" }))[0].say).toBe("What discount codes are active?");
    const launchOffers = afterChange(change({ action: "product.launch", changes: [line("launchAt", null, "2027-02-01T14:00:00Z")] }));
    expect(launchOffers.map((s) => s.request?.action)).toContain("linkpage.feature");
  });
});
