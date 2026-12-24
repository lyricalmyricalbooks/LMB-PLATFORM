import { useEffect, useState } from "react";
import { auth } from "../../lib/firebase";
import { runsOnColophon } from "../../lib/shopProfile";
import { functionFetch } from "../lib/functionsBase";
import { forgetReports } from "./googleAnalytics";
import { clearShared } from "./overview/overviewShared";

// Connect Google (plan 6.17): one sign-in with the press's Google account links Analytics, search, Google Shopping and
// the shop's email for a shop run by Colophon. The platform's Google link does the work (functions/googleConnect.js →
// LMB-PLATFORM google/), and writes the measurement ID and property number into this shop's settings, where the tag
// (lib/ga4.ts, consent-aware) and the Overview's reports read them as before. A shop without the link answers
// "not_available", and the admin keeps its Google Analytics and Search Console cards.

export type GoogleExtra = "drive" | "youtube" | "calendar" | "businessProfile" | "ads";
export type GoogleStep = { step: string; state: "done" | "failed" | "waiting"; detail: string; at?: string };
export type GoogleStatus = {
  /** false: the link isn't switched on yet for any shop. */
  enabled: boolean;
  connected?: boolean;
  accountEmail?: string | null;
  connectedAt?: string | null;
  /** Google ended the link (password changed, access removed, unused for months): the press signs in again. */
  needsReconnect?: boolean;
  extrasOffered?: GoogleExtra[];
  extrasChosen?: GoogleExtra[];
  steps?: GoogleStep[];
  /** The press's Google Sheet (Stockroom › Sheets), once one was made: its address, when it was last sent and its counts. */
  sheet?: SheetInfo | null;
};
export type SheetInfo = { url?: string; writtenAt?: string; rows?: number; sales?: number | null; expenses?: number | null };

/** Every part's name and one line about it, in the press's words. */
export const GOOGLE_PARTS: Record<string, { label: string; about: string }> = {
  firebase: { label: "Your shop", about: "Gets your shop ready for Google." },
  analytics: { label: "Google Analytics", about: "Counts visits, for visitors who agree to it, and shows Google's figures on your Overview." },
  domain: { label: "Your web address", about: "Your own address joins Google once it opens your shop." },
  searchConsole: { label: "Google search", about: "Tells Google about your shop and its books, and shows what people search for." },
  merchantCenter: { label: "Google Shopping", about: "Sends your books to Google Shopping's free listings each day." },
  email: { label: "Your emails", about: "Sends your shop's emails from your own address once it is ready." },
  drive: { label: "Your Google Drive", about: "A copy of your shop each night in a folder you own, your stock list in a Google Sheet, and sheets you bring in by their link." },
  youtube: { label: "YouTube", about: "Pick book trailers from your channel for your book pages." },
  calendar: { label: "Google Calendar", about: "Launches and fairs from your calendar on your website's events." },
  businessProfile: { label: "Google Business Profile", about: "Your opening hours and shop link on Google Maps." },
  ads: { label: "Google Ads", about: "Lets you advertise your books. Nothing is spent unless you start an ad yourself." },
};

/** The words on Google's own sign-in button: Google's branding rules allow only a few, so every Connect uses this. */
export const GOOGLE_BUTTON_WORDS = "Continue with Google";

export const RECONNECT_WORDS = {
  title: "Google needs you to sign in again",
  text: "Google stopped letting Colophon in, often after a password change or removing access. Your shop keeps working, and your order emails go out from Colophon's address until you reconnect. Nothing is lost.",
} as const;

const TONE = { done: "success", waiting: "warning", failed: "danger" } as const;
export const stepTone = (state: GoogleStep["state"]) => TONE[state] ?? "neutral";
export const stepWord = (state: GoogleStep["state"]) => (state === "done" ? "Linked" : state === "waiting" ? "Waiting" : "Didn't work");

/** Reads the server's answer; anything unexpected becomes "not switched on" rather than a wrong promise. */
export function readGoogleStatus(answer: unknown): GoogleStatus {
  const a = (answer && typeof answer === "object" ? answer : {}) as Record<string, any>;
  if (a.enabled !== true) return { enabled: false };
  const extras = (list: unknown) => (Array.isArray(list) ? list.filter((e): e is GoogleExtra => typeof e === "string" && e in GOOGLE_PARTS) : []);
  return {
    enabled: true,
    connected: a.connected === true,
    accountEmail: typeof a.accountEmail === "string" ? a.accountEmail : null,
    connectedAt: typeof a.connectedAt === "string" ? a.connectedAt : null,
    needsReconnect: a.connected === true && a.needsReconnect === true,
    extrasOffered: extras(a.extrasOffered),
    extrasChosen: extras(a.extrasChosen),
    steps: Array.isArray(a.steps)
      ? a.steps.filter((s: any) => s && typeof s.step === "string" && ["done", "failed", "waiting"].includes(s.state)).map((s: any) => ({ step: s.step, state: s.state, detail: String(s.detail ?? ""), at: s.at }))
      : [],
    sheet: readSheetInfo(a.sheet),
  };
}

