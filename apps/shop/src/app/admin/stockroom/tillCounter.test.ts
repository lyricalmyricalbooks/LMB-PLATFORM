import { describe, expect, it } from "vitest";
import { registerSalesForDay } from "@stockroom/fair-mode.js";
import {
  cartOf, cleanSellers, findPeople, heldAgo, newSaleKey, paidByDay, planUses, readHeld, readOutbox, readyToTell, soldByDay, spreadReward, tell,
  toggleUse, usables, partTenders, withSeller, withoutSeller, writeHeld, writeOutbox, TRYING_MS, type TillCan,
} from "./tillCounter";

const CAN: TillCan = {
  credit: [{ id: "credit1", last4: "CRED", leftMinor: 2000 }], cards: [{ id: "card11", last4: "7KQ2", leftMinor: 2500 }],
  rewards: [{ id: "reward1", minor: 1000, until: "2027-03-01", birthday: false }, { id: "reward2", minor: 500, until: "2027-04-01", birthday: true }], points: null,
};

describe("what a customer can use", () => {
  it("takes the reward first, then credit, then gift cards, and never more than the total", () => {
    const all = usables(CAN);
    expect(planUses(6200, all, ["card11", "credit1", "reward1"])).toEqual({ leftMinor: 700, parts: [
      { kind: "reward", id: "reward1", minor: 1000 }, { kind: "credit", id: "credit1", minor: 2000, last4: "CRED" }, { kind: "card", id: "card11", minor: 2500, last4: "7KQ2" },
    ] });
    const small = planUses(1500, all, ["card11", "credit1", "reward1"]);
    expect(small.parts.map((p) => [p.kind, p.minor])).toEqual([["reward", 1000], ["credit", 500]]);
    expect(small.leftMinor).toBe(0);
    expect(partTenders(small.parts)).toEqual([{ method: "Store credit", cents: 500 }]);
  });
  it("keeps to one reward a sale, and lists a scanned card once", () => {
    const all = usables(CAN, [{ id: "card11", last4: "7KQ2", leftMinor: 2500 }, { id: "other1", last4: "AAAA", leftMinor: 100 }]);
    expect(all.filter((u) => u.kind === "card").map((u) => u.id)).toEqual(["card11", "other1"]);
    expect(toggleUse(["reward1", "credit1"], all.find((u) => u.id === "reward2")!, all)).toEqual(["credit1", "reward2"]);
    expect(toggleUse(["credit1"], all[0], all)).toEqual([]);
  });
});

describe("a reward off the lines", () => {
  const line = (bookId: string, qty: number, price: number) => ({ bookId, title: bookId, qty, price, cur: "CAD", rowId: `row-${bookId}` });
  const sum = (lines: { qty: number; price: number }[]) => lines.reduce((n, l) => n + Math.round(l.qty * l.price * 100), 0);
  it("adds up to the cent whatever the prices and copies, with whole-cent prices and one id a row", () => {
    let n = 0;
    for (const [lines, off] of [[[line("a", 3, 9.99), line("b", 1, 0.05)], 1000], [[line("a", 7, 1.01)], 333], [[line("a", 2, 5), line("b", 3, 0)], 999], [[line("a", 1, 4)], 9900]] as const) {
      const out = spreadReward([...lines], off, () => `new-${n++}`);
      expect(sum(out)).toBe(Math.max(0, sum([...lines]) - off));
      expect(out.every((l) => l.price >= 0 && Math.abs(l.price * 100 - Math.round(l.price * 100)) < 1e-6)).toBe(true);
      expect(new Set(out.map((l) => l.rowId)).size).toBe(out.length);
      expect(cartOf(out)).toEqual(cartOf([...lines]));
    }
  });
});

