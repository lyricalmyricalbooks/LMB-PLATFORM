// Which of a product's words an AI wrote (platform search plan, stage 1, 23 December 2026). Google asks shops to say so
// in the shopping listing. The product keeps a short mark of the words as they were written; once the owner rewrites
// them the mark no longer fits, and the listing stops saying it.
type Marks = Partial<Record<AiWordsField, string>>;
export type AiWordsField = "title" | "description" | "metaDescription";
export const AI_WORDS_FIELDS: AiWordsField[] = ["title", "description", "metaDescription"];

/** A short mark of some words; spacing doesn't count. "" for no words. */
export function wordsMark(words: unknown): string {
  const text = String(words ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `${text.length.toString(36)}.${hash.toString(36)}`;
}

/** The product's marks with these AI-written words added (`book.aiWords`). */
export function withAiWords(marks: unknown, written: Partial<Record<AiWordsField, unknown>>): Marks {
  const next: Marks = { ...(marks && typeof marks === "object" ? (marks as Marks) : {}) };
  for (const field of AI_WORDS_FIELDS) {
    const mark = field in written ? wordsMark(written[field]) : "";
    if (mark) next[field] = mark;
  }
  return next;
}

/** True while the product still shows the AI's own words there. */
export function aiWrote(book: any, field: AiWordsField): boolean {
  const mark = book?.aiWords?.[field];
  return typeof mark === "string" && mark !== "" && mark === wordsMark(book[field]);
}
