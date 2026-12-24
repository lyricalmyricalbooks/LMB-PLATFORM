// The shop's own checkout questions (24 December 2026): what the owner asks, which bags are asked, and what counts as an
// answer. One copy for the settings page, checkout and the server (functions/checkoutAnswers.js), which checks every
// answer again before it makes the order.
//
// The questions are public (settings/website `checkoutQuestions`); the answers live only on the order (`answers`), each
// with the question's words as the shopper read them, so editing or deleting a question never changes an old order.
// Days are shop calendar days (YYYY-MM-DD), never moments.

export type QuestionKind = "date" | "text" | "pick" | "yes" | "long" | "other";
export type QuestionChoice = { id: string; label: string; photoUrl?: string };
/** What goes in an "other" box: only the keyboard and the check differ. */
export type OtherInput = "number" | "phone" | "email" | "link" | "any";
export type CheckoutQuestion = {
  id: string; kind: QuestionKind; label: string; help: string; required: boolean;
  /** Only asked when one of these products is in the bag; empty = every bag. */
  only: string[];
  choices: QuestionChoice[];
  /** The most letters a written answer may have. */
  max: number;
  input: OtherInput;
  /** Dates: days of notice, how many days ahead, the weekdays that can be picked (0 = Sunday) and single days off. */
  notice: number; ahead: number; weekdays: number[]; daysOff: string[];
};
export type CheckoutAnswer = { id: string; kind: QuestionKind; label: string; value: string };
export type AnswerProblem = "missing" | "day" | "choice" | "email" | "link" | "number" | "phone";

export const QUESTION_KINDS: readonly QuestionKind[] = ["date", "text", "pick", "yes", "long", "other"];
export const OTHER_INPUTS: readonly OtherInput[] = ["number", "phone", "email", "link", "any"];
export const MAX_QUESTIONS = 8;
export const MAX_CHOICES = 12;
export const MAX_ONLY = 50;
export const LABEL_MAX = 120;
export const HELP_MAX = 200;
export const CHOICE_MAX = 60;
const LONGEST: Record<QuestionKind, number> = { date: 10, text: 120, pick: CHOICE_MAX, yes: 3, long: 500, other: 200 };
const USUAL: Record<QuestionKind, number> = { date: 10, text: 40, pick: CHOICE_MAX, yes: 3, long: 500, other: 200 };

const words = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const whole = (v: unknown, low: number, high: number, usual: number) => {
  const n = Number(v);
  return v !== null && v !== "" && Number.isFinite(n) ? Math.max(low, Math.min(high, Math.round(n))) : usual;
};
const idLike = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);
export const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekdayOf = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const pageLink = (v: unknown) => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) && v.length <= 1000 ? v : "");

/** One question, cleaned. Null when it can't be asked (no words, or nothing to pick from). */
export function cleanQuestion(raw: unknown): CheckoutQuestion | null {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const kind = src.kind as QuestionKind;
  const label = words(src.label, LABEL_MAX);
  if (!QUESTION_KINDS.includes(kind) || !label || !idLike(src.id)) return null;
  const seen = new Set<string>();
  const choices = kind !== "pick" ? [] : (Array.isArray(src.choices) ? src.choices : []).flatMap((c: any) => {
    const choice = words(c?.label, CHOICE_MAX);
    if (!choice || !idLike(c?.id) || seen.has(c.id)) return [];
    seen.add(c.id);
    const photoUrl = pageLink(c.photoUrl);
    return [{ id: c.id as string, label: choice, ...(photoUrl ? { photoUrl } : {}) }];
  }).slice(0, MAX_CHOICES);
  if (kind === "pick" && !choices.length) return null;
  const weekdays = [...new Set((Array.isArray(src.weekdays) ? src.weekdays : [1, 2, 3, 4, 5]).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) as number[])].sort();
  if (kind === "date" && !weekdays.length) return null;
  return {
    id: src.id, kind, label, help: words(src.help, HELP_MAX), required: src.required === true,
    only: [...new Set((Array.isArray(src.only) ? src.only : []).filter((p): p is string => typeof p === "string" && p.length > 0 && p.length <= 160))].slice(0, MAX_ONLY),
    choices, max: whole(src.max, 1, LONGEST[kind], USUAL[kind]),
    input: OTHER_INPUTS.includes(src.input as OtherInput) ? src.input as OtherInput : "any",
    notice: whole(src.notice, 0, 60, 2), ahead: whole(src.ahead, 1, 365, 60), weekdays,
    daysOff: [...new Set((Array.isArray(src.daysOff) ? src.daysOff : []).filter(isDay))].sort().slice(0, 60),
  };
}

export function cleanQuestions(raw: unknown): CheckoutQuestion[] {
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : []).flatMap((q) => {
    const clean = cleanQuestion(q);
    if (!clean || seen.has(clean.id)) return [];
    seen.add(clean.id);
    return [clean];
  }).slice(0, MAX_QUESTIONS);
}