describe("finding a customer", () => {
  const people = [
    { name: "Ada Priest", email: "ada@example.com", buys: 9 }, { name: "Priya Shah", email: "priya@example.com", phone: "(555) 010-0142", buys: 2 },
    { name: "Pria Lind", email: "p@example.com", buys: 1 }, { name: "", email: "print@example.com", buys: 0 },
  ];
  it("puts names that start with it first, and reads phone numbers however they are typed", () => {
    expect(findPeople(people, "pri").map((p) => p.email)).toEqual(["priya@example.com", "p@example.com", "ada@example.com", "print@example.com"]);
    expect(findPeople(people, "555-0100").map((p) => p.name)).toEqual(["Priya Shah"]);
    expect(findPeople(people, "p")).toEqual([]);
  });
});

describe("kept on the device", () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it("keeps held sales and what the server hasn't heard, and drops damaged ones", () => {
    const s = store();
    const held = { id: "h1", at: 1, name: "Blue coat", cart: { a: 2 }, customer: null };
    expect(writeHeld([held], s)).toBe(true);
    expect(readHeld(s)).toEqual([held]);
    s.setItem("lm-admin-till-held", "{nope");
    expect(readHeld(s)).toEqual([]);
    writeOutbox([{ op: "back", key: "pos-1", at: 1 }], s);
    expect(readOutbox(s)).toHaveLength(1);
  });
  it("has one word for each sale, and gives an unfinished one back only once no answer can still come", () => {
    const list = tell([{ op: "trying", key: "k1", at: 0 }], { op: "back", key: "k1", at: 5 });
    expect(list).toEqual([{ op: "back", key: "k1", at: 5 }]);
    expect(readyToTell({ op: "trying", key: "k", at: 0 }, TRYING_MS)).toBe(false);
    expect(readyToTell({ op: "trying", key: "k", at: 0 }, TRYING_MS + 1)).toBe(true);
    expect(newSaleKey(1_700_000_000_000, () => 0)).toMatch(/^[a-z0-9-]{12,60}$/);
    expect(newSaleKey()).toMatch(/^[a-z0-9-]{12,60}$/);
  });
  it("says how long a sale has waited, and tidies sellers' names", () => {
    expect([10_000, 240_000, 7_200_000, 90_000_000].map((ms) => heldAgo(0, ms))).toEqual(["Just now", "4 min ago", "2 hr ago", "Yesterday"]);
    expect(withSeller("  mia  laurent ")(["Mia Laurent", 7, ""])).toEqual(["Mia Laurent", "7"]);
    expect(withoutSeller("Theo")(["Mia", "Theo"])).toEqual(["Mia"]);
    expect(cleanSellers("nope")).toEqual([]);
  });
});

describe("end of day", () => {
  const row = (num: string, price: number, notes: string, soldBy?: string) => ({ num, chan: "Book Fair", qty: 1, price, date: "2026-12-24", notes, sheetsId: `evt-1-${num}`, soldBy });
  const books = [{ id: "a", title: "A", currency: "CAD", hist: [row("1", 20, "Card", "Mia"), row("2", 62, "Split (Card 17.00 + Store credit 20.00 + Gift card 30.00) · Harbour Fair", "Theo"), row("3", 5, "Cash")] }];
  const day = registerSalesForDay(books, "2026-12-24");
  it("counts each seller's sales, most first, and none at all while no name is used", () => {
    expect(soldByDay(books, day, "2026-12-24")).toEqual([{ name: "Theo", sales: 1, totals: { CAD: 62 } }, { name: "Mia", sales: 1, totals: { CAD: 20 } }, { name: "", sales: 1, totals: { CAD: 5 } }]);
    const plain = [{ ...books[0], hist: [row("3", 5, "Cash")] }];
    expect(soldByDay(plain, registerSalesForDay(plain, "2026-12-24"), "2026-12-24")).toEqual([]);
  });
  it("splits a sale into its ways of paying, less the tip, so they add up to the day", () => {
    const paid = paidByDay(books, day, "2026-12-24");
    expect(paid).toEqual([{ method: "Card", totals: { CAD: 32 } }, { method: "Cash", totals: { CAD: 5 } }, { method: "Store credit", totals: { CAD: 20 } }, { method: "Gift card", totals: { CAD: 30 } }]);
    expect(paid.reduce((n, m) => n + m.totals.CAD, 0)).toBe(day.totals.CAD);
  });
});
