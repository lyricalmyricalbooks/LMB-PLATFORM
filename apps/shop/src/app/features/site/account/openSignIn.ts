// Opens the sign-in panel over the page the shopper is on (SignInHost in App.tsx shows it). Kept tiny and free of
// Firebase: the shop header imports it, and the panel with Auth is fetched only when someone asks to sign in.
import type { MouseEvent } from "react";
import { inEditorPreview } from "../../../lib/trackingGuard";

export const SIGN_IN_EVENT = "fm:sign-in";
/** Someone just signed in through the panel: the page under it can look again at what they may see. */
export const SIGNED_IN_EVENT = "fm:signed-in";
export type SignInAsk = { email?: string; from?: "header" | "checkout" };

export const openSignIn = (ask: SignInAsk = {}) => { window.dispatchEvent(new CustomEvent<SignInAsk>(SIGN_IN_EVENT, { detail: ask })); };

/** For links to /account: a plain click opens the panel; a new tab, the account page itself and Studio follow the link. */
export function signInClick(e: MouseEvent<HTMLAnchorElement>) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (inEditorPreview() || /\/account(\/|$)/.test(window.location.pathname)) return;
  e.preventDefault();
  openSignIn({ from: "header" });
}
