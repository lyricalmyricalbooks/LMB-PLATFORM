// A line of Home's "When you have a minute" (code plan 22.10; HomeMinute.tsx draws it): an owner on a paid plan without two-step sign-in is asked to set it
// up before a plan, card or billing change is refused for want of it (accounts/twoStep.js). "Not now" hides it on this
// browser for two weeks; it never shows to staff, on a trial, or once two-step is on.
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { adminApi } from "./api";
import { appsSetUp, firebaseTwoStep, type TwoStepAuth } from "./adminTwoStep";
import type { PlatformPlan } from "./platformPlan";

export const REMINDER_KEY = "lmb.twoStepReminderHiddenUntil";
const HIDE_MS = 14 * 24 * 60 * 60 * 1000;

/** The plan states that are paid (the same ones accounts/twoStep.js asks two-step for). */
export const planIsPaid = (plan: PlatformPlan | null | undefined) => plan?.state === "active" || plan?.state === "payment-problem";

function hiddenNow(now: number): boolean {
  try { return Number(localStorage.getItem(REMINDER_KEY) || 0) > now; } catch { return false; }
}

export function useTwoStepDue({ plan, two = firebaseTwoStep(auth), user = auth.currentUser, role = adminApi.myRole, now = Date.now }: {
  plan: PlatformPlan | null | undefined;
  two?: TwoStepAuth;
  user?: User | null;
  role?: () => Promise<string | null>;
  now?: () => number;
}): { due: boolean; notNow: () => void } {
  const [owner, setOwner] = useState(false);
  const [hidden, setHidden] = useState(() => hiddenNow(now()));
  const due = !!user && planIsPaid(plan) && !hidden && appsSetUp(two, user).length === 0;
  useEffect(() => {
    if (!due) return;
    let live = true;
    role().then((r) => { if (live) setOwner(r === "owner"); }).catch(() => { if (live) setOwner(false); });
    return () => { live = false; };
  }, [due]);
  const notNow = () => {
    try { localStorage.setItem(REMINDER_KEY, String(now() + HIDE_MS)); } catch { /* hidden for this visit only */ }
    setHidden(true);
  };
  return { due: due && owner, notNow };
}
