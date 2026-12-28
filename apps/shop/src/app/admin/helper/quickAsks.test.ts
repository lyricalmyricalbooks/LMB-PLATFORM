// Everyday questions with no AI. Made-up orders and products.
import { describe, expect, it } from "vitest";
import { bestReport, bookedReport, codesReport, goalsReport, leftReport, linkPageReport, named, needsReport, onSaleReport, priceReport, quickAsk, reportSaid, rulesReport, salesReport, soldOutReport, spanDays, waitingYesReport } from "./quickAsks";

const NOW = new Date("2026-12-24T17:00:00Z"); // a Thursday
const order = (day: string, total: number, items: [string, number][], over = {}) => ({ id: `${day}${total}`, paymentStatus: "paid", createdAt: `${day}T17:00:00Z`, total, items: items.map(([id, quantity]) => ({ id, title: id === "mug" ? "Blue Mug" : "Tea Towel", quantity, price: 10 })), ...over }) as any;
const orders = [order("2026-12-24", 30, [["mug", 1], ["towel", 2]]), order("2026-12-22", 40, [["mug", 4]]), order("2026-12-17", 20, [["towel", 2]]), order("2026-12-15", 10, [["mug", 1]]), order("2026-12-24", 99, [["mug", 9]], { isTest: true }), order("2026-12-24", 88, [["mug", 8]], { paymentStatus: "unpaid" })];
const book = (id: string, title: string, over = {}) => ({ id, title, status: "published", trackInventory: true, stockLevel: 5, ...over }) as any;

it("reads the sentence it offers itself while the owner types", () => { expect(quickAsk("How many are left of Winter print, A3?")).toEqual({ kind: "left", name: "winter print a3" }); });

describe("which questions are everyday ones", () => {
  it("knows the plain ones, however politely", () => {
    const asks: [string, unknown][] = [
      ["What did I sell today?", { kind: "sales", span: "today" }], ["hey, how much did we make this week please", { kind: "sales", span: "this week" }], ["How many orders did I get yesterday?", { kind: "sales", span: "yesterday" }],
      ["How are sales this month?", { kind: "sales", span: "this month" }], ["How am I doing this week?", { kind: "sales", span: "this week" }], ["How's this week going?", { kind: "sales", span: "this week" }], ["Can you tell me my sales last month", { kind: "sales", span: "last month" }],
      ["What's my best seller?", { kind: "best", span: "in the last 30 days" }], ["What are my best sellers this month?", { kind: "best", span: "this month" }], ["What's selling best?", { kind: "best", span: "in the last 30 days" }], ["top products last week", { kind: "best", span: "last week" }],
      ["How many blue mugs do I have left?", { kind: "left", name: "blue mugs" }], ["how many tote bags left", { kind: "left", name: "tote bags" }], ["Is the blue mug in stock?", { kind: "left", name: "blue mug" }], ["How many mugs are left?", { kind: "left", name: "mugs" }],
      ["What needs me?", { kind: "needs" }], ["What should I do today?", { kind: "needs" }], ["Anything I should know?", { kind: "needs" }],
      // F14 new EN & FR quick-asks
      ["What's the price of blue mug?", { kind: "price", name: "blue mug" }],
      ["Quel est le prix du mug bleu?", { kind: "price", name: "mug bleu" }],
      ["What's on sale?", { kind: "on_sale" }],
      ["Qu'est-ce qui est en solde?", { kind: "on_sale" }],
      ["What's sold out?", { kind: "sold_out" }],
      ["Produits épuisés", { kind: "sold_out" }],
      ["What discount codes are active?", { kind: "codes" }],
      ["Mes codes promo actifs", { kind: "codes" }],
      ["What's waiting for a yes?", { kind: "waiting_yes" }],
      ["Changements en attente", { kind: "waiting_yes" }],
      ["How are my goals going?", { kind: "goals" }],
      ["Quels sont mes objectifs?", { kind: "goals" }],
      ["What do you remember?", { kind: "rules" }],
      ["Quelles sont mes règles?", { kind: "rules" }],
      ["What's booked today?", { kind: "booked", span: "today" }],
      ["What's booked this week?", { kind: "booked", span: "this week" }],
      ["Mes rendez-vous cette semaine", { kind: "booked", span: "this week" }],
      ["How's my link page doing?", { kind: "link_page" }],
      ["Comment va ma page de liens?", { kind: "link_page" }],
      ["Combien ai-je vendu aujourd'hui?", { kind: "sales", span: "today" }],
      ["Quels sont mes meilleurs vendeurs ce mois-ci?", { kind: "best", span: "this month" }],
    ];
    for (const [words, got] of asks) expect([words, quickAsk(words)]).toEqual([words, got]);
  });
  it("leaves anything more particular to the AI", () => {
    for (const words of ["How many orders do I have left to ship?", "How many mugs did I sell last week?", "What did I sell today in Ottawa?", "Put my best sellers on sale", "How are sales this week compared to last year?", "How many people are on my list?", "Set the mug to 5 left", "What's my best seller in clothing?", "How many days are left?", "How much did I make on mugs this month?", "What should I do about the late order?", "What is the price of shipping?", "Change the price of blue mug to 25", "sell", ""])
      expect([words, quickAsk(words)]).toEqual([words, null]);
  });
});

