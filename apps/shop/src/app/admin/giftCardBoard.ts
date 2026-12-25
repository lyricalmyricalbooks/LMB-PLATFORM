// Gift cards › the board above the cards: what is still to spend, how the cards came to be, and the ones worth a look
// (an email that never went out, one about to end, one nobody has used). Pure and tested.
import { shopDate } from "../features/site/preorder";
import { createdTime, giftCardStatus } from "./giftCardsAdmin";
import { shopDayLabel } from "./discountDescribe";

const DAY = 86_400_000;
const minor = (v: unknown) => Math.max(0, Number(v) || 0);
const daysTo = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

export type GiftCardTotals = { left: number; spent: number; ended: number; open: number; bought: number; given: number; brought: number };
/** Whole cents, test cards left out. `ended`: money on cards that stopped before it was spent. */
export function giftCardTotals(cards: readonly any[], today: string = shopDate()): GiftCardTotals {
  const t = { left: 0, spent: 0, ended: 0, open: 0, bought: 0, given: 0, brought: 0 };
  for (const c of cards) {
    const status = giftCardStatus(c, today).key;
    if (status === "test") continue;
    const first = minor(c.initialMinor), now = minor(c.balanceMinor);
    t.spent += Math.max(0, first - now);
    if (status === "active") { t.left += now; t.open += 1; } else t.ended += now;
    t[c.source === "order" ? "bought" : c.source === "import" ? "brought" : "given"] += first;
  }
  return t;
}

export type GiftCardNudge = { id: string; why: "unsent" | "ending" | "unused"; note: string };
/** Why this card is worth a look; null when it is fine. */
export function giftCardNudge(c: any, today: string = shopDate()): GiftCardNudge | null {
  if (giftCardStatus(c, today).key !== "active") return null;
  if (c.sendOn && c.sendError) return { id: c.id, why: "unsent", note: "Its email didn't go out" };
  const ends = /^\d{4}-\d{2}-\d{2}/.test(String(c.expiresOn || "")) ? String(c.expiresOn).slice(0, 10) : "";
  if (ends && daysTo(today, ends) <= 30) return { id: c.id, why: "ending", note: ends === today ? "Last day today" : `Ends ${shopDayLabel(ends, ends.slice(0, 4) !== today.slice(0, 4))}` };
  if (c.sendOn) return null;
  const made = createdTime(c), age = made ? daysTo(shopDate(new Date(made)), today) : 0;
  if (age >= 30 && minor(c.balanceMinor) >= minor(c.initialMinor)) return { id: c.id, why: "unused", note: `Not used in ${age >= 60 ? `${Math.floor(age / 30)} months` : "a month"}` };
  return null;
}
const RANK = { unsent: 0, ending: 1, unused: 2 };
export function giftCardNudges(cards: readonly any[], today: string = shopDate()): GiftCardNudge[] {
  const on = new Map(cards.map((c) => [c.id, c]));
  return cards.map((c) => giftCardNudge(c, today)).filter((n): n is GiftCardNudge => !!n)
    .sort((a, b) => RANK[a.why] - RANK[b.why] || (a.why === "ending" ? String(on.get(a.id).expiresOn).localeCompare(String(on.get(b.id).expiresOn)) : minor(on.get(b.id).balanceMinor) - minor(on.get(a.id).balanceMinor)));
}
