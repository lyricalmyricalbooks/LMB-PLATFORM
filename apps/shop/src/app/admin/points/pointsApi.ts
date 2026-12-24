// Customers › Points: the figures and the rules, through the server (functions/pointsDesk.js).
import type { LoyaltySettings } from "../../../shared/loyalty";
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export type PointsPerson = { email: string; name: string; points: number; buys: number };
export type PointsLook = {
  settings: LoyaltySettings; withPoints: number; near: number; birthdays: number;
  rewards: { sent: number; used: number; spentMinor: number }; people: PointsPerson[];
};

async function ask<T>(body: Record<string, unknown>): Promise<T> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again to see your points.");
  const res = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "pointsPage", ...body }),
  });
  if (!res.ok) throw new Error("The points page didn't answer.");
  return res.json();
}

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in sample answers. */
export const pointsApi = {
  look: () => ask<PointsLook>({ op: "look" }),
  /** Someone further down than the list goes, by the start of their email. */
  find: async (text: string) => (await ask<{ people: PointsPerson[] }>({ op: "find", text })).people,
  save: async (loyalty: LoyaltySettings) => (await ask<{ settings: LoyaltySettings }>({ op: "save", loyalty })).settings,
  switch: async (on: boolean): Promise<void> => { await ask({ op: "switch", on }); },
};
