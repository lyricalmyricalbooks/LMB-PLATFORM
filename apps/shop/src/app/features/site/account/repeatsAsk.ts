// A customer's repeat deliveries (functions/repeatDeliveries.js `handlePublic`): reading them and changing one. Everything
// needs the customer's own sign-in. In Studio's preview nothing is asked or saved: the sample below answers.
import type { User } from "firebase/auth";
import { shopCurrency } from "../../../../lib/shopProfile";
import { nextRepeatDay, plusDays } from "../../../../shared/repeatDeliveries";
import { functionFetch } from "../../../lib/functionsBase";
import { displayPrice } from "../displayPrice";
import { todayHere } from "../extras/pdp-repeat/repeatSay";
import { inAccountPreview, SAMPLE_PROFILE } from "./accountPreview";

export type RepeatPlace = { street?: string; unit?: string; city?: string; state?: string; zip?: string; country?: string };
export type RepeatLine = { id: string; variantId: string | null; title: string; variantName: string; photoUrl: string; quantity: number; price: number; listPrice: number };
export type MyRepeat = {
  id: string; state: "active" | "paused" | "ended"; every: string; nextDay: string; lastDay: string; lines: RepeatLine[]; beforeTaxMinor: number; currency: string;
  card: { brand: string; last4: string } | null; address: RepeatPlace | null; pickup: boolean; problem: { kind: "card" | "stock" | "checking" | "other" } | null; sending: boolean; test: boolean; upcoming: string[];
};
export type RepeatAction = "repeatSkip" | "repeatSooner" | "repeatChange" | "repeatPause" | "repeatResume" | "repeatStop" | "repeatCard";

async function ask(action: string, body: Record<string, unknown>, user: User): Promise<Record<string, any>> {
  const response = await functionFetch("validateDiscountCode", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ action, ...body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(String(data.error || response.status)), { code: data.code || "" });
  return data;
}

export async function loadRepeats(user: User, books: any[]): Promise<MyRepeat[]> {
  if (inAccountPreview()) return sampleRepeats(books);
  const answer = await ask("repeatsMine", {}, user);
  if (!Array.isArray(answer.deliveries)) throw new Error("no deliveries");
  return answer.deliveries;
}

/** The delivery as it is after the change; for a new card, the address of the card page. */
export async function changeRepeat(user: User, delivery: MyRepeat, action: RepeatAction, body: Record<string, any> = {}): Promise<{ delivery?: MyRepeat; url?: string }> {
  if (inAccountPreview()) return action === "repeatCard" ? {} : { delivery: sampleChange(delivery, action, body) };
  return ask(action, { id: delivery.id, ...body }, user);
}

const following = (day: string, every: string) => { const second = nextRepeatDay(day, every); return [day, second, nextRepeatDay(second, every)]; };

/** Two running and one paused, made from the shop's own products. */
export function sampleRepeats(books: any[], today = todayHere()): MyRepeat[] {
  const shelf = (books || []).filter((b) => b?.title && b.photos?.length);
  if (!shelf.length) return [];
  const make = (n: number, id: string, every: string, quantity: number, inDays: number): MyRepeat => {
    const book = shelf[n % shelf.length], price = displayPrice(book) || 24, nextDay = plusDays(today, inDays);
    return {
      id, state: "active", every, nextDay, lastDay: plusDays(today, -4), currency: shopCurrency(), beforeTaxMinor: Math.round(price * quantity * 100) + 800,
      lines: [{ id: book.id, variantId: null, title: book.title, variantName: "", photoUrl: book.photos[0].url, quantity, price, listPrice: price }],
      card: { brand: "visa", last4: "4242" }, address: SAMPLE_PROFILE.defaultAddress, pickup: false, problem: null, sending: false, test: false, upcoming: following(nextDay, every),
    };
  };
  return [make(1, "sample-1", "1m", 2, 24), make(4, "sample-2", "2m", 1, 36), { ...make(3, "sample-3", "2w", 1, 10), state: "paused", nextDay: "", upcoming: [] }];
}

function sampleChange(r: MyRepeat, action: RepeatAction, body: Record<string, any>): MyRepeat {
  const on = (nextDay: string, every = r.every): MyRepeat => ({ ...r, state: "active", every, nextDay, upcoming: following(nextDay, every) });
  if (action === "repeatStop") return { ...r, state: "ended", nextDay: "", upcoming: [] };
  if (action === "repeatPause") return { ...r, state: "paused", nextDay: "", upcoming: [] };
  if (action === "repeatResume") return on(plusDays(todayHere(), 1));
  if (action === "repeatSkip") return on(nextRepeatDay(r.nextDay, r.every));
  if (action === "repeatSooner") return { ...on(nextRepeatDay(todayHere(), r.every)), lastDay: todayHere() };
  const next = on(body.day || r.nextDay, body.every || r.every);
  return { ...next, address: body.address || r.address, lines: body.quantity ? [{ ...r.lines[0], quantity: body.quantity }] : r.lines };
}
