import { expect, test } from "vitest";
import { LINK_CARD_KINDS, newLinkCard } from "../../shared/linkPage";
import { KINDS, KIND_ORDER, cardName, cardProblem, movedCard } from "./linkPageKinds";

test("every kind can be added, and the last one is always something else", () => {
  expect([...KIND_ORDER].sort()).toEqual([...LINK_CARD_KINDS].sort());
  expect(KINDS[KIND_ORDER.at(-1)!].name).toBe("Something else");
});
test("a card is named by the owner's words, then what it opens, then its kind", () => {
  const link = newLinkCard("link", [], { to: "/products/mug" });
  expect(cardName({ ...link, title: "Our mug" }, "Mug")).toBe("Our mug");
  expect(cardName(link, "Mug")).toBe("Mug");
  expect(cardName(newLinkCard("products"), "Mug")).toBe("Products");
});
test("says what a card still needs", () => {
  expect(cardProblem(newLinkCard("link"), false)).toMatch(/Pick/);
  expect(cardProblem(newLinkCard("link", [], { to: "/products/mug" }), true)).toMatch(/gone/);
  expect(cardProblem(newLinkCard("text"), false)).toMatch(/Nothing/);
  expect(cardProblem(newLinkCard("products"), false)).toBe("");
});
test("moves a card, and leaves the ends alone", () => {
  expect(movedCard(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
  expect(movedCard(["a", "b"], 0, -1)).toEqual(["a", "b"]);
});
