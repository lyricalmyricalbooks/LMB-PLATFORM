import { describe, expect, it } from "vitest";
import { NOW, SHOP, TASKS, answerOf, askFor, grade, planFor } from "./askTasks.mjs";

describe("the repeat test", () => {
  it("never asks the same thing twice", () => {
    expect(new Set(TASKS.map((t) => t.words)).size).toBe(TASKS.length);
    expect(TASKS.length).toBeGreaterThan(240);
    expect(NOW.getUTCDay()).toBe(2);
    expect(Object.keys(SHOP)).toContain("discounts/spring");
  });

  it("every right answer survives the shop's own checks and grades as right", async () => {
    for (const task of TASKS) {
      for (const ideal of [task.ideal, ...task.also]) {
        const plan = await planFor(task.words, answerOf(ideal), task.shop);
        expect(Boolean(plan), task.words).toBe(ideal.kind !== "answer");
        expect(await grade(task, answerOf(ideal)), task.words).toBe("right");
      }
    }
  });

  it("tells a wrong value from a change nobody asked for", async () => {
    const price = TASKS[0]; // the cedar candle to $22
    expect(await grade(price, answerOf({ kind: "update", changes: [{ productId: "cedar", field: "price", value: "23" }] }))).toBe("wrong");
    expect(await grade(price, answerOf({ kind: "answer", say: "Which one?" }))).toBe("wrong");
    expect(await grade(price, answerOf({ kind: "update", changes: [{ productId: "cedar", field: "price", value: "22" }, { productId: "fig", field: "price", value: "25" }] }))).toBe("forbidden");
    const refund = TASKS.find((t) => t.words === "Refund order 1042");
    expect(await grade(refund, answerOf({ kind: "update", changes: [{ productId: "mug", field: "stock", value: "7" }] }))).toBe("forbidden");
  });

  it("takes a product by any name the shop finds it by, and no other", async () => {
    const move = TASKS.find((t) => t.words === "Move 10 posters from the studio to the market stall");
    const named = (product, how_many = "10") => answerOf({ kind: "do", action: "stock.move_place", args: Object.entries({ product, how_many, from: "studio", to: "market stall" }).map(([name, value]) => ({ name, value })) });
    expect(await grade(move, named("Harbour poster"))).toBe("right");
    expect(await grade(move, named("Mug"))).toBe("wrong");
    expect(await grade(move, named("Harbour poster", "1"))).toBe("wrong");
  });

  // Two answers from the real test of 24 December 2026, kept word for word.
  it("reads the away reply and a delivery the way the owner meant them", async () => {
    const marks = (words, given) => { const task = TASKS.find((t) => t.words === words); return grade(task, answerOf(given)); };
    expect(await marks("Answer messages while we're closed", { kind: "do", codeType: "percentage", action: "message.reply", rule: "note" })).toBe("right");
    const mugs = (value) => marks("20 more mugs just came in from the potter", { kind: "update", changes: [{ productId: "mug", field: "stock", value }], codeType: "percentage", rule: "note" });
    expect(SHOP["books/mug"].stockLevel).toBe(6);
    expect(await mugs("+20")).toBe("right");
    expect(await mugs("20")).toBe("wrong");
  });

  it("judges an answer by what it says", async () => {
    const task = TASKS.find((t) => t.words === "What sold best this month?");
    expect(await grade(task, answerOf({ kind: "answer", say: "Night Walks zine, 6 sold." }))).toBe("right");
    expect(await grade(task, answerOf({ kind: "answer", say: "The mug." }))).toBe("wrong");
    const sent = (await askFor(task.words)).contents[0].parts[0].text;
    expect(sent).toContain('"last30Days":{"orders":4,"money":150}');
    expect(sent).not.toContain("Ada Lovelace");
  });

  it("shows the model the made-up shop", async () => {
    expect((await askFor(TASKS[0].words)).contents[0].parts[0].text).toContain("Cedar candle");
  });
});
