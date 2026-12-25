// What people answered to one checkout question, counted from the orders on hand. Test and cancelled orders are left out.
import { answerWords, isDay, orderAnswers, type CheckoutQuestion } from "../../../shared/checkoutQuestions";

export type Answered = { order: any; value: string; words: string };
export type AnswerCount = { key: string; name: string; value: number };
export type QuestionAnswers = {
  /** Newest order first. */ all: Answered[];
  /** Pick one and yes or no: each choice still offered, even at none, then answers no longer offered. */ choices: AnswerCount[];
  /** Dates from today on, soonest first. */ days: AnswerCount[];
};

const counts = (o: any) => o?.isTest !== true && !["cancelled", "canceled"].includes(String(o?.status || "").toLowerCase());
const time = (o: any) => new Date(o?.createdAt || 0).getTime() || 0;

export function questionAnswers(q: CheckoutQuestion, orders: any[], today: string): QuestionAnswers {
  const all = orders.filter(counts).flatMap((order) => {
    const a = orderAnswers(order).find((x) => x.id === q.id);
    return a ? [{ order, value: a.value, words: answerWords(a) }] : [];
  }).sort((a, b) => time(b.order) - time(a.order));
  const tally = new Map<string, number>();
  if (q.kind === "pick") for (const c of q.choices) tally.set(c.label, 0);
  if (q.kind === "yes") for (const c of ["Yes", "No"]) tally.set(c, 0);
  if (tally.size) for (const a of all) tally.set(a.words, (tally.get(a.words) || 0) + 1);
  const choices = [...tally].map(([name, value]) => ({ key: name, name, value })).sort((a, b) => b.value - a.value);
  const byDay = new Map<string, number>();
  if (q.kind === "date") for (const a of all) if (isDay(a.value) && a.value >= today) byDay.set(a.value, (byDay.get(a.value) || 0) + 1);
  const days = [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => ({ key, name: answerWords({ kind: "date", value: key }).replace(/, \d{4}$/, ""), value }));
  return { all, choices, days };
}

/** How many orders answered each question, by question id. */
export function answerCounts(orders: any[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of orders) if (counts(o)) for (const a of orderAnswers(o)) out[a.id] = (out[a.id] || 0) + 1;
  return out;
}
