// Behind the scenes › On your phone (control-room/phoneAlerts.js): what buzzes the phone, how it is now, the phones and
// the quiet hours. Pure DOM through the `el` the page passes in; the browser's own half (asking to send alerts) is below.
import { board, nothing } from "./rows.js";
import { mark } from "./tiles.js";

const WHEN = [
  ["checkout", "A checkout stops", "No shopper can pay in that shop", "cart", "mint"],
  ["website", "A website is down", "Shoppers can’t open it", "globe", "sky"],
  ["emails", "Emails stop going out", "Receipts and sign-in codes are waiting", "mail", "lilac"],
  ["update", "An update goes wrong", "It stopped by itself, or a check failed", "up", "sky"],
  ["people", "Someone is waiting", "A question for over a day, or a new shop that got stuck", "chat", "apricot"],
  ["autopilot", "Autopilot stops a job", "It found far too much, or kept failing", "run", "lilac"],
  ["backup", "A backup is missed", "More than a day since the last good one", "copy", "apricot"],
  ["fixed", "It’s working again", "One note when it’s fixed", "check", "mint"],
];
const WHAT = { checkout: "checkout", website: "website", emails: "Emails", update: "An update", people: "Someone waiting", autopilot: "Autopilot", backup: "backup" };
const about = ({ kind, name }) => (name ? `${name}, ${WHAT[kind]}` : WHAT[kind]);
const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
export const lastedWords = (minutes) => (minutes < 90 ? plural(Math.max(1, minutes), "minute") : minutes < 2880 ? plural(Math.round(minutes / 60), "hour") : plural(Math.round(minutes / 1440), "day"));
const dayWords = (iso) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "long" });

/** A line with a switch at its right. `onFlip(on)` answers a promise; the switch goes back when it's refused. */
function flip({ el }, title, sub, on, onFlip, look) {
  const input = el("input", { type: "checkbox", className: "cr-switch-input", checked: on, ariaLabel: title });
  input.setAttribute("role", "switch");
  input.addEventListener("change", async () => {
    input.disabled = true;
    try { await onFlip(input.checked); } catch { input.checked = !input.checked; } finally { input.disabled = false; }
  });
  return el("label", { className: "cr-toggle-line" }, mark({ el }, ...look), el("span", { className: "cr-toggle-line-words" }, el("strong", { textContent: title }), el("span", { textContent: sub })), el("span", { className: "cr-switch" }, input, el("span", { className: "cr-switch-track", ariaHidden: "true" })));
}

function rightNow({ el }, view, now) {
  const minutes = (since) => Math.round((now - Date.parse(since)) / 60_000);
  const quiet = !view.open.length;
  const lines = quiet ? view.past.map((t) => [about(t), lastedWords(t.minutes)]) : view.open.map((t) => [about(t), lastedWords(minutes(t.since))]);
  return el("section", { className: "cr-tile cr-board-tile cr-phone-now", dataset: { tone: quiet ? "good" : "bad" } },
    el("h2", { textContent: "Right now" }),
    el("p", { className: "cr-phone-big", textContent: quiet ? "All quiet" : view.open.length === 1 ? "One thing is wrong" : `${view.open.length} things are wrong` }),
    lines.length ? el("p", { className: "cr-phone-lead", textContent: quiet ? "Fixed lately, and how long it took" : "And for how long" }) : null,
    lines.length ? el("ul", {}, ...lines.map(([words, long]) => el("li", {}, el("span", { textContent: words }), el("b", { textContent: long })))) : null);
}

/**
 * The page. `support` is this browser's: "ready", "install" (an iPhone or iPad before it is on the Home Screen), "blocked"
 * or "none"; `phone` says whether this is a phone at all, `mine` is this browser's own id in the list.
 */
