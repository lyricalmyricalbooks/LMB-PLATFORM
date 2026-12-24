// The fixed "taking a short break" page (code plan 6.7). Pure and tested (shopBreak.test.ts).
//
// The platform writes the public `platform/status` document ({ access: "open" | "paused" | "closed" }) into the shop's
// database whenever its plan changes (services/billing/shopPlan.js in the platform repo); no browser can write it
// (firestore.rules). While the plan is paused or closed the storefront shows the maintenance page with the words below
// instead of the shop. They are locked on purpose, unlike every other shopper-facing word: the owner can't turn this
// page off or change it from Studio or Settings, because it follows the plan. Adding a card on the platform's Plan &
// billing page opens the shop again. The shop's server refuses new orders meanwhile (functions/shopSettings.js
// planPaused), whatever this page shows.

export type ShopBreak = "paused" | "closed";

/** "paused" or "closed" from the status document; null for an open shop or a shop with no plan document. */
export function shopBreakState(status: unknown): ShopBreak | null {
  if (!status || typeof status !== "object") return null;
  const access = (status as { access?: unknown }).access;
  if (access === "open" || access === undefined) return null;
  // Anything else the shop doesn't recognise counts as a break, never as open.
  return access === "closed" ? "closed" : "paused";
}

/** What a break the owner asked for says (Settings › Plan and billing › Pause my shop): the day it opens, and their own line. */
export type ShopPause = { backOn?: string; message?: string };
export function shopPauseOf(status: unknown): ShopPause | null {
  const pause = (status as { pause?: unknown } | null)?.pause;
  if (!pause || typeof pause !== "object") return null;
  const { backOn, message } = pause as { backOn?: unknown; message?: unknown };
  return { backOn: typeof backOn === "string" ? backOn : "", message: typeof message === "string" ? message.trim().slice(0, 240) : "" };
}

/** The locked words, by state. */
export const SHOP_BREAK_WORDS: Record<ShopBreak, { tag: string; title: string; message: string; footer: string }> = {
  paused: {
    tag: "Back soon",
    title: "Taking a short break",
    message: "This shop is taking a short break and isn't taking orders right now. Please check back soon.",
    footer: "Thank you for your patience",
  },
  closed: {
    tag: "Closed",
    title: "This shop is closed",
    message: "This shop isn't taking orders. Thank you for visiting.",
    footer: "Thank you",
  },
};

/** The page's words: the locked ones, with the day a break ends and the owner's own line when they gave them. */
export function shopBreakWords(state: ShopBreak, pause?: ShopPause | null, now = Date.now()) {
  const words = SHOP_BREAK_WORDS[state];
  const back = Date.parse(pause?.backOn || "");
  if (state !== "paused" || !pause) return words;
  const day = new Date(back);
  // A day already past (the shop is about to open) is left out rather than shown wrong.
  const title = back > now ? `Back on ${day.toLocaleDateString("en-CA", { month: "long", day: "numeric", ...(day.getUTCFullYear() !== new Date(now).getUTCFullYear() ? { year: "numeric" as const } : {}) })}` : words.title;
  return { ...words, title, message: pause.message?.trim() || (back > now ? "We're taking a short break and can't take orders until then." : words.message) };
}
