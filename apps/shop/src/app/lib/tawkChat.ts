// tawk.to live chat on the storefront (Settings › Apps › tawk.to). The chat's address is public and lives in
// `settings/website.analytics.tawkChat` as "<property>/<widget>". Stricter than the visitor counters: the chat loads only
// once the shopper has said yes to cookies in so many words. A shop with its cookie banner switched off therefore shows no
// chat, because nobody there can say yes. Never in the Studio preview or a share link, for robots, or on pages with
// personal details (admin, checkout, account, order tracking): moving to one of those hides and disconnects it, and
// coming back starts it again. The owner sees it like any shopper, so they can try it.
import { CONSENT_EVENT, CONSENT_KEY } from "./consent";
import { clarityAllowedPath } from "./clarity";
import { inEditorPreview } from "./trackingGuard";
import { inThemePreview } from "../features/site/themePreview";
import { looksAutomated } from "./ownerDevice";
import { afterPageLoad } from "./afterPageLoad";

let chat = "";
let asked = false;
let ready = false;
let paused = false;
let listening = false;

/** "<property>/<widget>" from a direct chat link (or the widget's code); "" when it isn't one. */
export function cleanTawkChat(value: unknown): string {
  const v = String(value ?? "").trim();
  const m = v.match(/(?:^|(?:tawk\.to\/chat|embed\.tawk\.to)\/)([a-f0-9]{24})\/([A-Za-z0-9]{5,20})(?=$|[/?#'"\s])/);
  return m ? `${m[1]}/${m[2]}` : "";
}

/** True only when the shopper pressed yes; not answering, or a shop with no banner, isn't a yes. */
function saidYes(): boolean {
  try { return JSON.parse(window.localStorage.getItem(CONSENT_KEY) || "null")?.analytics === true; }
  catch { return false; }
}

const allowedHere = () => Boolean(chat) && saidYes() && clarityAllowedPath(window.location.pathname)
  && !inEditorPreview() && !inThemePreview() && !looksAutomated();

function settle() {
  if (!ready) return;
  const api = (window as any).Tawk_API;
  const show = allowedHere();
  try {
    if (!show && !paused) { paused = true; api.hideWidget?.(); api.shutdown?.(); }
    else if (show && paused) { paused = false; api.start?.({ showWidget: true }); api.showWidget?.(); }
  } catch (err) {
    console.warn("Live chat didn't answer", err);
  }
}

/** Called when the route or the cookie choice changes. */
export function tawkRoute() {
  if (!chat || typeof window === "undefined") return;
  if (asked) { settle(); return; }
  if (!allowedHere()) return;
  asked = true;
  afterPageLoad(() => {
    // They may have gone to checkout, or changed their mind, while the page finished loading.
    if (!allowedHere()) { asked = false; return; }
    const w = window as any;
    w.Tawk_API = w.Tawk_API || {};
    w.Tawk_LoadStart = new Date();
    w.Tawk_API.onLoad = () => { ready = true; settle(); };
    const s = document.createElement("script");
    s.async = true;
    s.src = `https://embed.tawk.to/${chat}`;
    s.charset = "UTF-8";
    s.setAttribute("crossorigin", "*");
    document.head.appendChild(s);
  });
}

/** Called once the public settings are read. */
export function configureTawk(value: unknown) {
  const id = cleanTawkChat(value);
  if (!id || chat || typeof window === "undefined") return;
  chat = id;
  if (!listening) { listening = true; window.addEventListener(CONSENT_EVENT, tawkRoute); }
  tawkRoute();
}

/** Test hook: forget the module state between tests. */
export function __resetTawkForTests() { chat = ""; asked = false; ready = false; paused = false; }
