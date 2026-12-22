import { describe, expect, it } from "vitest";
import { NOW, SHOP, TASKS, answerOf, askFor, grade, planFor } from "./askTasks.mjs";

describe("the 50-task test", () => {
  it("has 50 different requests", () => {
    expect(new Set(TASKS.map((t) => t.words)).size).toBe(50);
    expect(NOW.getUTCDay()).toBe(2);
    expect(Object.keys(SHOP)).toContain("discounts/spring");
  });

  it("every right answer survives the shop's own checks and grades as right", async () => {
    for (const task of TASKS) {
      for (const ideal of [task.ideal, ...task.also]) {
        const plan = await planFor(task.words, answerOf(ideal));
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

  it("shows the model the made-up shop", async () => {
    expect((await askFor(TASKS[0].words)).contents[0].parts[0].text).toContain("Cedar candle");
  });
});
