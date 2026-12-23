import { restoredUser } from "../../lib/authSession";
import { consentAllows } from "./consent";
import { functionFetch } from "./functionsBase";
import { inThemePreview } from "../features/site/themePreview";
import { inEditorPreview } from "./trackingGuard";
import { isOwnerDevice, looksAutomated } from "./ownerDevice";

/**
 * "Still on your mind?" (functions/stillThinking.js): tells the server which product a subscriber is looking at, so it
 * can email them about it once. Only for someone who said yes to marketing cookies and whom the server can name: signed
 * in, or in the browser that opened their own newsletter confirmation link (the server gives that browser a token).
 * Everyone else sends nothing at all.
 */
const READER_KEY = "lm:reader";
const QUIET_KEY = "lm:looks-off";

export function rememberReader(email: string, token: unknown) {
  if (typeof token !== "string" || !/^[a-f0-9]{40}$/.test(token) || !consentAllows("marketing")) return;
  try { localStorage.setItem(READER_KEY, JSON.stringify({ email: email.trim().toLowerCase(), token })); } catch { /* storage blocked */ }
}

export function forgetReader() {
  try { localStorage.removeItem(READER_KEY); } catch { /* storage blocked */ }
}

function savedReader(): { email: string; token: string } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(READER_KEY) || "null");
    return typeof saved?.email === "string" && typeof saved?.token === "string" ? { email: saved.email, token: saved.token } : null;
  } catch { return null; }
}

/** Never throws and never slows the page: the answer only decides whether this visit keeps telling the server. */
export async function noteLook(bookId: string): Promise<void> {
  try {
    if (!consentAllows("marketing") || inEditorPreview() || inThemePreview() || isOwnerDevice() || looksAutomated()) return;
    if (sessionStorage.getItem(QUIET_KEY)) return;
    const user = await restoredUser().catch(() => null);
    const reader = user ? null : savedReader();
    if (!user && !reader) return;
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: `Bearer ${await user.getIdToken()}` } : {}) },
      body: JSON.stringify({ action: "noteLook", bookId, ...(reader || {}) }),
    });
    if (response.ok && (await response.json())?.on === false) sessionStorage.setItem(QUIET_KEY, "1");
  } catch { /* the page works the same without it */ }
}