const SHEET_URL = /^https:\/\/docs\.google\.com\/spreadsheets\//;
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
/** The sheet named in the status, or null; the address must be a Google Sheets one. */
function readSheetInfo(raw: unknown): SheetInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  return {
    url: typeof a.url === "string" && SHEET_URL.test(a.url) ? a.url : undefined,
    writtenAt: typeof a.writtenAt === "string" ? a.writtenAt : undefined,
    rows: count(a.rows), sales: count(a.sales) ?? null, expenses: count(a.expenses) ?? null,
  };
}

export type ShoppingProblem = { offerId: string; title: string; issues: { severity: string; description: string; resolution: string }[] };
export type ShoppingProblems = { available: boolean; problems: ShoppingProblem[] };

/** Reads the platform's list of books Google Shopping turned down; anything unexpected is "nothing to show". */
export function readShoppingProblems(answer: unknown): ShoppingProblems {
  const a = (answer && typeof answer === "object" ? answer : {}) as Record<string, any>;
  if (a.available !== true || !Array.isArray(a.problems)) return { available: false, problems: [] };
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  return {
    available: true,
    problems: a.problems.filter((p: any) => p && Array.isArray(p.issues)).slice(0, 200).map((p: any) => ({
      offerId: text(p.offerId, 120), title: text(p.title, 200),
      issues: p.issues.slice(0, 10).map((i: any) => ({ severity: text(i?.severity, 30), description: text(i?.description, 300), resolution: text(i?.resolution, 400) })),
    })),
  };
}

export type StockSheet = { available: boolean; url?: string; writtenAt?: string; rows?: number; sales?: number | null; expenses?: number | null; gone?: boolean };

/** Reads the platform's answer to "send my stock list"; the address must be a Google Sheets one. */
export function readStockSheet(answer: unknown): StockSheet {
  const a = (answer && typeof answer === "object" ? answer : {}) as Record<string, any>;
  if (a.available !== true) return { available: false };
  const url = typeof a.url === "string" && SHEET_URL.test(a.url) ? a.url : undefined;
  return { available: true, url, writtenAt: typeof a.writtenAt === "string" ? a.writtenAt : undefined, rows: count(a.rows), sales: count(a.sales) ?? null, expenses: count(a.expenses) ?? null, gone: a.gone === true };
}

/** In stock near you, as Google has it: is our shelf file read, is the Maps listing linked, how the shelf check goes. */
export type ShelfStatus = { available: boolean; file: boolean; maps: "none" | "asked" | "linked"; check: "waiting" | "checking" | "done" | "paused"; problem: string };
export function readShelfStatus(answer: unknown): ShelfStatus {
  const a = (answer && typeof answer === "object" ? answer : {}) as Record<string, any>;
  const one = <T extends string>(v: unknown, list: readonly T[]): T => (list.includes(v as T) ? (v as T) : list[0]);
  return {
    available: a.available === true, file: a.file === true, maps: one(a.maps, ["none", "asked", "linked"] as const),
    check: one(a.check, ["waiting", "checking", "done", "paused"] as const), problem: typeof a.problem === "string" ? a.problem.slice(0, 300) : "",
  };
}

/** What Google sent the press back with (`?google=…`), then removed from the address. */
export type GoogleOutcome = "connected" | "denied" | "failed" | "other_account";
const OUTCOMES: readonly string[] = ["connected", "denied", "failed", "other_account"];
/** `other_account`: the press signed in with a different Google account than the shop's; nothing was changed. */
export function takeGoogleOutcome(): GoogleOutcome | null {
  if (typeof window === "undefined") return null;
  const url = new URL(window.location.href);
  const outcome = url.searchParams.get("google");
  if (!outcome || !OUTCOMES.includes(outcome)) return null;
  url.searchParams.delete("google");
  window.history.replaceState(window.history.state, "", url.toString());
  return outcome as GoogleOutcome;
}

