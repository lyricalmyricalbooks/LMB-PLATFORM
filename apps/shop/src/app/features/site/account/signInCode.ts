// Asking for a sign-in code and handing it back (functions/signInCodes.js). The server answers with a short reason code;
// the words a customer reads are in Text & labels › Customer account.
import { functionFetch } from "../../../lib/functionsBase";

export type CodeProblem = "accountCodeEmailError" | "accountCodeSendError" | "accountCodeTooManyError" | "accountCodeWrongError" | "accountCodeExpiredError" | "accountCodeCheckError";

const PROBLEMS: Record<string, CodeProblem> = {
  bad_email: "accountCodeEmailError",
  too_many: "accountCodeTooManyError",
  wrong_code: "accountCodeWrongError",
  expired: "accountCodeExpiredError",
};

export class SignInProblem extends Error {
  constructor(readonly copyKey: CodeProblem) { super(copyKey); }
}

async function ask(body: Record<string, unknown>, otherwise: CodeProblem): Promise<any> {
  let answer: any = null;
  try {
    const res = await functionFetch("validateDiscountCode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    answer = await res.json().catch(() => null);
    if (res.ok && answer?.ok) return answer;
  } catch { /* offline or blocked: the general message */ }
  throw new SignInProblem(PROBLEMS[answer?.code] || otherwise);
}

/** Emails a code; the answer's id is what the code is checked against, and only this page holds it. */
export const sendSignInCode = async (email: string, lang: string): Promise<string> =>
  String((await ask({ action: "signInCodeSend", email, lang }, "accountCodeSendError")).id);

/** The right code gives back a one-time sign-in link for that address, which the page finishes with. */
export const checkSignInCode = async (id: string, email: string, code: string): Promise<string> =>
  String((await ask({ action: "signInCodeCheck", id, email, code }, "accountCodeCheckError")).link);

/** The digits in whatever was typed or pasted ("042 917", "Your code is 042917"), six at most. */
export const codeDigits = (typed: string): string => typed.replace(/\D/g, "").slice(0, 6);
