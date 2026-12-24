import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { packingSlipHtml } from "../orderPrint";
import { OrderAnswers } from "./OrderAnswers";
import { moved, newQuestion, questionNote, questionProblem } from "./questionsView";

const TODAY = "2027-01-04";
const name = (id: string) => ({ mug: "Mug", tea: "Tea", oil: "Oil" } as Record<string, string>)[id];
const order = { id: "o1", customer: { name: "Dana Reed" }, items: [], answers: [
  { id: "when", kind: "date", label: "When should it arrive?", value: "2027-01-08" }, { id: "engrave", kind: "text", label: "Name?", value: "<b>Elin</b>" }] };

describe("checkout questions in the admin", () => {
  it("says who is asked, and warns when nobody can be", () => {
    expect(questionNote({ ...newQuestion("date"), required: true }, name, TODAY)).toEqual({ text: "A date, must be answered" });
    expect(questionNote({ ...newQuestion("text"), only: ["mug", "tea"] }, name, TODAY).text).toBe("Only with Mug and Tea");
    expect(questionNote({ ...newQuestion("text"), only: ["mug", "tea", "oil"] }, name, TODAY).text).toBe("Only with Mug, Tea and 1 more");
    expect(questionNote({ ...newQuestion("text"), only: ["gone"] }, name, TODAY).warn).toBe(true);
    expect(questionNote({ ...newQuestion("date"), notice: 1, ahead: 7, weekdays: [1], daysOff: ["2027-01-11"] }, name, TODAY).warn).toBe(true);
  });

  it("won't save a question nobody could answer", () => {
    expect(questionProblem(newQuestion("text"))).toBe("Write your question.");
    expect(questionProblem({ ...newQuestion("pick"), label: "Wrap?" })).toBe("Give at least two choices.");
    expect(questionProblem({ ...newQuestion("date"), weekdays: [] })).toBe("Pick at least one weekday.");
    expect(questionProblem({ ...newQuestion("yes"), label: "Gift?" })).toBe("");
    expect(moved([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
  });

  it("shows an order's answers with the day as a calendar leaf, and nothing on an order that wasn't asked", () => {
    const html = renderToStaticMarkup(<OrderAnswers order={order} />);
    expect(html).toContain("Dana asked for");
    expect(html).toContain('dateTime="2027-01-08"');
    expect(html).toContain("&lt;b&gt;Elin");
    expect(renderToStaticMarkup(<OrderAnswers order={{ ...order, answers: undefined }} />)).toBe("");
  });

  it("prints the answers on the packing slip, safely and in French when asked", () => {
    const slip = packingSlipHtml(order);
    expect(slip).toContain("When should it arrive?");
    expect(slip).toContain("&lt;b&gt;Elin");
    expect(slip).not.toContain("<b>Elin");
    expect(packingSlipHtml(order, { fr: true })).toContain("janvier");
  });
});
