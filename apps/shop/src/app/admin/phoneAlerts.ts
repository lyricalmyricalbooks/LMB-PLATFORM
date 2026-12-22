// Order alerts on this phone or computer: the browser's half of functions/phoneAlerts.js (standard web push).
import { restoredUser } from "../../lib/authSession";
import { functionFetch } from "../lib/functionsBase";
import { adminWorker } from "./adminOffline";

export type AlertDevice = { id: string; label: string; email: string; addedAt: string; kinds?: string[] };
export type AlertState = { publicKey: string; devices: AlertDevice[] };
/** "ready" can be turned on; "install" is an iPhone or iPad that needs the admin on its Home Screen first. */
export type AlertSupport = "ready" | "install" | "blocked" | "unsupported";

export async function phoneAlerts(step: "status" | "add" | "choose" | "remove" | "test", extra: Record<string, unknown> = {}): Promise<AlertState> {
  const token = await (await restoredUser())?.getIdToken();
  if (!token) throw new Error("Sign in again to change alerts.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: "phoneAlerts", step, ...extra }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Couldn't reach your shop.");
  return result;
}

export function alertSupport(): AlertSupport {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const installed = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (apple && !installed) return "install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return Notification.permission === "denied" ? "blocked" : "ready";
}

/** What to call this device in the list. */
export function deviceName(agent = navigator.userAgent): string {
  const device = /iPhone/.test(agent) ? "iPhone" : /iPad/.test(agent) ? "iPad" : /Android/.test(agent) ? "Android phone" : /Windows/.test(agent) ? "Windows computer" : /Mac/.test(agent) ? "Mac" : "Computer";
  const browser = /Edg\//.test(agent) ? "Edge" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "";
  return browser ? `${device}, ${browser}` : device;
}

const keyBytes = (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** The worker that shows the alerts, running. */
async function alertWorker(): Promise<ServiceWorkerRegistration> {
  const { url, scope } = adminWorker(import.meta.env.BASE_URL);
  const registration = await navigator.serviceWorker.register(url, { scope });
  for (let tries = 0; !registration.active && tries < 100; tries++) await new Promise((r) => setTimeout(r, 100));
  return registration;
}

/** This device's own entry in the list, by its subscription's address; "" when alerts are off here. */
export async function thisDeviceId(): Promise<string> {
  const { scope } = adminWorker(import.meta.env.BASE_URL);
  const registration = await navigator.serviceWorker?.getRegistration(scope);
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return "";
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(subscription.endpoint));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

/** Asks the browser's permission, signs this device up and tells the shop. */
export async function turnAlertsOn(publicKey: string): Promise<AlertState> {
  if (await Notification.requestPermission() !== "granted") throw new Error("Alerts weren't allowed. Allow notifications for this site, then try again.");
  const registration = await alertWorker();
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) };
  // A subscription made with another key (a shop set up again) can't be reused.
  const subscription = await registration.pushManager.subscribe(options).catch(async () => {
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    return registration.pushManager.subscribe(options);
  });
  return phoneAlerts("add", { subscription: subscription.toJSON(), label: deviceName() });
}

export async function turnAlertsOff(id: string): Promise<AlertState> {
  if (id === await thisDeviceId()) {
    const registration = await navigator.serviceWorker.getRegistration(adminWorker(import.meta.env.BASE_URL).scope);
    await (await registration?.pushManager.getSubscription())?.unsubscribe();
  }
  return phoneAlerts("remove", { id });
}