describe("the days it covers", () => {
  it("compares like with like", () => {
    expect(spanDays("this week", NOW)).toEqual({ startKey: "2026-12-21", endKey: "2026-12-24", prevStartKey: "2026-12-14", prevEndKey: "2026-12-17" });
    expect(spanDays("last month", NOW)).toEqual({ startKey: "2026-11-01", endKey: "2026-11-30", prevStartKey: "2026-10-01", prevEndKey: "2026-10-31" });
    expect(spanDays("this month", new Date("2027-03-31T17:00:00Z"))).toMatchObject({ startKey: "2027-03-01", prevStartKey: "2027-02-01", prevEndKey: "2027-02-28" });
  });
});

describe("the answers", () => {
  it("adds up real paid orders only", () => {
    const r = salesReport(orders, "this week", { now: NOW }), [top] = r.groups[0].rows;
    expect(top.title).toBe("2 orders"); expect(top.figure).toContain("70"); expect(top.detail).toMatch(/30.* from 2 orders the same days last week/);
    expect(r.groups[1].rows).toEqual([{ title: "Blue Mug", figure: "5 sold", open: "products/mug" }, { title: "Tea Towel", figure: "2 sold", open: "products/towel" }]);
    expect(salesReport([], "today", { now: NOW }).groups[0].rows[0]).toMatchObject({ title: "No orders yet", detail: "Nothing sold the same day last week" });
    expect(salesReport(orders, "today", { now: NOW, counter: true }).groups[0].rows[0].detail).toContain("sold in person");
  });
  it("draws the days or months the figure sits in, and none when there is nothing to compare", () => {
    const week = salesReport(orders, "this week", { now: NOW }).spark!, today = salesReport(orders, "today", { now: NOW }).spark;
    expect(week).toHaveLength(7); expect(week.filter((b) => b.on)).toHaveLength(1); expect(week.reduce((n, b) => n + b.value, 0)).toBe(70);
    if (today) expect(today.map((b) => !!b.on)).toEqual([false, false, false, false, false, false, true]);
    expect(salesReport([], "this month", { now: NOW }).spark).toBeUndefined(); expect(salesReport(orders, "in the last 30 days", { now: NOW }).spark).toBeUndefined();
  });
  it("ranks by how many sold", () => {
    expect(bestReport(orders, "in the last 30 days", { now: NOW }).groups[0].rows[0]).toEqual({ title: "Blue Mug", figure: "6 sold", open: "products/mug" });
    expect(bestReport([], "today", { now: NOW }).title).toBe("Nothing sold today");
  });
  it("finds the product by its words, says each size, and gives up when it can't tell", () => {
    const books = [book("mug", "Blue Mug"), book("mug2", "Big Blue Mug", { stockLevel: 0 }), book("shirt", "Press Shirt", { stockLevel: null, variants: [{ id: "s", name: "S", stockLevel: 2 }, { id: "l", name: "L", stockLevel: 0 }] }), book("card", "Card", { trackInventory: false }), book("old", "Old Mug", { status: "archived" })];
    expect(named(books, "blue mugs").map((b) => b.id)).toEqual(["mug"]); expect(named(books, "mugs").map((b) => b.id)).toEqual(["mug", "mug2"]);
    expect(leftReport(books, "blue mugs")!.groups[0].rows).toEqual([{ title: "In your shop", figure: "5 left" }]);
    expect(leftReport(books, "mugs")!.groups[0].rows).toEqual([{ title: "Blue Mug", figure: "5 left", open: "products/mug" }, { title: "Big Blue Mug", figure: "Sold out", open: "products/mug2" }]);
    expect(leftReport(books, "press shirts")!.groups[1].rows).toEqual([{ title: "S", figure: "2 left" }, { title: "L", figure: "Sold out" }]);
    expect(leftReport(books, "card")!.intro).toContain("don't count"); expect(leftReport(books, "teapots")).toBeNull();
  });
  it("shows what needs the owner, each with somewhere to go, and says it in short for a later ask", () => {
    const r = needsReport([{ id: "bank-a", title: "Answer the bank tomorrow", why: "Order LM-1.", tab: "orders/a" }, { id: "week", title: "Your week", why: "What sold.", report: "week" }, { id: "news", title: "Done", why: "x", done: true }]);
    expect(r.title).toBe("2 things need you"); expect(r.groups[0].rows).toEqual([{ title: "Answer the bank tomorrow", detail: "Order LM-1.", open: "orders/a" }, { title: "Your week", detail: "What sold.", ask: "How was my week?", askLabel: "Show me" }]);
    expect(needsReport([]).title).toBe("Nothing needs you");
    expect(reportSaid(bestReport(orders, "today", { now: NOW }))).toBe("Best sellers today; Tea Towel: 2 sold; Blue Mug: 1 sold");
  });
  it("builds F14 zero-PII reports for prices, sales, stockouts, codes, approvals, goals, rules, bookings, and link page", () => {
    const books = [
      book("mug", "Blue Mug", { retailPrice: 20, isOnSale: true, salePrice: 15, saleEndsAt: "2026-12-30" }),
      book("vase", "Bud Vase", { retailPrice: 30, stockLevel: 0 }),
    ];
    expect(priceReport(books, "blue mug", NOW)?.groups[0].rows[0].figure).toContain("15");
    expect(onSaleReport(books, NOW).title).toBe("1 product on sale");
    expect(soldOutReport(books).groups[0].rows[0].title).toBe("Bud Vase");

    const codes = codesReport([
      { code: "WINTER10", isActive: true, type: "percentage", value: 10, expiryDate: "2027-01-05" },
      { code: "OLD10", isActive: true, type: "percentage", value: 10, expiryDate: "2026-12-01" },
      { code: "SECRET-ALICE", isActive: true, type: "percentage", value: 50, madeFor: "alice@example.com" },
    ], NOW);
    expect(JSON.stringify(codes)).toContain("WINTER10");
    expect(JSON.stringify(codes)).not.toContain("OLD10");
    expect(JSON.stringify(codes)).not.toContain("SECRET-ALICE");
    expect(JSON.stringify(codes)).not.toContain("alice@example.com");

    expect(waitingYesReport([{ type: "change", id: "c1", summary: "Price change", asked: "", by: "Claude", outside: true, approvedBy: "", undoneBy: "", model: "", secondOpinion: false, createdAt: "", approvedAt: "", undoneAt: "", status: "proposed", changes: [], make: null, skipped: [] }]).title).toBe("1 item waiting for you");
    expect(goalsReport([{ id: "j1", title: "Clear mugs", status: "running", createdAt: "", steps: [], goal: { aim: "Sell 10", by: "2027-01-10", start: 10, active: true } }]).title).toBe("1 active goal");
    expect(rulesReport([{ id: "r1", kind: "never_sale", text: "Never put Gift set on sale" }]).title).toBe("I’m remembering 1 rule");

    const booked = bookedReport([{ id: "b1", serviceName: "Pottery Wheel Intro", start: "2026-12-24T19:00:00Z", status: "confirmed", customerName: "Jane Doe", customerEmail: "jane@example.com", customerPhone: "555-234-5678", notes: "Allergic to dust" }], "today", NOW);
    const bookedDump = JSON.stringify(booked);
    expect(bookedDump).toContain("Pottery Wheel Intro");
    expect(bookedDump).not.toMatch(/Jane Doe|jane@example\.com|555-234-5678|Allergic to dust/);

    const lp = linkPageReport({ linkPage: { on: true, layout: "stack", cards: [{ id: "c1", label: "Shop", url: "/shop" }] } }, { days: [{ visits: 10, taps: 4, places: { instagram: 7 } }] });
    expect(lp.title).toBe("Your link page is on");
    expect(JSON.stringify(lp)).toContain("Instagram");
  });
});
