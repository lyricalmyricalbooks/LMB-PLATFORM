import { beforeEach, describe, expect, it, vi } from "vitest";

const { api } = vi.hoisted(() => ({ api: {} as Record<string, any> }));
vi.mock("../api", () => ({ adminApi: api }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: {} }));
vi.mock("../messagesApi", () => ({ messagesData: {} }));
vi.mock("../Customers", () => ({ emailHash: async (email: string) => `hash:${email}` }));

import { createRequire } from "node:module";
import { canUndo, FINISHERS } from "./finish";

const calls: unknown[][] = [];
const log = (name: string, answer: unknown = {}) => { api[name] = async (...a: unknown[]) => { calls.push([name, ...a]); return answer; }; };
let books: Record<string, any>, card: any;
beforeEach(() => {
  calls.length = 0;
  books = { mug: { id: "mug", status: "published", photoUrl: "https://x.example/mug.png" }, print: { id: "print", status: "draft" } };
  card = { id: "g", balanceMinor: 4000, recipientEmail: "ada@example.com", recipientName: "Ada", expiresOn: "" };
  api.getBook = async (id: string) => structuredClone(books[id]);
  api.updateBook = async (id: string, next: any) => { calls.push(["updateBook", id, next.status]); books[id] = next; };
  api.getGiftCard = async () => card;
  api.giftCardAdmin = async (op: string, body: any) => { calls.push([op, body]); return { code: "ABCD-7Q2X", balanceMinor: 5000 }; };
  api.getMarketingConsent = async () => ({ optedOutHashes: new Set(["hash:no@example.com"]) });
  log("addImportedSubscriber", true); log("privacyAction"); log("deleteDiscount"); log("saveRedirects");
  api.getDiscounts = async () => [{ id: "d", code: "SPRING", usageCount: 3 }];
  api.getRedirects = async () => [{ from: "/a", to: "/b" }];
  api.social = async (op: string, body: any) => { calls.push([op, body]); return op === "status" ? { connections: {}, places: [] } : { post: { status: "posted" } }; };
  api.newsletterAdmin = async (op: string, body: any) => { calls.push([op, body]); return { audience: 12, to: "me@example.com" }; };
});
const check = async (run: string, args: any): Promise<any> => FINISHERS[run].check(args);

describe("what a card finishes on products, gift cards, customers and marketing", () => {
  it("has a finisher for every one the server can hand over", () => {
    const { opens } = createRequire(import.meta.url)("../../../../functions/shopDo/index.js");
    const source = Object.values(opens).map((o: any) => String(o.plan)).join("\n");
    for (const [, run] of source.matchAll(/finish: \{ run: "([a-zA-Z]+)"/g)) expect(FINISHERS[run], run).toBeTruthy();
  });
  it("takes products out one by one and puts each back as it was", async () => {
    const args = { to: "archived", products: [{ id: "mug", was: "published" }, { id: "print", was: "draft" }] };
    expect((await check("takeOut", args)).yes).toBe("Archive all 2");
    await FINISHERS.takeOut.run(args);
    expect((await check("takeOut", args)).stop).toContain("changed");
    await FINISHERS.takeOut.undo!(args);
    expect([books.mug.status, books.print.status]).toEqual(["published", "draft"]);
  });
  it("moves gift card money only when it is still what the owner saw", async () => {
    const args = { id: "g", deltaMinor: 1000, was: 4000, reason: "Sorry" };
    const { yes, rows } = await check("changeGiftCard", args);
    expect(yes).toMatch(/^Add \D*10\.00$/); expect(rows[0]).toEqual(["Whose it is", "Ada, ada@example.com"]);
    await FINISHERS.changeGiftCard.run(args); await FINISHERS.changeGiftCard.undo!(args);
    expect(calls.map(([, b]: any) => b.deltaMinor)).toEqual([1000, -1000]);
    card.balanceMinor = 100;
    expect((await check("changeGiftCard", args)).stop).toContain("used or changed");
  });
  it("tells the owner the code when the gift card's email didn't go", async () => {
    api.giftCardAdmin = async () => ({ code: "ABCD-7Q2X", emailError: "no" });
    expect(await FINISHERS.makeGiftCard.run({ amountMinor: 1500, email: "ada@example.com" })).toContain("didn't go out. The code is ABCD-7Q2X");
  });
  it("never adds someone who opted out", async () => {
    await expect(FINISHERS.addSubscriber.run({ email: "no@example.com" })).rejects.toThrow("asked not to");
    expect(calls).toEqual([]);
    expect(await FINISHERS.addSubscriber.run({ email: "yes@example.com" })).toContain("on your list now");
  });
  it("won't post where nothing is connected, and names how often a code was used before deleting it", async () => {
    expect((await check("socialPost", { bookId: "mug", where: [], sendAt: "" })).stop).toContain("Sales channels");
    expect((await check("deleteDiscount", { id: "d", name: "SPRING" })).rows[0]).toEqual(["Used so far", "3 times"]);
    expect(canUndo({ run: "deleteDiscount", args: {} })).toBe(false);
  });
  it("plans, sends and tests a newsletter as asked", async () => {
    const letter = { subject: "Hi", body: "<p>x</p>", itemIds: [] };
    expect((await check("sendNewsletter", { ...letter, sendAt: "2026-12-26T15:00:00.000Z" })).yes).toBe("Plan it for 12 people");
    await FINISHERS.sendNewsletter.run({ ...letter, sendAt: "2026-12-26T15:00:00.000Z" });
    expect(calls.at(-1)).toMatchObject(["send", { sendAt: "2026-12-26T15:00:00.000Z" }]);
    await FINISHERS.testNewsletter.run({ ...letter, sendAt: "" });
    expect(calls.at(-1)![0]).toBe("test");
  });
  it("adds an old address beside the others and takes only that one out again", async () => {
    expect((await check("addRedirect", { from: "/a", to: "/c" })).stop).toContain("already");
    await FINISHERS.addRedirect.run({ from: "/Old", to: "/new" });
    expect(calls.at(-1)).toEqual(["saveRedirects", [{ from: "/a", to: "/b" }, { from: "/old", to: "/new" }]]);
  });
  it("adds several at once, and stops at the first that can't be", async () => {
    const items = [{ from: "/Old", to: "/new" }, { from: "/older", to: "/newer" }];
    expect((await check("addRedirects", { items })).yes).toBe("Send all 2");
    expect((await check("addRedirects", { items: [...items, { from: "/a", to: "/c" }] })).stop).toMatch(/^\/a: .*already/);
    await FINISHERS.addRedirects.run({ items });
    expect(calls.at(-1)).toEqual(["saveRedirects", [{ from: "/a", to: "/b" }, { from: "/old", to: "/new" }, { from: "/older", to: "/newer" }]]);
  });
});
