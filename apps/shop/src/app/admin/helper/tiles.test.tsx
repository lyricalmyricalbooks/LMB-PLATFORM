import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { answerParts, barsFor, comparedParts, headlineOf, leadRow, partsOf, saidParts, sizeOf, splitFigure, stepParts } from "./tileRules";
import { Answer, Oops, OrderTop, Shown, Tiles } from "./tiles";

const wordsOf = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
const SAID = [
  "November was good.\nSales: $1,284\nOrders: 31\nNote: ask me about December\nThat's all.",
  "Your best sellers:\nBlue mug: 12 sold\nTea towel: 8 sold\nVase: 2 sold\nMugs are low.",
  "The mug keeps the most.\n| Product | Price | Kept |\n|---|---|---|\n| Mug | $38 | $26 |\n| Vase | $32 | $19 |\nPrices before tax.",
  "Do this:\n1. Fill the neck.\n2. Roll it twice.\nWrite Fragile.",
  "November came to $1,284. That is $212 more than October.",
  "One long answer with no full stop that goes on and on about the shop and its shelves and its people and never quite ends, so it has no short first sentence to lift out",
  "| Broken | table |\n| --- | --- |\n| one |",
  "First line\n\nSecond line, after a gap",
];

describe("the helper's answers on their card", () => {
  it("turns figures given line by line into tiles, and leaves words as words", () => {
    expect(answerParts("Your best sellers:\n- Blue mug: 12 sold\n- **Tea towel**: 8 sold.\nThe mugs are running out.")).toEqual({
      lead: "Your best sellers", rows: [["Blue mug", "12 sold"], ["Tea towel", "8 sold"]], tail: "The mugs are running out." });
    expect(answerParts("You sold 12 products this week.")).toBeNull();
    expect(answerParts("Sales: $40")).toBeNull();
    expect(answerParts("You open at 10:30 and close at 17:00.\nSee you then.")).toBeNull();
    expect(answerParts("Mug: 3\nMug: 4")).toBeNull();
  });
  it("never loses a word of the answer", () => {
    for (const said of SAID) {
      const shown = wordsOf(renderToStaticMarkup(<Answer text={said} />));
      // A step's number is drawn by the list itself.
      for (const word of said.replace(/^\d\. /gm, "").match(/[\w$,']+/g)!) expect(shown).toContain(word.replace(/,$/, ""));
    }
  });
  it("draws bars only for the same kind of figure", () => {
    expect(barsFor(["12 sold", "6 sold", "0 sold"])).toEqual([100, 50, 0]);
    expect(barsFor(["CA$1,000.00", "CA$250.00"])).toEqual([100, 25]);
    expect(barsFor(["$1,284", "31"])).toBeNull();
    expect(barsFor(["-$20", "$30"])).toBeNull();
    expect(barsFor(["0", "0"])).toBeNull();
    expect(barsFor(["Dec 26, 2026", "10%"])).toBeNull();
  });
  it("tells a figure from an address, a date and a sentence", () => {
    expect(splitFigure("$1,284, 31 orders")).toEqual(["$1,284", "31 orders"]);
    expect(splitFigure("CA$60.00")).toEqual(["CA$60.00", ""]); expect(splitFigure("5 left")).toEqual(["5 left", ""]); expect(splitFigure("19.8%")).toEqual(["19.8%", ""]);
    for (const v of ["1 Main St, Toronto", "Dec 26, 2026", "$10 → $12", "None", "Order 19"]) expect([v, splitFigure(v)]).toEqual([v, null]);
  });
  it("draws one bar only when the parts really add up to the total", () => {
    expect(partsOf("$100", [["Rent", "$60, 1 cost"], ["Ink", "$40"]])).toEqual([60, 40]);
    expect(partsOf("$100", [["Rent", "$60"], ["Ink", "$90"]])).toBeNull();
    expect(partsOf("$100", [["Rent", "$20"], ["Ink", "$10"]])).toBeNull();
    expect(partsOf("$100", [["Rent", "US$60"], ["Ink", "$40"]])).toBeNull();
    expect(partsOf("5 costs", [["Rent", "$60"], ["Ink", "$40"]])).toBeNull();
  });
  it("says the answer first, and what was asked small above it", () => {
    expect(headlineOf("What you spent, 2026", [["In all", "$90, 5 costs"], ["Ink", "$90"]])).toEqual({ title: "What you spent, 2026", figure: "$90", note: "5 costs in all", rest: [["Ink", "$90"]] });
    expect(headlineOf("Overdue invoices", [["Overdue invoices", "None"]])).toMatchObject({ kicker: "Overdue invoices", title: "None", rest: [] });
    expect(saidParts("St. Clair is open. Come by.")).toEqual({ title: "St. Clair is open.", rest: "Come by." });
    expect(saidParts("Sales were $1,284.50 in May.")).toEqual({ title: "Sales were $1,284.50 in May.", rest: "" });
  });
  it("lays a comparison out as a table and marks the best only when the last column says so", () => {
    const t = (last: string) => comparedParts(`| Product | ${last} |\n|---|---|\n| Mug | $26 |\n| Vase | $19 |`)!;
    expect(t("Kept").best).toBe(0); expect(t("Costs you").best).toBe(-1);
    expect(comparedParts("This | that")).toBeNull();
  });
  it("numbers steps only when they run on from one", () => {
    expect(stepParts("1. Fold it.\n2. Tape it.")!.steps).toEqual(["Fold it.", "Tape it."]);
    expect(stepParts("1. Fold it.\n3. Tape it.")).toBeNull(); expect(stepParts("In 2026:\n1. One thing")).toBeNull();
  });
  it("shows where an order stands, what is in it and every other row", () => {
    const html = wordsOf(renderToStaticMarkup(<OrderTop title="Order 12" order={{ says: "Paid. Pack it next", steps: ["Paid", "Packed", "Sent", "Arrived"], at: 0, items: [{ id: "m", title: "Mug", detail: "2 of these", price: "$76.00" }] }} rows={[["Who", "Ada"]]} />));
    for (const w of ["Order 12", "Paid. Pack it next", "Arrived", ", not yet", "Mug", "2 of these", "$76.00", "Who", "Ada"]) expect(html).toContain(w);
  });
  it("offers to try again only when that can help", () => {
    expect(renderToStaticMarkup(<Oops again={() => {}}>It broke.</Oops>)).toContain("Try again");
    expect(renderToStaticMarkup(<Oops>All used up.</Oops>)).not.toContain("Try again");
  });
  it("puts the first person's name large and lists the others", () => {
    const html = renderToStaticMarkup(<Shown tone="lilac" title="Your best customers" rows={[["Cleo", "$60, 1 order"], ["Ada", "$40, 1 order"], ["Ben", "$20, 1 order"], ["Cy", "1 booking"]]} />);
    expect(html).toContain('<p class="hp-title">Cleo</p>');
    for (const name of ["Ada", "Ben", "Cy"]) expect(html).toContain(`<dt><span>${name}`);
  });
  it("gives each value the room it needs", () => {
    expect(["CA$12.50", "CA$11.90 → CA$9.80", "Keep its name and price", "Through Stripe, to the way they paid", "a\nb"].map(sizeOf)).toEqual(["figure", "figure", "text", "wide", "long"]);
  });
  it("leads with the main figure and keeps every other row", () => {
    const rows: [string, string][] = [["Sales", "CA$90"], ["Profit", "CA$40"], ["Costs", "CA$50"]];
    expect(leadRow(rows)).toBe(rows[1]);
    expect(leadRow([["Costs", "None written down"]])).toBeNull();
    const shown = renderToStaticMarkup(<Shown tone="mint" title="Your year" rows={rows} />);
    for (const [label, value] of rows) { expect(shown).toContain(label); expect(shown).toContain(value); }
  });
  it("says old and new aloud, and puts the small print under the tiles", () => {
    const shown = renderToStaticMarkup(<Tiles rows={[["Price", "$10 → $12"], ["You can", "Undo it"], ["Careful", "They see it at once"]]} />);
    expect(shown).toContain("was </span>$10</s>"); expect(shown).toContain("becomes </span>$12");
    expect(shown).toContain("You can undo it"); expect(shown).toContain("data-careful");
  });
});
