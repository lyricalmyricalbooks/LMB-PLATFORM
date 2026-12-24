// The list for something that isn't on sale yet (Products › Launches): joining, being on it, and leaving it. A sign-up is a
// `stockAlerts` document like before; the random `leaveKey` it carries is what lets this browser, or the link in the "You're
// on the list" email, take it off again (functions/launches.js, action launchLeave).
import { useEffect, useState } from "react";
import { launchTimeOf } from "../../../shared/launchDay";
import { functionFetch } from "../../lib/functionsBase";
import { inEditorPreview } from "../../lib/trackingGuard";
import { saveStockAlert } from "./BackInStockForm";

/** `email` is empty when they came from the email's link; `key` is empty when this browser can't take them off. */
export type OnList = { email: string; key: string };

const STORE = "fm_lists";
const KEY = /^[a-f0-9]{32}$/;
export const isLeaveKey = (v: unknown): v is string => typeof v === "string" && KEY.test(v);

// This visit's lists, for a browser that keeps nothing.
const here = new Map<string, OnList>();
const saved = (): Record<string, OnList> => {
  try { const all = JSON.parse(localStorage.getItem(STORE) || "{}"); return all && typeof all === "object" && !Array.isArray(all) ? all : {}; } catch { return {}; }
};
export function listOf(bookId: string): OnList | null {
  const found = here.get(bookId) || saved()[bookId];
  return found && typeof found.email === "string" ? { email: found.email, key: isLeaveKey(found.key) ? found.key : "" } : null;
}
function keep(bookId: string, on: OnList | null) {
  if (on) here.set(bookId, on); else here.delete(bookId);
  try {
    const { [bookId]: _old, ...rest } = saved();
    localStorage.setItem(STORE, JSON.stringify(on ? { ...rest, [bookId]: on } : rest));
  } catch { /* storage blocked: this page still knows */ }
}

const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

export async function joinList(book: any, email: string): Promise<OnList> {
  const address = email.trim().toLowerCase(), key = newKey();
  const fresh = await saveStockAlert({ email: address, bookId: book.id, bookTitle: book.title, leaveKey: key });
  const known = listOf(book.id);
  // Someone already on the list keeps the key they joined with (or none here: the email's link has it).
  const on = fresh ? { email: address, key } : known?.email === address ? known : { email: address, key: "" };
  if (!inEditorPreview()) keep(book.id, on);
  return on;
}

export async function leaveList(bookId: string, on: OnList): Promise<void> {
  if (inEditorPreview()) return;
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "launchLeave", bookId, key: on.key }),
  });
  if (!response.ok) throw new Error("leave");
  keep(bookId, null);
}

/** The email's "Leave the list" link: its key is kept in this browser. Returns the address without it. */
export function keepLeaveLink(bookId: string, search: string): string {
  const query = new URLSearchParams(search), key = query.get("leave");
  if (key === null) return search;
  if (isLeaveKey(key)) keep(bookId, { email: listOf(bookId)?.email || "", key });
  query.delete("leave");
  return query.size ? `?${query}` : "";
}

/** A one-hour reminder at the launch, as a calendar file. */
export async function saveToCalendar(book: any) {
  const at = launchTimeOf(book);
  if (at === null) return;
  const { bookingIcs } = await import("../../../shared/bookingTimes");
  const ics = bookingIcs({ id: `launch-${book.id}`, title: String(book.title || ""), start: at, end: at + 3600000, details: `${window.location.origin}${window.location.pathname}` });
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })), a = document.createElement("a");
  a.href = url;
  a.download = "launch.ics";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const SAMPLE: OnList = { email: "maya@example.com", key: "" };
/** Whether this browser joined, read after the page shows so the first HTML is the same for everyone. */
export function useOnList(bookId: string): [OnList | null, (on: OnList | null) => void] {
  const [on, setOn] = useState<OnList | null>(null);
  useEffect(() => {
    if (inEditorPreview()) { setOn((window as any).__studioLaunchView === "joined" ? SAMPLE : null); return; }
    keepLeaveLink(bookId, window.location.search);
    setOn(listOf(bookId));
  }, [bookId]);
  return [on, setOn];
}
