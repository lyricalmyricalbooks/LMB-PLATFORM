import { describe, expect, it } from "vitest";
import { answersHtml, answersOf } from "./checkoutAnswers.js";

const WEBSITE = { checkoutQuestions: [
  { id: "when", kind: "date", label: "When should it arrive?", required: true, notice: 1, ahead: 30, weekdays: [0, 1, 2, 3, 4, 5, 6] },
  { id: "name", kind: "text", label: "Name on it?", only: ["mug"], required: true },
] };
const draft = (more) => ({ items: [{ id: "tea" }], fulfillmentSelection: { method: "shipping" }, ...more });

describe("answers at checkout", () => {
  it("keeps the checked answers and nothing when the shop asks nothing", () => {
    expect(answersOf(draft({ answers: { when: "2027-01-06", hack: "x" } }), WEBSITE, "2027-01-04")).toEqual({ answers: [{ id: "when", kind: "date", label: "When should it arrive?", value: "2027-01-06" }] });
    expect(answersOf(draft({ answers: { when: "2027-01-06" } }), {}, "2027-01-04")).toEqual({});
    expect(answersOf({ items: [{ id: "ebook" }] }, WEBSITE, "2027-01-04")).toEqual({});
  });

  it("refuses an order that misses one, naming it", () => {
    const refusal = (d) => { try { answersOf(d, WEBSITE, "2027-01-04"); } catch (err) { return [err.code, err.problems]; } };
    expect(refusal(draft())).toEqual(["question_answers", { when: "missing" }]);
    expect(refusal(draft({ items: [{ id: "mug" }], answers: { when: "2027-01-04" } }))).toEqual(["question_answers", { when: "day", name: "missing" }]);
  });

  it("writes them safely in an email", () => {
    const html = answersHtml({ answers: [{ id: "a", kind: "long", label: "<b>Hi</b>", value: "one\n<script>" }, { id: "w", kind: "date", label: "When", value: "2027-01-08" }] });
    expect(html).toContain("&lt;b&gt;Hi&lt;/b&gt;");
    expect(html).toContain("one<br>&lt;script&gt;");
    expect(html).toContain("Friday, January 8, 2027");
    expect(answersHtml({})).toBe("");
  });
});
