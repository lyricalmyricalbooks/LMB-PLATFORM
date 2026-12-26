import type { MissedPage } from "../../shared/missedPages";
import { useEffect, useSyncExternalStore } from "react";
import { auth } from "../../lib/firebase";
import { runsOnColophon } from "../../lib/shopProfile";
import { functionFetch } from "../lib/functionsBase";
import type { SiteAnswer } from "./studio/helperEdits";

// The shop helper as the admin sees it: one shared answer to "has the owner switched it on?", read once and kept, so
// the card in Settings › Billing and every writing button agree. The switch, the limit and the price are the
// platform's (services/helper); this only reads them and sends the owner's choice (functions/shopHelper.js).

export type ShopHelperStatus = {
  available: boolean; on: boolean; limitCents: number; usedCents: number; currency: "CAD" | "USD";
  trial: boolean; trialLimitCents?: number; stopped: "" | "paused" | "unpaid";
  /** Colophon switched AI off for every shop (`available` is false then). */ offForAll?: boolean;
  /** Earlier months with any use, newest first. */ history?: { month: string; billedCents: number; freeCents: number }[];
};

/** How the admin reaches the shop's server. The admin fixture answers with a sample instead. */
export const shopHelperApi = {
  async call(body: { op?: "set"; on?: boolean; limitCents?: number } = {}): Promise<ShopHelperStatus> {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("Sign in again to change this.");
    const res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "shopHelper", ...body }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error(data?.error || "That didn't save. Try again in a minute.");
    return data as ShopHelperStatus;
  },
};

/** The owner's own Claude or ChatGPT, connected to this shop (LMB-PLATFORM services/helper/ownAi.js). */
export type OwnAis = { address: string; links: { id: string; name: string; by: string; createdAt: string; lastUsedAt: string; callCount?: number; errorCount?: number; lastTool?: string; app?: string }[] };
export const ownAiApi = {
  async call(body: { op: "links" } | { op: "unlink"; id: string }): Promise<OwnAis> {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("Sign in again to change this.");
    const res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "shopHelper", ...body }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error(data?.error || "That didn't work. Try again in a minute.");
    return data as OwnAis;
  },
};

