// The words and starting points of Settings › Checkout questions; the rules themselves are src/shared/checkoutQuestions.ts.
import { cleanQuestion, dayChoices, type CheckoutQuestion, type OtherInput, type QuestionKind } from "../../../shared/checkoutQuestions";

export const KINDS: { kind: QuestionKind; name: string; start: string; example: string }[] = [
  { kind: "date", name: "A date", start: "When should it arrive?", example: "When should it arrive?" },
  { kind: "text", name: "A few words", start: "", example: "Name for the engraving?" },
  { kind: "pick", name: "Pick one", start: "", example: "How should we wrap it?" },
  { kind: "yes", name: "Yes or no", start: "", example: "Can we leave it by the door?" },
  { kind: "long", name: "A longer note", start: "", example: "Anything we should know?" },
  { kind: "other", name: "Something else", start: "", example: "A number for the driver?" },
];
export const INPUT_NAMES: Record<OtherInput, string> = { number: "A number", phone: "A phone number", email: "An email address", link: "A web link", any: "Anything" };
/** Monday first, as the calendar at checkout usually starts. */
export const WEEK: { day: number; name: string; short: string }[] = [
  { day: 1, name: "Monday", short: "Mon" }, { day: 2, name: "Tuesday", short: "Tue" }, { day: 3, name: "Wednesday", short: "Wed" }, { day: 4, name: "Thursday", short: "Thu" },
  { day: 5, name: "Friday", short: "Fri" }, { day: 6, name: "Saturday", short: "Sat" }, { day: 0, name: "Sunday", short: "Sun" },
];

export const newId = () => `q${Math.random().toString(36).slice(2, 10)}`;
export function newQuestion(kind: QuestionKind): CheckoutQuestion {
  return {
    id: newId(), kind, label: KINDS.find((k) => k.kind === kind)!.start, help: "", required: false, only: [],
    choices: kind === "pick" ? [{ id: newId(), label: "" }, { id: newId(), label: "" }] : [],
    max: { date: 10, text: 40, pick: 60, yes: 3, long: 500, other: 200 }[kind], input: kind === "other" ? "number" : "any",
    notice: 2, ahead: 60, weekdays: [1, 2, 3, 4, 5], daysOff: [],
  };
}

const listed = (names: string[]) => (names.length <= 2 ? names.join(" and ") : `${names[0]}, ${names[1]} and ${names.length - 2} more`);

/** The line under a question: what kind it is, and who is asked. */
export function questionNote(q: CheckoutQuestion, nameOf: (id: string) => string | undefined, today: string): { text: string; warn?: boolean } {
  if (q.kind === "date" && !dayChoices(q, today, 1).length) return { text: "No day is open, so nobody is asked", warn: true };
  const kind = q.kind === "pick" ? `${q.choices.length} choice${q.choices.length === 1 ? "" : "s"}` : q.kind === "other" ? INPUT_NAMES[q.input] : KINDS.find((k) => k.kind === q.kind)!.name;
  if (q.only.length) {
    const names = q.only.map(nameOf).filter(Boolean) as string[];
    return names.length ? { text: `Only with ${listed(names)}` } : { text: "Its products are no longer in your shop, so nobody is asked", warn: true };
  }
  return { text: q.required ? `${kind}, must be answered` : kind };
}

/** Why a question can't be saved yet, or "". */
export function questionProblem(q: CheckoutQuestion): string {
  if (!q.label.trim()) return "Write your question.";
  if (q.kind === "pick" && q.choices.filter((c) => c.label.trim()).length < 2) return "Give at least two choices.";
  if (q.kind === "date" && !q.weekdays.length) return "Pick at least one weekday.";
  return cleanQuestion(q) ? "" : "Check the question and try again.";
}

export function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