export function renderPhoneAlerts({ el, view, support, phone, mine, onChoose, onQuiet, onAdd, onRemove, now = Date.now() }) {
  const tools = { el };
  const press = (words, className, run) => { const b = el("button", { type: "button", className: `rp-btn ${className}`, textContent: words }); b.addEventListener("click", async () => { b.disabled = true; try { await run(); } finally { b.disabled = false; } }); return b; };
  const here = view.phones.some((p) => p.id === mine);
  const how = here ? null
    : support === "ready" ? press(phone ? "Buzz this phone" : "Alert this computer too", phone ? "rp-btn-primary" : "cr-outline", onAdd)
      : phone ? el("p", { className: "cr-phone-how", textContent: support === "install" ? "On an iPhone, put this page on your Home Screen first: tap Share, then Add to Home Screen. Open it from there and come back to this page."
        : support === "blocked" ? "This phone has alerts turned off for this page. Turn them on in its settings, then come back." : "This browser can’t get alerts. Open this page in Chrome or Safari." }) : null;
  const guide = phone || here && view.phones.length > 1 ? null : el("p", { className: "cr-phone-how", textContent: "To add a phone, open this page on it and tap “Buzz this phone”." });
  return el("div", { className: "cr-boards", dataset: { shape: "wide-first" } },
    board(tools, { title: "Buzz me when", className: "cr-toggle-lines" }, ...WHEN.map(([kind, title, sub, ...look]) => flip(tools, title, sub, view.kinds[kind], (on) => onChoose(kind, on), look))),
    el("div", { className: "cr-phone-side" },
      rightNow(tools, view, now),
      board(tools, { title: "Your phones" },
        view.phones.length ? el("ul", { className: "cr-phones" }, ...view.phones.map((p) => el("li", {}, mark(tools, "phone", "sky"),
          el("span", { className: "cr-toggle-line-words" }, el("strong", { textContent: p.label }), el("span", { textContent: `Added ${dayWords(p.addedAt)}${p.id === mine ? ", this one" : ""}` })),
          (() => { const b = press("Remove", "cr-outline cr-row-btn", () => onRemove(p)); b.setAttribute("aria-label", `Remove ${p.label}`); return b; })())))
          : nothing(tools, "No phone yet", "Nothing buzzes until you add one."),
        guide, how),
      board(tools, { className: "cr-toggle-lines" }, flip(tools, "Quiet from 11 pm to 7 am", "A checkout or website that stops still buzzes", view.quiet, onQuiet, ["clock", "lilac"]))));
}

// ── This browser ──
export const isPhone = (agent = navigator.userAgent) => /iPhone|iPad|iPod|Android/.test(agent);
export function alertSupport() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const installed = window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
  if (apple && !installed) return "install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "none";
  return Notification.permission === "denied" ? "blocked" : "ready";
}
export function deviceLabel(agent = navigator.userAgent) {
  return /iPhone/.test(agent) ? "iPhone" : /iPad/.test(agent) ? "iPad" : /Android/.test(agent) ? "Android phone" : /Windows/.test(agent) ? "Windows computer" : /Mac/.test(agent) ? "Mac" : "Computer";
}
const keyBytes = (value) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const subscribed = async (worker) => (await (await navigator.serviceWorker?.getRegistration(worker))?.pushManager?.getSubscription()) ?? null;

/** This browser's own id in the list, or "" when it isn't signed up. */
export async function thisPhone(worker) {
  const subscription = await subscribed(worker).catch(() => null);
  if (!subscription) return "";
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(subscription.endpoint));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
/** Asks the browser, and answers with what the server needs to buzz it. */
export async function signUpPhone(worker, publicKey) {
  if (await Notification.requestPermission() !== "granted") throw new Error("Alerts weren’t allowed. Allow notifications for this page, then try again.");
  const registration = await navigator.serviceWorker.register(worker);
  for (let tries = 0; !registration.active && tries < 100; tries++) await new Promise((r) => setTimeout(r, 100));
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) };
  // One made with an older key can't be used again.
  const subscription = await registration.pushManager.subscribe(options).catch(async () => {
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    return registration.pushManager.subscribe(options);
  });
  return { subscription: subscription.toJSON(), label: deviceLabel(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
}
export const dropPhone = async (worker) => void (await subscribed(worker))?.unsubscribe();
