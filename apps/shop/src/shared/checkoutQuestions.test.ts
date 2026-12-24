import { describe, expect, it } from "vitest";
import * as shop from "./checkoutQuestions";
import * as server from "../../functions/shared/checkoutQuestions.js";

const TODAY = "2027-01-04"; // a Monday
const DATE = { id: "when", kind: "date", label: "When should it arrive?", required: true, notice: 2, ahead: 10, weekdays: [1, 2, 3, 4, 5], daysOff: ["2027-01-07"] };
const NAME = { id: "name", kind: "text", label: "Name for the engraving?", only: ["mug"], max: 20 };
const WRAP = { id: "wrap", kind: "pick", label: "How should we wrap it?", choices: [{ id: "a", label: "Plain" }, { id: "b", label: "Ribbon" }] };

describe.each([["page", shop], ["server", server as unknown as typeof shop]])("checkout questions (%s copy)", (_name, lib) => {
  const all = lib.cleanQuestions([DATE, NAME, WRAP]);

  it("drops what can't be asked, and never more than it allows", () => {
    expect(all.map((q) => q.id)).toEqual(["when", "name", "wrap"]);
    expect(lib.cleanQuestions([{ ...NAME, label: " " }, { ...WRAP, choices: [] }, { ...DATE, weekdays: [] }, { ...NAME, kind: "file" }, { ...NAME, id: "a b" }, null])).toEqual([]);
    expect(lib.cleanQuestions([NAME, NAME])).toHaveLength(1);
    expect(lib.cleanQuestions(Array.from({ length: 20 }, (_, i) => ({ ...NAME, id: `q${i}` })))).toHaveLength(lib.MAX_QUESTIONS);
    expect(lib.cleanQuestions("no")).toEqual([]);
    expect(lib.cleanQuestion({ ...WRAP, choices: [{ id: "a", label: "Plain", photoUrl: "javascript:alert(1)" }] })?.choices).toEqual([{ id: "a", label: "Plain" }]);
  });

  it("asks only the bags it is for, and never a day for downloads", () => {
    expect(lib.questionsFor(all, ["tea"], true).map((q) => q.id)).toEqual(["when", "wrap"]);
    expect(lib.questionsFor(all, ["tea", "mug"], true).map((q) => q.id)).toEqual(["when", "name", "wrap"]);
    expect(lib.questionsFor(all, ["mug"], false).map((q) => q.id)).toEqual(["name", "wrap"]);
  });

  it("shows days from the first open one, with closed days crossed out", () => {
    const days = lib.dayChoices(all[0], TODAY);
    expect(days[0]).toEqual({ day: "2027-01-06", open: true });
    expect(days.find((d) => d.day === "2027-01-07")?.open).toBe(false); // a day off
    expect(days.find((d) => d.day === "2027-01-09")?.open).toBe(false); // Saturday
    expect(days.at(-1)).toEqual({ day: "2027-01-15", open: true }); // the 16th is a Saturday, so the row ends before it
    expect(lib.dayOpen(all[0], "2027-01-05", TODAY)).toBe(false); // too soon
    expect(lib.dayOpen(all[0], "2027-01-18", TODAY)).toBe(false); // too far
    expect(lib.dayOpen(all[0], "2027-02-31", TODAY)).toBe(false);
  });

  it("keeps good answers in the shop's words and names the bad ones", () => {
    expect(lib.checkAnswers(all, { when: "2027-01-08", name: "  Elin  ", wrap: "b", extra: "x" }, TODAY)).toEqual({
      problems: {}, answers: [
        { id: "when", kind: "date", label: DATE.label, value: "2027-01-08" },
        { id: "name", kind: "text", label: NAME.label, value: "Elin" },
        { id: "wrap", kind: "pick", label: WRAP.label, value: "Ribbon" },
      ],
    });
    expect(lib.checkAnswers(all, { wrap: "z" }, TODAY).problems).toEqual({ when: "missing", wrap: "choice" });
    expect(lib.checkAnswers(all, { when: "2027-01-09" }, TODAY).problems).toEqual({ when: "day" });
    expect(lib.checkAnswers(all, null, TODAY).problems).toEqual({ when: "missing" });
    expect(lib.checkAnswers(all, { when: "2027-01-08", name: "x".repeat(50) }, TODAY).answers[1].value).toHaveLength(20);
  });

  it("checks what goes in an 'other' box", () => {
    const other = (input: string) => lib.cleanQuestion({ id: "o", kind: "other", label: "More?", input })!;
    const bad = (input: string, v: string) => lib.answerProblem(other(input), v, TODAY);
    expect([bad("email", "a@b"), bad("link", "nope"), bad("number", "ten"), bad("phone", "12")]).toEqual(["email", "link", "number", "phone"]);
    expect([bad("email", "a@b.co"), bad("link", "example.com/x"), bad("number", "12,5"), bad("phone", "+1 555 0100"), bad("any", "ok")]).toEqual(["", "", "", "", ""]);
  });

  it("reads back in words, in both languages, whatever was stored", () => {
    expect(lib.answerWords({ kind: "date", value: "2027-01-08" })).toBe("Friday, January 8, 2027");
    expect(lib.answerWords({ kind: "date", value: "2027-01-08" }, true)).toMatch(/vendredi/);
    expect(lib.answerWords({ kind: "yes", value: "no" }, true)).toBe("Non");
    expect(lib.orderAnswers({ answers: [{ id: "a", kind: "text", label: "Q", value: "V" }, { kind: "bad", label: "Q", value: "V" }, null, { kind: "text", label: "Q", value: 3 }] })).toHaveLength(1);
    expect(lib.orderAnswers({})).toEqual([]);
  });

  it("never holds up an order over a day when no day is open", () => {
    // Only Mondays, and the one Monday in reach is a day off.
    const shut = lib.cleanQuestions([{ ...DATE, notice: 1, ahead: 7, weekdays: [1], daysOff: ["2027-01-11"] }]);
    expect(lib.dayChoices(shut[0], TODAY)).toEqual([]);
    expect(lib.checkAnswers(shut, {}, TODAY)).toEqual({ answers: [], problems: {} });
  });
});
