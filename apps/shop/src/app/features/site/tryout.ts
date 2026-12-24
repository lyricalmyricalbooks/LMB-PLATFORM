// "Try it first" (designer stage 12, 24 December 2026): half the shoppers who may be counted see a changed look, and the
// shop counts who bought. Prices, products, stock and paying are the same for everyone: only the design differs.
//   settings/website.tryout  { id, base }  the switch. It works only while `base` is still the live design's publish time,
//                                          so any Publish or planned look ends a test by itself, here at once.
//   settings/tryout          { id, design }  the changed look, read only by the half that sees it (public, like the live one).
//   designTests/{id}         the counts: a browser adds itself once to seenA or seenB; the server adds a paid order to
//                            boughtA or boughtB (functions/tryoutCount.js) from the side the order carries.
// Nobody is identified: a browser remembers only which side it saw. A shopper who said no to cookies (or hasn't
// answered), the owner and automated browsers always see the live design and are never counted.
import { lite } from "../../../lib/lite";
import { noteCookieBanner } from "../../lib/consent";
import { googleTrackingAllowed } from "../../lib/trackingGuard";
import { withRisoNoirDefault } from "./risoNoir";

export type TryoutSide = "A" | "B";
type Mine = { id: string; side: TryoutSide; /** Counted as having seen its side. */ seen?: true; /** Already bought once. */ bought?: true };
export const TRYOUT_KEY = "lm:tryout";
/** Edited on the live design outside Publish, so both halves follow the live value (functions/themeSchedule.js). */
const LIVE_ONLY = ["categories", "showUnderConstruction"];

const read = (): Mine | null => {
  try {
    const mine = JSON.parse(window.localStorage.getItem(TRYOUT_KEY) || "null");
    return mine && typeof mine.id === "string" && (mine.side === "A" || mine.side === "B") ? mine : null;
  } catch { return null; }
};
/** False where the browser keeps nothing: that shopper could see both looks, so they see the live one, uncounted. */
const write = (mine: Mine): boolean => {
  try { window.localStorage.setItem(TRYOUT_KEY, JSON.stringify(mine)); return read()?.side === mine.side; } catch { return false; }
};

/** The test running now, or null. */
export function runningTryout(settings: any): string | null {
  const t = settings?.tryout;
  return t && typeof t.id === "string" && t.id && (t.base ?? null) === (settings.designPublishedAt ?? null) ? t.id : null;
}

/** The shop's settings as this shopper sees them. Never throws and never holds the shop up for long. */
export async function withTryout<T extends Record<string, any>>(settings: T, coin: () => number = Math.random): Promise<T> {
  const id = runningTryout(settings);
  if (!id || typeof window === "undefined") return settings;
  try {
    noteCookieBanner(settings.design);
    if (!(await googleTrackingAllowed())) return settings;
    const known = read();
    const mine: Mine = known?.id === id ? known : { id, side: coin() < 0.5 ? "A" : "B" };
    if (mine !== known && !write(mine)) return settings;
    if (mine.side === "A") { void countSeen(mine); return settings; }
    const { doc, getDoc, liteDb } = await lite();
    const late = new Promise<null>(done => setTimeout(() => done(null), 2500));
    const snap = await Promise.race([getDoc(doc(liteDb, "settings", "tryout")), late]);
    const other: any = snap?.exists() ? snap.data() : null;
    if (other?.id !== id || !other.design || typeof other.design !== "object") return settings;
    const design = { ...other.design };
    for (const key of LIVE_ONLY) { if (settings.design?.[key] === undefined) delete design[key]; else design[key] = settings.design[key]; }
    void countSeen(mine);
    return { ...settings, design: withRisoNoirDefault(design) };
  } catch { return settings; }
}

async function countSeen(mine: Mine) {
  if (mine.seen) return;
  try {
    const { doc, updateDoc, increment, liteDb } = await lite();
    // Marked first: a shopper counted twice would make their half look worse than it is.
    write({ ...mine, seen: true });
    await updateDoc(doc(liteDb, "designTests", mine.id), { [`seen${mine.side}`]: increment(1) });
  } catch { /* a missed count is the same for both halves */ }
}

/** What a new order says about the test ("id:B"), or null: only a counted shopper's first order speaks for their half. */
export function orderTryout(): string | null {
  if (typeof window === "undefined") return null;
  const mine = read();
  return mine?.seen && !mine.bought ? `${mine.id}:${mine.side}` : null;
}

/** After an order is placed: one shopper is one buyer, however many times they come back. */
export function noteTryoutOrder() {
  const mine = typeof window === "undefined" ? null : read();
  if (mine?.seen && !mine.bought) write({ ...mine, bought: true });
}
