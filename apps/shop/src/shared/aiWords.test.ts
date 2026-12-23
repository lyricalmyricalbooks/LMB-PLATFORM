import { describe, expect, it } from "vitest";
import { aiWrote, withAiWords, wordsMark } from "./aiWords";

describe("which words an AI wrote", () => {
  it("holds while the words are the AI's and lets go once they are rewritten", () => {
    const book: any = { description: "A mug thrown by hand.", title: "Moss mug" };
    book.aiWords = withAiWords(undefined, { description: book.description });
    expect(aiWrote(book, "description")).toBe(true);
    expect(aiWrote(book, "title")).toBe(false);
    expect(aiWrote({ ...book, description: "A  mug thrown\nby hand. " }, "description")).toBe(true);
    expect(aiWrote({ ...book, description: "My own words." }, "description")).toBe(false);
  });
  it("adds to earlier marks, never marks nothing, and copes with anything saved", () => {
    expect(withAiWords({ title: "x" }, { metaDescription: "Words", description: " " })).toEqual({ title: "x", metaDescription: wordsMark("Words") });
    expect(aiWrote({ description: "", aiWords: { description: "" } }, "description")).toBe(false);
    expect(aiWrote({ description: "a", aiWords: "no" }, "description")).toBe(false);
    expect(aiWrote(null, "title")).toBe(false);
  });
});
