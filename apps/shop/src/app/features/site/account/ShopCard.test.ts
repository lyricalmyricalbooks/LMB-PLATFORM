import { expect, it } from "vitest";
import { cleanShopCard } from "../../../../shared/shopCard";
import { getCopy } from "../storeCopy";
import { cardLines, visitWords } from "./ShopCard";

const copy = (key: any, vars?: any) => getCopy({}, key, vars);
const money = (n: number) => `$${n.toFixed(2)}`;
const home: any = { points: { balance: 84, toNext: 16, rewardMinor: 1000, rewards: [] }, giftCards: [{ balanceMinor: 2500 }, { balanceMinor: 550 }], card: { name: "Maya Lind", visit: "2027-01-09T19:00:00Z", plan: "Monthly" } };

it("the card says what the shop chose to show, three things at most", () => {
  const all = cardLines(cleanShopCard({ shows: { points: true, gift: true, visit: true, plan: true } }), home, copy, money);
  expect(all.top?.value).toBe("84");
  expect(all.lines.map((l) => l.value).slice(0, 2)).toEqual(["Maya Lind", "$10 off"]);
  expect(all.lines).toHaveLength(3);
  const few = cardLines(cleanShopCard({ shows: { points: false, gift: true } }), home, copy, money);
  expect(few.top).toBeNull();
  expect(few.lines.map((l) => l.value)).toEqual(["Maya Lind", "$30.50"]);
});

it("someone with nothing yet still has a card, with nothing empty on it", () => {
  expect(cardLines(cleanShopCard({}), { points: null, giftCards: [], card: null }, copy, money)).toEqual({ top: null, lines: [] });
});

it("a visit this week says its day, a later one its date", () => {
  expect(visitWords("2027-01-09T19:00:00Z", Date.parse("2027-01-05T12:00:00Z"), "en-CA")).toMatch(/^Sat/);
  expect(visitWords("2027-01-29T19:00:00Z", Date.parse("2027-01-05T12:00:00Z"), "en-CA")).toMatch(/Jan/);
  expect(visitWords("not a day")).toBe("");
});
