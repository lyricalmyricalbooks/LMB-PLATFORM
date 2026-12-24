// Launch day (products round two, step 13, 3 December 2026): a Coming soon product can carry a launch time
// (`launchAt`, an exact moment as ISO text, picked in the shop's own time). From that moment it is for sale on the
// shop and at checkout alike, before anything else happens; the server's 15-minute sweep then turns Coming soon off,
// which sends the "Out now" emails to everyone who asked on its page (functions/index.js `onBookRestocked`). One copy
// for the shop and the server (functions/shared/launchDay.js is generated). Pure.

/** The launch moment in milliseconds, or null when none is set (or it can't be read). */
export function launchTimeOf(book: any): number | null {
  const at = typeof book?.launchAt === "string" && book.launchAt ? Date.parse(book.launchAt) : NaN;
  return Number.isFinite(at) ? at : null;
}

/** The launch moment has come. */
export function launchArrived(book: any, now: number = Date.now()): boolean {
  const at = launchTimeOf(book);
  return at !== null && at <= now;
}

/** Still Coming soon: the switch is on and its launch moment, if any, hasn't come yet. */
export function stillComingSoon(book: any, now: number = Date.now()): boolean {
  return !!book && book.comingSoon === true && !launchArrived(book, now);
}

export type LaunchLeft = { days: number; hours: number; minutes: number; seconds: number };

/** Time left until a Coming soon product launches, or null with no launch time or once it has come. */
export function launchCountdown(book: any, now: number = Date.now()): LaunchLeft | null {
  if (!book || book.comingSoon !== true) return null;
  const at = launchTimeOf(book);
  if (at === null || at <= now) return null;
  const s = Math.ceil((at - now) / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

/** The next product to launch among `books` (published, Coming soon, with a launch time still ahead), soonest first. */
export function nextLaunch<T>(books: T[], now: number = Date.now()): T | undefined {
  return books
    .filter((b: any) => b?.status === "published" && launchCountdown(b, now))
    .sort((a, b) => (launchTimeOf(a) as number) - (launchTimeOf(b) as number))[0];
}

/** Early access on a Coming soon product: how long before the launch it opens, how many pieces wait for launch day (0:
 *  none) and the most one person can buy (0: any number). Who gets in is known only to the server (functions/earlyAccess.js). */
export type EarlyAccess = { round: string; minutes: number; keep: number; max: number; at: number };

/** A product's early access, or null when it has none (it needs a launch time to count back from). */
export function earlyAccessOf(book: any): EarlyAccess | null {
  const e = book?.early, launch = launchTimeOf(book);
  const minutes = Math.floor(Number(e?.minutes));
  if (book?.comingSoon !== true || launch === null || !e || typeof e.round !== "string" || !e.round || !(minutes > 0)) return null;
  const whole = (n: any) => Math.max(0, Math.floor(Number(n)) || 0);
  return { round: e.round, minutes, keep: whole(e.keep), max: whole(e.max), at: launch - minutes * 60000 };
}

/** Early access is open: it has begun, and the product isn't on sale to everyone yet. */
export function earlyAccessOpen(book: any, now: number = Date.now()): boolean {
  const e = earlyAccessOf(book);
  return !!e && e.at <= now && stillComingSoon(book, now);
}
