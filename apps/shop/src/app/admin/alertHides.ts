// Alerts hidden for a while: an urgent one for a day, any other for a week, then it is back if the problem is still there.
// The list is kept on the shop's account (`adminPrefs/alertHides`, alertHidesStore.ts) so hiding on the laptop hides on the
// phone too, with a copy on this device so the count is right before the account answers. Pure and tested.
import { alertSignature, type AdminAlert } from "./adminAlerts";

/** Which alerts are hidden (`alertSignature`) and until when; `at` is when the list last changed (0 = never saved). */
export type AlertHides = { at: number; until: Record<string, number> };
export const NO_HIDES: AlertHides = { at: 0, until: {} };

const DAY = 864e5;
/** The most kept: the ones that come back last. */
const KEEP = 200;

export const hideDays = (a: Pick<AdminAlert, "tone">): number => (a.tone === "danger" ? 1 : 7);
/** "Couldn't finish checking" always shows: hidden, a quiet list would look like all is well. */
export const canHide = (a: Pick<AdminAlert, "action">): boolean => a.action !== "retry";
export const hideWords = (a: Pick<AdminAlert, "tone">): string => (a.tone === "danger" ? "Hide until tomorrow" : "Hide for a week");

const running = (until: Record<string, number>, now: number): Record<string, number> =>
  Object.fromEntries(Object.entries(until).filter(([, t]) => t > now).sort((a, b) => b[1] - a[1]).slice(0, KEEP));

/** A saved list, whatever it holds. The old kind (a plain list, hidden for good) comes back in a day. */
export function readHides(raw: unknown, now = Date.now()): AlertHides {
  let saved: any = raw;
  if (typeof raw === "string") { try { saved = JSON.parse(raw); } catch { return NO_HIDES; } }
  if (Array.isArray(saved)) return { at: 0, until: running(Object.fromEntries(saved.filter((s) => typeof s === "string").map((s) => [s, now + DAY])), now) };
  if (!saved || typeof saved !== "object" || !saved.until || typeof saved.until !== "object") return NO_HIDES;
  const until = Object.fromEntries(Object.entries(saved.until).filter((e): e is [string, number] => typeof e[1] === "number" && e[1] <= now + 8 * DAY));
  return { at: typeof saved.at === "number" ? saved.at : 0, until: running(until, now) };
}

export function hideAlert(hides: AlertHides, a: AdminAlert, now = Date.now()): AlertHides {
  return { at: now, until: running({ ...hides.until, [alertSignature(a)]: now + hideDays(a) * DAY }, now) };
}
/** One hidden alert brought back; the others stay hidden. */
export function showAlert(hides: AlertHides, a: AdminAlert, now = Date.now()): AlertHides {
  const { [alertSignature(a)]: _back, ...rest } = hides.until;
  return { at: now, until: running(rest, now) };
}
/** When a hidden alert shows again (0 when it isn't hidden). */
export const hiddenUntil = (hides: AlertHides, a: AdminAlert): number => hides.until[alertSignature(a)] ?? 0;
export const showAllAlerts = (now = Date.now()): AlertHides => ({ at: now, until: {} });
/** The device's copy and the account's: whichever changed last. */
export const newerHides = (device: AlertHides, account: AlertHides | null): AlertHides => (account && account.at >= device.at ? account : device);
export const isHidden = (hides: AlertHides, a: AdminAlert, now = Date.now()): boolean => canHide(a) && (hides.until[alertSignature(a)] ?? 0) > now;