async function call(payload: Record<string, unknown>): Promise<any> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop administrator.");
  let res: Response;
  try {
    res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "googleConnect", ...payload }),
    });
  } catch {
    throw new Error("Couldn't reach the shop's server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data?.error || "Couldn't reach Google just now."), { code: data?.code });
  return data;
}

// One status read shared by every card on the page (Overview prompt, Marketing, Settings), refreshed on change.
let shared: Promise<GoogleStatus | "not_available"> | null = null;
const listeners = new Set<() => void>();
function readShared(): Promise<GoogleStatus | "not_available"> {
  shared ??= call({ step: "status" }).then(readGoogleStatus, (err) => {
    if (err?.code === "not_available") return "not_available" as const;
    shared = null;
    throw err;
  });
  return shared;
}
function changed(next: GoogleStatus) {
  shared = Promise.resolve(next);
  // The Overview asks Google again: the shop now has (or no longer has) Google's figures.
  forgetReports(); clearShared();
  listeners.forEach((l) => l());
}

export const googleConnectApi = {
  status: readShared,
  /** Google's Allow page for this shop; the press comes back to `returnUrl` with `?google=…`. */
  connectLink: async (extras: GoogleExtra[], returnUrl = window.location.href): Promise<string> => (await call({ step: "connectLink", extras, returnUrl })).url,
  tryAgain: async (part: string) => { const next = readGoogleStatus(await call({ step: "tryAgain", part })); changed(next); return next; },
  /** Switches extras off at once, with no trip to Google (the grant and the other parts stay). */
  turnOff: async (extras: GoogleExtra[]) => { const next = readGoogleStatus(await call({ step: "turnOff", extras })); changed(next); return next; },
  disconnect: async () => { const next = readGoogleStatus(await call({ step: "disconnect" })); changed(next); return next; },
  /** The books Google Shopping turned down, each with what to fix. */
  shoppingProblems: async (): Promise<ShoppingProblems> => readShoppingProblems(await call({ step: "productProblems" })),
  /**
   * Writes the press's Google Sheet (made the first time): the Stock tab the server reads itself, and the Sales and
   * Expenses tabs from the stockroom's records when given (Stockroom › Sheets). The shared status learns the new sheet.
   */
  sendStockSheet: async (tabs: { sales?: unknown[][]; expenses?: unknown[][] } = {}): Promise<StockSheet> => {
    const sheet = readStockSheet(await call({ step: "sheetSync", ...tabs }));
    if (sheet.available && !sheet.gone && sheet.url && shared) {
      const info: SheetInfo = { url: sheet.url, writtenAt: sheet.writtenAt, rows: sheet.rows, sales: sheet.sales ?? null, expenses: sheet.expenses ?? null };
      shared = shared.then((s) => (s === "not_available" ? s : { ...s, sheet: info }));
    }
    return sheet;
  },
  /** Switches In stock near you on or off at Google; asked again while on, it does whatever is still missing. */
  shelf: async (on: boolean, codeDone = false): Promise<ShelfStatus> => readShelfStatus(await call({ step: "shelf", on, codeDone })),
  /** One tab of a Google Sheet the owner pasted the link of (plan 23.42); `available: false` until reading is allowed. */
  readSheet: async (args: { spreadsheetId: string; sheet?: string; gid?: number }) => call({ step: "sheetRead", ...args }),
  /** Test hook. */
  __reset: () => { shared = null; },
};

/**
 * The shared status for a card. `mode`: "loading"; "own" for a shop not run by Colophon (it keeps the older Google
 * Analytics and Search Console cards); "platform" for a Colophon shop (`status.enabled` false until the link is
 * switched on: the older cards stay hidden and the Overview keeps the shop's own counts); "error" when it couldn't be read.
 * `enabled` false asks nothing yet and stays "loading".
 */
export function useGoogleConnect(enabled = true) {
  const [state, setState] = useState<{ mode: "loading" | "own" | "platform" | "error"; status: GoogleStatus | null; error: string | null }>({ mode: "loading", status: null, error: null });
  const load = () => {
    setState((s) => (s.mode === "error" ? { mode: "loading", status: null, error: null } : s));
    googleConnectApi.status().then(
      // A shop run by Colophon (code plan 6.16) is always a "platform" shop here, switched on or not: it never falls back
      // to today's ID-and-access Analytics and Search Console cards, which ask for things a press shouldn't meet.
      (answer) => setState(answer === "not_available" ? (runsOnColophon() ? { mode: "platform", status: { enabled: false }, error: null } : { mode: "own", status: null, error: null }) : { mode: "platform", status: answer, error: null }),
      (err) => setState({ mode: "error", status: null, error: err?.message || "Couldn't read your Google connection." }),
    );
  };
  useEffect(() => {
    if (!enabled) return;
    load();
    listeners.add(load);
    return () => { listeners.delete(load); };
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: () => { shared = null; load(); } };
}
