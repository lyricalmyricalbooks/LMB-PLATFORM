import { useSyncExternalStore } from "react";

/**
 * Home shows one first step at a time (simpler admin, change 3): Get started, then the setup guide, then the tour
 * offer, then Connect Google. SetupStart says here whether it is showing something; the tour offer (Dashboard) and the
 * Connect Google prompt (HomePage) wait while it is. `null` = not known yet (Home hasn't read the setup steps).
 */
let setupShowing: boolean | null = null;
const listeners = new Set<() => void>();

export function setSetupShowing(on: boolean | null) {
  if (setupShowing === on) return;
  setupShowing = on;
  listeners.forEach((l) => l());
}

export function getSetupShowing() { return setupShowing; }

export function useSetupShowing(): boolean | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getSetupShowing, getSetupShowing);
}

/**
 * A setup page (choosing a website, the first product…) or its Open question fills Home: the welcome waits for it. Over
 * the setup cards it doesn't wait, so a new owner is offered the tour the first time they are in (Julian, 24 December 2026).
 */
let setupBusy = false;
export function setSetupBusy(on: boolean) {
  if (setupBusy === on) return;
  setupBusy = on;
  listeners.forEach((l) => l());
}
export function useSetupBusy(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => setupBusy, () => setupBusy);
}

/** Which first step Home shows: the setup steps first, then the tour offer, then Connect Google. */
export function firstStepNow(setup: boolean | null, tourWaiting: boolean): "setup" | "tour" | "google" | "wait" {
  if (setup === null) return "wait";
  if (setup) return "setup";
  return tourWaiting ? "tour" : "google";
}

/**
 * How many of Home's setup cards the shop still can't open without, so the top bar's Open button counts what Home shows.
 * `null` when the cards aren't showing (the bar then counts Ready to sell's blockers).
 */
let runLeft: number | null = null;
const runListeners = new Set<() => void>();

export function setRunLeft(n: number | null) {
  if (runLeft === n) return;
  runLeft = n;
  runListeners.forEach((l) => l());
}

export function getRunLeft() { return runLeft; }

export function useRunLeft(): number | null {
  return useSyncExternalStore((l) => { runListeners.add(l); return () => { runListeners.delete(l); }; }, getRunLeft, getRunLeft);
}

/**
 * The top bar's Open button while the setup cards show: Home asks "Open your shop?", or brings the bar that says what is
 * still needed into view. Kept until Home takes it, so it works from any page.
 */
/** Home pressed in the menu while Home is already the page: a new shop's short page closes (SetupStart.tsx). */
export const HOME_ASKED_EVENT = "rp-home-asked";
export const OPEN_ASKED_EVENT = "rp-open-asked";
let openAsked = false;
export function askToOpen() { openAsked = true; window.dispatchEvent(new Event(OPEN_ASKED_EVENT)); }
/** True once after the button was pressed. */
export function takeOpenAsked(): boolean { const was = openAsked; openAsked = false; return was; }

let tourSuppressed = false;
export function suppressTourForVisit() { tourSuppressed = true; }
export function isTourSuppressedForVisit(): boolean { return tourSuppressed; }

/**
 * One opening moment (one setup path plan): whichever button opened the shop (the top bar, the Shop open menu, Settings
 * or the setup guide), Home celebrates it. Sent on the window when the wall comes down, and kept for this tab's session
 * so Home celebrates even when the shop was opened from another page.
 */
export const SHOP_OPENED_EVENT = "rp-shop-opened";
const OPENED_KEY = "colophon:justOpened";

export function announceShopOpened() {
  try { sessionStorage.setItem(OPENED_KEY, "1"); } catch { /* private mode: the event alone */ }
  window.dispatchEvent(new Event(SHOP_OPENED_EVENT));
}

/** True once after the shop was opened in this tab (Home reads it when it mounts). */
export function takeShopOpened(): boolean {
  try {
    if (sessionStorage.getItem(OPENED_KEY) !== "1") return false;
    sessionStorage.removeItem(OPENED_KEY);
    return true;
  } catch { return false; }
}
