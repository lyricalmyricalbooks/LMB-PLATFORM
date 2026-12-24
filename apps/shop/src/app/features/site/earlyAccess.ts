// Early access for a shopper (functions/earlyAccess.js decides): the personal link in the email, or being signed in with
// an address that was let in. The pass it gives goes on the bag's line, and the server checks it again at checkout.
import { useEffect, useState } from "react";
import { earlyAccessOf, earlyAccessOpen } from "../../../shared/launchDay";
import { restoredUser } from "../../../lib/authSession";
import { functionFetch } from "../../lib/functionsBase";
import { inEditorPreview } from "../../lib/trackingGuard";
import { SIGNED_IN_EVENT } from "./account/openSignIn";

/** `max` 0: any number. `bought`: how many this person already has. */
export type EarlyIn = { pass: string; name: string; email: string; max: number; bought: number };

const KEY = "fm_early";
const PASS = /^[a-f0-9]{64}\.[a-f0-9]{40}$/;
export const isEarlyPass = (v: unknown): v is string => typeof v === "string" && PASS.test(v);

function saved(): Record<string, string> {
  try { const all = JSON.parse(localStorage.getItem(KEY) || "{}"); return all && typeof all === "object" && !Array.isArray(all) ? all : {}; } catch { return {}; }
}
// This visit's passes, for a browser that keeps nothing.
const here = new Map<string, string>();
function save(bookId: string, pass: string | null) {
  if (pass) here.set(bookId, pass); else here.delete(bookId);
  try {
    const { [bookId]: _old, ...rest } = saved();
    localStorage.setItem(KEY, JSON.stringify(pass ? { ...rest, [bookId]: pass } : rest));
  } catch { /* storage blocked: the pass still works on this page */ }
}

/** The personal link from the email: its pass is kept in this browser. Returns the address without it, so a copied link isn't theirs. */
export function keepLinkedPass(bookId: string, search: string): string {
  const query = new URLSearchParams(search), pass = query.get("early");
  if (pass === null) return search;
  if (isEarlyPass(pass)) save(bookId, pass);
  query.delete("early");
  return query.size ? `?${query}` : "";
}

/** Asks the server whether this shopper is in. Null when they aren't, or when it can't be asked (the page then shows Coming soon). */
export async function askEarly(bookId: string): Promise<EarlyIn | null> {
  const kept = here.get(bookId) || saved()[bookId], pass = isEarlyPass(kept) ? kept : "";
  const user = await restoredUser().catch(() => null);
  if (!pass && !user) return null;
  try {
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: `Bearer ${await user.getIdToken()}` } : {}) },
      body: JSON.stringify({ action: "launchEarly", bookId, ...(pass ? { pass } : {}) }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data?.early !== true || !isEarlyPass(data.pass)) { save(bookId, null); return null; }
    save(bookId, data.pass);
    return { pass: data.pass, name: String(data.name || ""), email: String(data.email || ""), max: Math.max(0, Number(data.max) || 0), bought: Math.max(0, Number(data.bought) || 0) };
  } catch { return null; }
}

/** Studio's preview asks nobody: it shows a made-up shopper let in early when it is set to (`__studioLaunchView`). */
const SAMPLE: EarlyIn = { pass: "preview", name: "Maya", email: "", max: 2, bought: 0 };
const sampleEarly = () => ((window as any).__studioLaunchView === "early" ? SAMPLE : null);

/** This shopper's early access to a product, while it is open. */
export function useEarlyAccess(book: any): EarlyIn | null {
  const [found, setFound] = useState<{ id: string; early: EarlyIn } | null>(null);
  const [, tick] = useState(0);
  // Asked again after signing in on this page ("Open early access", LaunchList.tsx).
  const [asked, askAgain] = useState(0);
  useEffect(() => {
    const again = () => askAgain((n) => n + 1);
    window.addEventListener(SIGNED_IN_EVENT, again);
    return () => window.removeEventListener(SIGNED_IN_EVENT, again);
  }, []);
  const id = String(book?.id || ""), early = earlyAccessOf(book), at = early?.at || 0, open = earlyAccessOpen(book);
  // A page left open wakes up when early access begins (a browser timer can't wait longer than about 24 days).
  useEffect(() => {
    const wait = at - Date.now();
    if (!at || wait <= 0 || wait > 2e9) return undefined;
    const timer = window.setTimeout(() => tick((n) => n + 1), wait + 500);
    return () => window.clearTimeout(timer);
  }, [at]);
  useEffect(() => {
    if (!open || !id || inEditorPreview()) return undefined;
    let alive = true;
    keepLinkedPass(id, window.location.search);
    askEarly(id).then((got) => { if (alive) setFound(got && { id, early: got }); });
    return () => { alive = false; };
  }, [open, id, early?.round, asked]);
  if (!open) return null;
  if (inEditorPreview()) return sampleEarly();
  return found?.id === id ? found.early : null;
}

/** Pieces that can still be bought early: the stock, less what is kept for launch day. Null when stock isn't counted. */
export function earlyPiecesLeft(book: any): number | null {
  if (!book || book.trackInventory !== true || book.allowBackorder === true) return null;
  const sizes = Array.isArray(book.variants) ? book.variants : [];
  const pieces = sizes.length ? sizes.reduce((n: number, v: any) => n + (v?.notMade === true ? 0 : Math.max(0, Number(v?.stock ?? v?.stockLevel) || 0)), 0) : Math.max(0, Number(book.stockLevel) || 0);
  return Math.max(0, pieces - (earlyAccessOf(book)?.keep || 0));
}
