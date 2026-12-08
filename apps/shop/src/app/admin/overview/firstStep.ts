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

/** Which first step Home shows: the setup steps first, then the tour offer, then Connect Google. */
export function firstStepNow(setup: boolean | null, tourWaiting: boolean): "setup" | "tour" | "google" | "wait" {
  if (setup === null) return "wait";
  if (setup) return "setup";
  return tourWaiting ? "tour" : "google";
}

/**
 * How many steps the one list on Home has left before the shop opens (sign-up to open shop plan, move 4), so the top
 * bar's Open button counts what the list shows. `null` when there is no run (the bar then counts Ready to sell's
 * blockers, as before).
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

const WIZARD_PAUSED_KEY = "colophon:wizardPaused";
const pauseListeners = new Set<() => void>();
let memoryPaused = false;

function readPaused(): boolean {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      return window.sessionStorage.getItem(WIZARD_PAUSED_KEY) === "1";
    }
  } catch { /* private mode / SSR */ }
  return memoryPaused;
}

export function isWizardPaused(): boolean {
  return readPaused();
}

export function pauseWizard() {
  memoryPaused = true;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(WIZARD_PAUSED_KEY, "1");
    }
  } catch { /* private mode / SSR */ }
  pauseListeners.forEach((l) => l());
}

export function resumeWizard() {
  memoryPaused = false;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(WIZARD_PAUSED_KEY);
    }
  } catch { /* private mode / SSR */ }
  pauseListeners.forEach((l) => l());
}

export function useWizardPaused(): boolean {
  return useSyncExternalStore((l) => { pauseListeners.add(l); return () => { pauseListeners.delete(l); }; }, readPaused, () => false);
}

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
