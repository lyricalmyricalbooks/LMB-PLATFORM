import { describe, expect, it } from "vitest";
import { OTHER, answerOf, formMessage, missingAnswers, questionsOf } from "./formBuilder";
import { buildContactMessage } from "./contactMessages";

const blocks = [
  { id: "a", label: "What is it about?", kind: "choice", required: "yes", options: "An order\nA custom piece\nAn order" },
  { id: "b", label: "Pick any", kind: "choices", options: "Red\nBlue" },
  { id: "c", label: "Hidden", kind: "short", hidden: true },
  { id: "d", label: "  ", kind: "short" },
  { id: "e", label: "Choice with nothing", kind: "choice", options: "" },
  { id: "f", label: "Odd kind", kind: "upload" },
  { id: "g", label: "I agree", kind: "tick", required: true },
];

describe("Studio forms", () => {
  it("reads the question blocks: hidden and unlabelled ones left out, choices de-duplicated, odd kinds as short answers", () => {
    const qs = questionsOf(blocks);
    expect(qs.map(q => [q.id, q.kind, q.required])).toEqual([["a", "choice", true], ["b", "choices", false], ["e", "short", false], ["f", "short", false], ["g", "tick", true]]);
    expect(qs[0].options).toEqual(["An order", "A custom piece"]);
    expect(questionsOf(undefined)).toEqual([]);
    expect(questionsOf(Array.from({ length: 40 }, (_, i) => ({ label: `Q${i}` })))).toHaveLength(30);
  });

  it("answers Other with the person's own words, and only picks that are on the list", () => {
    const [a, b] = questionsOf(blocks);
    expect(answerOf(a, { value: OTHER, other: "A gift" }, "Other")).toBe("Other: A gift");
    expect(answerOf(a, { value: OTHER }, "Other")).toBe("");
    expect(answerOf(a, { value: "Not on the list" }, "Other")).toBe("");
    expect(answerOf(b, { picked: ["Blue", "Green", OTHER], other: "Teal" }, "Autre")).toBe("Blue, Autre: Teal");
  });

  it("asks again for required questions left blank, and builds the message from the answers when nothing was typed", () => {
    const qs = questionsOf(blocks);
    expect(missingAnswers(qs, {}, "Other")).toEqual(["a", "g"]);
    const replies = { a: { value: "An order" }, g: { value: "yes" } };
    expect(missingAnswers(qs, replies, "Other")).toEqual([]);
    const { answers, message } = formMessage(qs, replies, "Other", "  ", "Orders");
    expect(answers).toHaveLength(5);
    expect(message).toBe("What is it about?: An order\nI agree: Yes");
    expect(formMessage(qs, replies, "Other", "Hi there", "Orders").message).toBe("Hi there");
    expect(formMessage([], {}, "Other", "", "Orders").message).toBe("Orders");
  });

  it("keeps the inbox record inside what the rules allow", () => {
    const long = "x".repeat(3000);
    const record = buildContactMessage({ name: "Ada", email: "ada@example.com", message: "m", form: long, answers: Array.from({ length: 40 }, () => ({ label: long, value: long })) } as any);
    expect(record.form!.length).toBeLessThanOrEqual(80);
    expect(record.answers!.length).toBeLessThanOrEqual(30);
    expect(record.answers![0].label.length).toBeLessThanOrEqual(120);
    expect(record.answers![0].value.length).toBeLessThanOrEqual(2000);
  });
});
