// Forms built in Studio (plan "Studio to Shopify/Squarespace level", phase 5, 2 December 2026). A Form section asks
// for a name and an email (every message needs someone to answer), then the owner's own questions, each a block:
// a short or long answer, one choice, several choices, a tick box, a date or a number. Every choice list ends in
// Other with a box for the person's own words (Julian, 26 November 2026). Answers go to the shop's inbox (Messages)
// as an ordinary contact message with the form's name and the answers (contactMessages.ts), so the inbox, the email
// to the shop and the privacy export already cover them. Pure: the section renders, this decides.
import { MAX_FORM_ANSWERS, answersText, type FormAnswer } from "./contactMessages";

export const QUESTION_KINDS = ["short", "long", "choice", "choices", "tick", "date", "number"] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export type Question = { id: string; label: string; kind: QuestionKind; required: boolean; options: string[]; hint: string };
/** What a person typed or picked: text for most kinds, the picked options for several choices, plus Other's words. */
export type Reply = { value?: string; picked?: string[]; other?: string };

export const OTHER = "__other__";
const MAX_OPTIONS = 30;

/** The section's question blocks as questions: hidden ones left out, at most 30 (the inbox keeps 30 answers). */
export function questionsOf(blocks: unknown): Question[] {
  if (!Array.isArray(blocks)) return [];
  return blocks
    .filter((b: any) => b && !b.hidden && String(b.label || "").trim())
    .slice(0, MAX_FORM_ANSWERS)
    .map((b: any, i: number) => {
      const kind = (QUESTION_KINDS as readonly string[]).includes(b.kind) ? b.kind as QuestionKind : "short";
      const options = [...new Set(String(b.options || "").split(/\r?\n/).map((o: string) => o.trim()).filter(Boolean))].slice(0, MAX_OPTIONS);
      return { id: String(b.id || `q${i}`), label: String(b.label).trim().slice(0, 120), kind, required: b.required === "yes" || b.required === true, options, hint: String(b.hint || "").trim() };
    })
    // A choice question with nothing to choose reads as a short answer.
    .map(q => ((q.kind === "choice" || q.kind === "choices") && !q.options.length ? { ...q, kind: "short" as const } : q));
}

/** One question's answer as the inbox shows it ("" when left blank). */
export function answerOf(q: Question, reply: Reply | undefined, otherWord: string): string {
  const other = String(reply?.other || "").trim();
  if (q.kind === "choices") {
    const picked = (reply?.picked || []).filter(p => p !== OTHER && q.options.includes(p));
    if ((reply?.picked || []).includes(OTHER) && other) picked.push(`${otherWord}: ${other}`);
    return picked.join(", ");
  }
  if (q.kind === "choice") {
    const value = String(reply?.value || "");
    if (value === OTHER) return other ? `${otherWord}: ${other}` : "";
    return q.options.includes(value) ? value : "";
  }
  if (q.kind === "tick") return reply?.value === "yes" ? "Yes" : "";
  return String(reply?.value || "").trim().slice(0, 2000);
}

/** The ids of required questions left blank (Other picked with no words counts as blank). */
export function missingAnswers(questions: Question[], replies: Record<string, Reply>, otherWord: string): string[] {
  return questions.filter(q => q.required && !answerOf(q, replies[q.id], otherWord)).map(q => q.id);
}

/** Everything the inbox keeps: the answers in order, and the message box's text (typed words, else the answers). */
export function formMessage(questions: Question[], replies: Record<string, Reply>, otherWord: string, typed: string, formName: string): { answers: FormAnswer[]; message: string } {
  const answers = questions.map(q => ({ label: q.label, value: answerOf(q, replies[q.id], otherWord) }));
  const message = typed.trim() || answersText(answers) || formName || "-";
  return { answers, message };
}
