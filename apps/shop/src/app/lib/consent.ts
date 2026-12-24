/**
 * The shopper's cookie choice (written by components/CookieConsent.tsx).
 *
 * Opt-in: analytics and marketing run only once the shopper has said yes to that kind. Before they answer, nothing
 * that isn't needed for the shop to work runs (EU/UK cookie rules, and Quebec's "off until asked" rule).
 * A shop whose owner switched the cookie banner off (Studio › Pop-overs › Cookie banner) asks nobody, so nothing
 * optional runs there (24 December 2026; before that, not being asked counted as yes).
 */
export type ConsentKind = "analytics" | "marketing";
export const CONSENT_KEY = "lm:cookie-consent";
export const CONSENT_EVENT = "lm:consent-change";

/** Fired by the footer's "Cookie settings" link: the banner opens again so the shopper can change their answer. */
export const COOKIE_SETTINGS_EVENT = "lm:cookie-settings";
export function openCookieSettings() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(COOKIE_SETTINGS_EVENT));
}

export function consentAllows(kind: ConsentKind): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return false;
    return JSON.parse(raw)?.[kind] === true;
  } catch {
    return false;
  }
}
