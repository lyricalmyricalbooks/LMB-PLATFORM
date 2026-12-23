import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { answerParts, artFor, barsFor, leadRow, sizeOf } from "./tileRules";
import { Answer, Shown, Tiles } from "./tiles";

describe("the helper's answers as tiles", () => {
  it("turns figures given line by line into tiles, and leaves words as words", () => {
    expect(answerParts("Your best sellers:\n- Blue mug: 12 sold\n- **Tea towel**: 8 sold.\nThe mugs are running out.")).toEqual({
      lead: "Your best sellers", rows: [["Blue mug", "12 sold"], ["Tea towel", "8 sold"]], tail: "The mugs are running out." });
    expect(answerParts("You sold 12 products this week.")).toBeNull();
    expect(answerParts("Sales: $40")).toBeNull();
    expect(answerParts("You open at 10:30 and close at 17:00.\nSee you then.")).toBeNull();
    expect(answerParts("Mug: 3\nMug: 4")).toBeNull();
  });
  it("never loses a word of the answer", () => {
    const said = "November was good.\nSales: $1,284\nOrders: 31\nNote: ask me about December\nThat's all.";
    const shown = renderToStaticMarkup(<Answer text={said} />).replace(/<[^>]+>/g, " ");
    for (const word of said.match(/[\w$,']+/g)!) expect(shown.replace(/&#x27;/g, "'")).toContain(word.replace(/,$/, ""));
  });
  it("draws bars only for the same kind of figure", () => {
    expect(barsFor(["12 sold", "6 sold", "0 sold"])).toEqual([100, 50, 0]);
    expect(barsFor(["CA$1,000.00", "CA$250.00"])).toEqual([100, 25]);
    expect(barsFor(["$1,284", "31"])).toBeNull();
    expect(barsFor(["-$20", "$30"])).toBeNull();
    expect(barsFor(["0", "0"])).toBeNull();
    expect(barsFor(["Dec 26, 2026", "10%"])).toBeNull();
  });
  it("puts a picture of what the answer is about beside its title", () => {
    expect(["Refund on order 1040", "Put 2 products on sale, 20% off", "3 orders need you", "2 products to restock", "Your week, Dec 14 to Dec 20", "How your shop is doing, 2026", "Your best customers", "Write down a cost"].map(artFor)).toEqual(["returns", "tag", "parcel", "shelf", "coins", "coins", "people", "receipt"]);
    expect(artFor("Hello")).toBeNull();
  });
  it("puts the first person's name large and lists the others", () => {
    const html = renderToStaticMarkup(<Shown tone="lilac" title="Your best customers" rows={[["Cleo", "$60, 1 order"], ["Ada", "$40, 1 order"], ["Ben", "$20, 1 order"], ["Cy", "1 booking"]]} />);
    expect(html).toContain('<p class="hb-figure">Cleo</p>');
    for (const name of ["Ada", "Ben", "Cy"]) expect(html).toContain(`<dt>${name}</dt>`);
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
