import { describe, expect, it } from "vitest";
import type { RepeatList, RepeatRow } from "./repeatsApi";
import { beads, cardLine, dayText, monthly, nextWeek, shownRows } from "./repeatsView";

const today = "2026-12-24";
const row = (id: string, more: Partial<RepeatRow> = {}): RepeatRow => ({
  id, state: "active", every: "1m", nextDay: "2026-12-28", lines: [{ id: "tea", title: "Tea", quantity: 2, price: 10 }], beforeTaxMinor: 2000, monthlyMinor: 2000, currency: "CAD", count: 2,
  upcoming: ["2026-12-28", "2027-01-28", "2027-02-28"], name: `Person ${id}`, email: `${id}@example.com`, firstOrderId: "o1", lastOrderId: "o1", lastSentDay: "2026-11-28", dueDay: "2026-12-28", problem: null, ...more,
});
const list = (...deliveries: RepeatRow[]): RepeatList => ({ today, currency: "CAD", deliveries, more: false });

describe("the next seven days", () => {
  it("adds up the same product on one day and leaves out paused, stopped and later ones", () => {
    const { days, total } = nextWeek(list(row("a"), row("b"), row("c", { state: "paused" }), row("d", { nextDay: "2026-12-31", upcoming: ["2026-12-31"] })));
    expect(total).toBe(4);
    expect(days[4]).toMatchObject({ day: "2026-12-28", name: "Mon", things: [{ id: "tea", n: 4 }] });
  });
  it("counts today's once, whether its order is made yet or not, and one that is due every week twice", () => {
    expect(nextWeek(list(row("a", { nextDay: today, upcoming: [today], lastSentDay: "2026-11-24" }))).days[0].things[0].n).toBe(2);
    expect(nextWeek(list(row("a", { every: "1w", nextDay: "2026-12-30", upcoming: ["2026-12-30"], lastSentDay: today }))).total).toBe(4);
    expect(nextWeek(list(row("a", { nextDay: "2026-12-22", upcoming: ["2026-12-22"] }))).days[0].things[0].n).toBe(2);
  });
});

it("counts practice deliveries only while there is nothing real", () => {
  expect(monthly(list(row("a", { test: true }))).minor).toBe(2000);
  expect(monthly(list(row("a", { test: true }), row("b"), row("c", { state: "paused" })))).toEqual({ minor: 2000, people: ["Person b"] });
});

it("says what happens next with refused cards", () => {
  const card = { kind: "card" as const, tries: 1 };
  expect(cardLine(list(row("a", { problem: card, dueDay: "2026-12-27" }), row("b", { problem: card, state: "paused" })))).toEqual({ people: 2, line: "We've written to them all. Next try is Sunday." });
  expect(cardLine(list(row("b", { problem: card, state: "paused" }))).line).toBe("We've written to them. It waits for a new card.");
});

it("says each row's next step in plain words", () => {
  expect(beads(row("a"), today)).toMatchObject({ done: 2, skip: false, text: "Monday, December 28" });
  expect(beads(row("a", { nextDay: "2027-01-28" }), today)).toMatchObject({ done: 3, skip: true, text: "Skipped one, then January 28" });
  expect(beads(row("a", { problem: { kind: "stock" }, dueDay: "2026-12-25" }), today)).toMatchObject({ warn: true, text: "Out of stock, next try tomorrow" });
  expect(beads(row("a", { state: "ended", nextDay: "" }), today).text).toBe("Stopped");
  expect(dayText("2027-12-24", today)).toBe("December 24, 2027");
});

it("finds people and products, and puts stopped ones last", () => {
  const all = list(row("z", { state: "ended", nextDay: "" }), row("b", { nextDay: "2027-01-02" }), row("a"));
  expect(shownRows(all, "all", "").map((r) => r.id)).toEqual(["a", "b", "z"]);
  expect(shownRows(all, "on", "PERSON b").map((r) => r.id)).toEqual(["b"]);
  expect(shownRows(all, "all", "tea")).toHaveLength(3);
});