/** The questions this bag is asked. A day is only asked when something is sent or picked up. */
export function questionsFor(questions: CheckoutQuestion[], productIds: string[], physical: boolean): CheckoutQuestion[] {
  const inBag = new Set(productIds);
  return questions.filter((q) => (q.kind !== "date" || physical) && (!q.only.length || q.only.some((id) => inBag.has(id))));
}

export type DayChoice = { day: string; open: boolean };
/** Whether a day can be picked. `today` is the shop's own day. */
export function dayOpen(q: CheckoutQuestion, day: string, today: string): boolean {
  return isDay(day) && day >= addDays(today, q.notice) && day <= addDays(today, q.notice + q.ahead)
    && q.weekdays.includes(weekdayOf(day)) && !q.daysOff.includes(day);
}
/** The days shown, from the first that can be picked; a day the shop is closed stays in the row, crossed out. */
export function dayChoices(q: CheckoutQuestion, today: string, count = 14): DayChoice[] {
  const last = addDays(today, q.notice + q.ahead);
  let day = addDays(today, q.notice);
  while (day <= last && !dayOpen(q, day, today)) day = addDays(day, 1);
  const out: DayChoice[] = [];
  for (; day <= last && out.length < count; day = addDays(day, 1)) out.push({ day, open: dayOpen(q, day, today) });
  while (out.length && !out[out.length - 1].open) out.pop();
  return out;
}

/** What is wrong with one answer, or "" when it can be kept. An empty answer is only wrong when it must be given. */
export function answerProblem(q: CheckoutQuestion, value: unknown, today: string): AnswerProblem | "" {
  const v = typeof value === "string" ? value.trim() : "";
  // A day that must be picked while none is open can't be: the page doesn't ask it, and the order still goes through.
  if (!v) return q.required && (q.kind !== "date" || dayChoices(q, today, 1).length > 0) ? "missing" : "";
  if (q.kind === "date") return dayOpen(q, v, today) ? "" : "day";
  if (q.kind === "pick") return q.choices.some((c) => c.id === v) ? "" : "choice";
  if (q.kind === "yes") return v === "yes" || v === "no" ? "" : "choice";
  if (q.kind === "other") {
    if (q.input === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "email";
    if (q.input === "link") return /^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(v) ? "" : "link";
    if (q.input === "number") return /^-?\d{1,12}([.,]\d{1,4})?$/.test(v) ? "" : "number";
    if (q.input === "phone") return v.replace(/\D/g, "").length >= 6 ? "" : "phone";
  }
  return "";
}

/** The answer as it is kept on the order: a pick keeps its words, so the order still reads right if a choice is renamed. */
function kept(q: CheckoutQuestion, value: string): string {
  if (q.kind === "pick") return q.choices.find((c) => c.id === value)?.label || "";
  return q.kind === "long" ? value.trim().slice(0, q.max) : value.replace(/\s+/g, " ").trim().slice(0, q.max);
}

/**
 * Checks a whole set of answers (question id → value). `questions` are the ones this bag is asked: anything else sent is
 * dropped. `problems` names the ones to fix; `answers` is what the order keeps, in the shop's order.
 */
export function checkAnswers(questions: CheckoutQuestion[], given: unknown, today: string): { answers: CheckoutAnswer[]; problems: Record<string, AnswerProblem> } {
  const from = (given && typeof given === "object" && !Array.isArray(given) ? given : {}) as Record<string, unknown>;
  const problems: Record<string, AnswerProblem> = {};
  const answers = questions.flatMap((q) => {
    const problem = answerProblem(q, from[q.id], today);
    if (problem) { problems[q.id] = problem; return []; }
    const value = typeof from[q.id] === "string" ? kept(q, from[q.id] as string) : "";
    return value ? [{ id: q.id, kind: q.kind, label: q.label, value }] : [];
  });
  return { answers, problems };
}

/** An order's answers, safe to draw whatever was stored. */
export function orderAnswers(order: any): CheckoutAnswer[] {
  return (Array.isArray(order?.answers) ? order.answers : []).flatMap((a: any) => {
    const label = words(a?.label, LABEL_MAX);
    const value = typeof a?.value === "string" ? a.value.trim().slice(0, 500) : "";
    return label && value && QUESTION_KINDS.includes(a.kind) ? [{ id: String(a.id || label), kind: a.kind as QuestionKind, label, value }] : [];
  }).slice(0, MAX_QUESTIONS);
}

/** An answer in words: "Friday, January 8", "Yes", or what was typed. */
export function answerWords(answer: Pick<CheckoutAnswer, "kind" | "value">, language: boolean | string = "en"): string {
  const lang = language === true ? "fr" : language || "en";
  if (answer.kind === "yes") return (({ fr: ["Oui", "Non"], es: ["Sí", "No"], de: ["Ja", "Nein"] } as Record<string, string[]>)[lang] || ["Yes", "No"])[answer.value === "yes" ? 0 : 1];
  if (answer.kind !== "date" || !isDay(answer.value)) return answer.value;
  return new Intl.DateTimeFormat(({ fr: "fr-CA", es: "es", de: "de" } as Record<string, string>)[lang] || "en-CA", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date(`${answer.value}T12:00:00Z`));
}