/** One line of a plan: what it is now, and what it would become. */
export type HelperLine = { product: string; productId: string; variantId: string; field: string; label: string; from: unknown; to: unknown; /** What to read when the value itself is ids or a list. */ show?: { from: string; to: string }; path?: string; /** One line the owner can leave out or reword (functions/shopActions.js `picks`), its kind of page and how long it may be. */ key?: string; kind?: string; max?: number; /** The picture these words describe. */ photo?: string; /** The same change kept in a second place: made with the first, never shown. */ twin?: boolean; /** About a customer: never sent to the AI. */ private?: boolean };
export type HelperChange = {
  id: string; action: string; summary: string; status: "proposed" | "done" | "partly" | "undone" | "dismissed" | /** Corrected by a later message. */ "replaced";
  createdAt: string; appliedAt: string; undoneAt: string; changes: HelperLine[];
  make: null | { type: string; data: Record<string, any>; /** What it will hold, ready to read. */ rows?: [string, string][]; /** What else a new product starts with. */ details?: [string, string][] };
  skipped: { product: string; label: string; reason: string }[];
  /** Only the owner may say yes to this one, and that isn't you (functions/shopApprovals.js). */ needsOwner?: boolean;
};
/** Something the owner finishes on its own page, filled in by the helper, or a job this page does itself (functions/shopDo). */
export type HelperOpen = { tab?: string; title: string; button?: string; hint?: string; rows?: [string, string][]; prefill?: Record<string, unknown>; run?: "photos" | "reply"; productIds?: string[]; finish?: HelperFinish; /** Boxes to fill in on that page while the owner watches (helper/pageWork.ts). */ work?: { page: string; words: string; people: boolean } };
/** What the owner's own yes on the card does (admin/helper/finish.ts): which job, with what, and how it went. */
export type HelperFinish = {
  run: string; args: Record<string, unknown>; id: string; request: unknown; /** Only the owner may say yes, and that isn't you. */ needsOwner?: boolean;
  status?: "done" | "failed" | "unsure" | "undone" | "dismissed"; said?: string; busy?: "run" | "undo";
};
export type HelperActivityFilter = "all" | "waiting" | "done" | "outside" | "routine" | "job";
/** One line of the activity list (functions/shopActivity.js): what was asked, who said yes, and what became of it. */
export type HelperActivity = {
  id: string; summary: string; asked: string; by: string; approvedBy: string; undoneBy: string; model: string; secondOpinion: boolean;
  /** Prepared by the owner's own AI, whose name is in `by`. */ outside?: boolean; needsOwner?: boolean; routine?: string;
  createdAt: string; approvedAt: string; undoneAt: string;
} & (
  | { type: "change"; status: HelperChange["status"] | "expired" | "started" | "failed"; /** Done by the owner's own page, so there is no Undo here. */ final?: boolean; changes: HelperLine[]; make: HelperChange["make"]; skipped: HelperChange["skipped"] }
  | { type: "job"; status: HelperJob["status"] | "expired"; steps: HelperStep[] }
);
export type HelperApproval = { id: string; title: string; who: "team" | "owner" };
export type HelperApprovalLimits = { maxSalePercent: number | null; maxPriceDropPercent: number | null; maxBatchProducts: number | null };
/** Several changes, each with its day (functions/shopJobs.js). */
export type HelperStep = Pick<HelperChange, "summary" | "changes" | "make"> & { on: string; status: "waiting" | "doing" | "done" | "needs-you" | "skipped" | "stopped" | "undone"; note: string };
export type HelperJob = { id: string; title: string; status: "proposed" | "running" | "needs-you" | "done" | "stopped" | "undone" | "dismissed"; createdAt: string; steps: HelperStep[]; needsOwner?: boolean; /** What this job is meant to reach, and by when (functions/shopGoals.js). `start`: the stock on the day. */ goal?: { aim: string; by: string; start: number | null; active: boolean } };
export type HelperJobOp = "jobApply" | "jobStop" | "jobUndo" | "jobDismiss";
/** Something the owner asked the helper to remember (functions/shopRules.js). */
export type HelperRule = { id?: string; kind: "never_sale" | "keep_stock" | "note"; text: string; productId?: string; keep?: number };
export type HelperRoutineLastRun = { at: string; day: string; done?: number; waiting?: number; news?: number; emailed?: boolean; summaries?: string[]; status?: string; summary?: string; count?: number };
export type HelperRoutinePreviewItem = { id: string; routine?: string; level?: string; reason?: string; title: string; why: string; summary?: string; changes?: number; needsWriter?: boolean };
export type HelperRoutinePreview = { pausedUntil: string; wouldDo: HelperRoutinePreviewItem[]; wouldAsk: HelperRoutinePreviewItem[]; budgetLeft: number };
/** What the helper may do while the owner is away (functions/shopRoutines.js). */
export type HelperRoutines = { email: boolean; pausedUntil?: string; lastRun?: HelperRoutineLastRun | null; jobs: { id: string; title: string; level: "tell" | "ask" | "do"; yeses: number; needed: number; mayDo: boolean; lastRun?: HelperRoutineLastRun | null }[] };
/** Something that needs the owner this morning: a screen to open, or a change the helper has ready to show. */
export type HelperNotice = { id: string; title: string; why: string; tab?: string; prepare?: unknown; prepareLabel?: string; remember?: HelperRule[]; routine?: string; /** Words to ask the helper for the owner. */ asks?: string; /** News: nothing to do but read it. */ done?: boolean; /** A ready-made report to show (helper/reports.ts). */ report?: "week" | "search" };
export type HelperReply = { /** Addresses people asked for that lead nowhere (functions/missedPagesStore.js). */ missed?: MissedPage[]; /** What to change on the page open in Studio (functions/shopWebsite.js). */ site?: SiteAnswer; /** What it looked at for this answer, in plain words. */ looked?: string[]; /** Waiting changes this one takes over from. */ replaced?: string[]; waiting?: number; open?: HelperOpen; /** What the owner finishes after a job. */ finish?: HelperOpen[]; change?: HelperChange; changes?: HelperChange[]; say?: string; items?: HelperNotice[]; job?: HelperJob; jobs?: HelperJob[]; remember?: HelperRule[]; rules?: HelperRule[]; routines?: HelperRoutines; pausedUntil?: string; lastRun?: HelperRoutineLastRun | null; wouldDo?: HelperRoutinePreviewItem[]; wouldAsk?: HelperRoutinePreviewItem[]; budgetLeft?: number; activity?: HelperActivity[]; more?: string; approvals?: HelperApproval[]; limits?: HelperApprovalLimits; /** The person asking is the shop's owner. */ owner?: boolean };

