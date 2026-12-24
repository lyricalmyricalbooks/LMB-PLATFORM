// Checkout's side of the shop's own questions (src/shared/checkoutQuestions.ts): the answers as they are typed, kept for
// this tab so a refresh or a trip to PayPal and back never loses them. The server checks every answer again.
import type { AnswerProblem } from "../../../shared/checkoutQuestions";

const KEY = "fm_checkout_answers";
export type Answers = Record<string, string>;

export function savedAnswers(): Answers {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) || "{}");
    return kept && typeof kept === "object" && !Array.isArray(kept)
      ? Object.fromEntries(Object.entries(kept).filter(([, v]) => typeof v === "string").map(([k, v]) => [k, (v as string).slice(0, 500)])) : {};
  } catch { return {}; }
}
export function rememberAnswers(answers: Answers) {
  try { sessionStorage.setItem(KEY, JSON.stringify(answers)); } catch { /* storage blocked: they stay on the page */ }
}
export function clearAnswers() {
  try { sessionStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}

/** The Text & labels line for what is wrong with an answer. */
export const PROBLEM_COPY: Record<AnswerProblem, string> = {
  missing: "coAskMissing", choice: "coAskMissing", day: "coAskDay", email: "coAskEmail", link: "coAskLink", number: "coAskNumber", phone: "coAskPhone",
};
export const askId = (id: string) => `checkout-ask-${id}`;