/** "Ask for something" and its record (functions/shopActions.js). The admin fixture answers with a sample instead. */
export const shopActionsApi = {
  async call(body: { op: "website"; words: string; facts: string; before?: { asked: string; got: string }[] } | { op: "finishStart"; id: string; request: unknown; args: unknown; asked: string } | { op: "finishEnd"; id: string; status: "done" | "failed" | "undone" } | { op: "ask"; words: string; before?: { asked: string; got: string }[]; waiting?: string[] } | { op: "apply" | "undo" | "dismiss" | HelperJobOp; id: string; picks?: { key: string; to?: string }[] } | { op: "jobStepRetry" | "jobStepSkip"; id: string; index: number } | { op: "jobStepMove"; id: string; index: number; on: string } | { op: "list" | "notices" | "jobs" | "rules" | "routines" | "routinePreview" | "approvals" | "waiting" } | { op: "activity"; before?: string; filter?: HelperActivityFilter; search?: string } | { op: "approvalSet"; who?: Record<string, string>; kind?: string; level?: string; limits?: Partial<HelperApprovalLimits> } | { op: "routineSet"; levels?: Record<string, string>; id?: string; level?: string; email?: boolean; pausedUntil?: string | null } | { op: "ruleAdd"; rules: unknown } | { op: "ruleRemove"; id: string } | { op: "propose"; request: unknown; routine?: string } | { op: "open"; request: unknown } | { op: "missed" } | { op: "forward"; items: { from: string; to: string }[] } | { op: "skip"; id: string } | { op: "miss"; asked: string; said: string; want: string }): Promise<HelperReply> {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("Sign in again to change this.");
    const res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "shopActions", ...body }),
    });
    const data = await res.json().catch(() => null);
    // These messages are the server's own plain words (shopActions.js, shopAsk.js, the helper's limit).
    if (!res.ok || !data) throw new Error(data?.error || "That didn't work. Try again in a minute.");
    return data as HelperReply;
  },
};

/** Another tab may have switched it since, so an answer this old is asked for again when a screen opens. */
const FRESH_MS = 5 * 60 * 1000;
let writes = false;
let offered = false;
let readAt = 0;
let reading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** The latest status, from the card or a read: the writing buttons follow it at once. */
export function noteShopHelper(status: ShopHelperStatus) {
  readAt = Date.now();
  const next = status.available && status.on && !status.stopped;
  // Off for every shop still shows the tab, which says so: a Helper that vanished would look broken.
  const shown = status.available || !!status.offForAll;
  if (next === writes && shown === offered) return;
  writes = next; offered = shown;
  listeners.forEach((listener) => listener());
}

/** Forgets the answer (tests, and signing in to another shop). */
export function resetShopHelper() {
  readAt = 0; reading = null;
  if (writes || offered) { writes = offered = false; listeners.forEach((listener) => listener()); }
}

function readOnce() {
  if (reading || Date.now() - readAt < FRESH_MS) return;
  // A read that fails keeps the last answer and is tried again by the next screen that asks.
  const mine: Promise<void> = shopHelperApi.call().then(noteShopHelper, () => {}).finally(() => { if (reading === mine) reading = null; });
  reading = mine;
}

/**
 * Whether the writing buttons show. A shop run by Colophon has them only while its owner has the shop helper switched
 * on; a shop on its own keys always does (it saves a key under Settings › Apps).
 */
export function useAiWriter(): boolean {
  const colophon = runsOnColophon();
  const on = useSyncExternalStore(subscribe, () => writes, () => false);
  useEffect(() => { if (colophon) readOnce(); }, [colophon]);
  return !colophon || on;
}

/** Whether this shop can have the helper at all, on or off: its tab is where the owner turns it on. */
export function useHelperOffered(): boolean {
  const colophon = runsOnColophon();
  const is = useSyncExternalStore(subscribe, () => offered, () => false);
  useEffect(() => { if (colophon) readOnce(); }, [colophon]);
  return colophon && is;
}

/** The writing buttons open the chat where there is one (a Colophon shop with the helper on); elsewhere they write in place. */
export function useHelperChat(): boolean {
  const writer = useAiWriter();
  return writer && runsOnColophon();
}
/** Where the writing help is switched on or set up, for the words beside a button. */
export const aiWriterPlace = () => (runsOnColophon() ? "Settings › Plan & billing › Shop helper" : "Settings › Apps › AI writing assistant");
