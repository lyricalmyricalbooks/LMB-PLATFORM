// The one move this shop has going: what the page shows, saved as it goes (moveStore.ts), and run here rather than in the
// page, so an owner can carry on with something else. Closing the browser stops it; opening the admin again picks it up.
import { useSyncExternalStore } from "react";
import { adminApi } from "../api";
import { friendlyError } from "../settingsLayout";
import { shopProfile } from "../../../lib/shopProfile";
import { forgetMove, loadMove, saveMove } from "./moveStore";
import { newMove, type MoveRecord } from "./moveTypes";
import { partsOf, RUN_PART, tickSteps } from "./runParts";
import { takeBack } from "./takeBack";

let current: MoveRecord | null = null;
let loading: Promise<MoveRecord> | null = null;
let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let writing: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();
const SAVE_EVERY = 1200;
const LOCK = `lm-move:${shopProfile.shopId}`;

const tell = () => listeners.forEach((l) => l());
const write = () => { if (timer) { clearTimeout(timer); timer = null; } const now = current; writing = writing.then(() => (now ? saveMove(now) : undefined)); return writing; };
const later = () => { timer ??= setTimeout(() => { timer = null; void write(); }, SAVE_EVERY); };

export const getMove = () => current;
export const useMove = (): MoveRecord | null => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getMove, getMove);

/** The move kept in this browser, or a new one. */
export function openMove(): Promise<MoveRecord> {
  if (current) return Promise.resolve(current);
  return (loading ??= loadMove().then((kept) => { current ??= kept ?? newMove(); loading = null; tell(); return current; }));
}

/** Changes the move from the page: told at once, saved a moment later (or now, for a step that matters). */
export function changeMove(patch: Partial<MoveRecord>, now = false): void {
  if (!current) return;
  current = { ...current, ...patch };
  tell();
  if (now) void write(); else later();
}

export async function startAgain(over: Partial<MoveRecord> = {}): Promise<void> {
  if (running) return;
  if (timer) { clearTimeout(timer); timer = null; }
  await writing;
  await forgetMove();
  current = newMove(over);
  tell();
}

const online = () => new Promise<void>((yes) => {
  if (typeof navigator === "undefined" || navigator.onLine !== false) return yes();
  window.addEventListener("online", () => yes(), { once: true });
});

/** One tab does the work; another one that is open only shows how far it is. */
async function alone(work: () => Promise<void>): Promise<void> {
  if (running) return;
  running = true;
  try {
    const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
    if (!locks) { await work(); return; }
    const got = await locks.request(LOCK, { ifAvailable: true }, async (lock) => { if (!lock) return false; await work(); return true; });
    if (!got) await watchOther();
  } finally { running = false; tell(); }
}

async function watchOther(): Promise<void> {
  for (;;) {
    await new Promise((r) => setTimeout(r, 2000));
    const kept = await loadMove();
    if (!kept) return;
    current = kept;
    tell();
    if (kept.stage !== "running" && kept.stage !== "undoing") return;
    // The other tab was closed before it finished: this one carries on.
    if (await navigator.locks.request(LOCK, { ifAvailable: true }, async (lock) => { if (!lock) return false; await carryOn(); return true; })) return;
  }
}

const carryOn = () => (current?.stage === "undoing" ? undo() : bring());

async function bring(): Promise<void> {
  const move = current!;
  for (const part of partsOf(move)) {
    if (current!.parts[part]?.state === "done") continue;
    await online();
    const mark = (over: Partial<NonNullable<MoveRecord["parts"][typeof part]>>) => {
      const was = current!.parts[part] ?? { state: "doing" as const, done: 0, of: 0 };
      current = { ...current!, made: move.made, rates: move.rates, parts: { ...current!.parts, [part]: { ...was, ...over } } };
      tell(); later();
    };
    mark({ state: "doing", error: undefined });
    try {
      await RUN_PART[part]({
        move, progress: (done, of) => mark({ done, of }), save: write,
        note: (words) => { if (!current!.kept.includes(words)) { current = { ...current!, kept: [...current!.kept, words] }; tell(); } },
      });
      mark({ state: "done" });
    } catch (err) {
      mark({ state: "failed", error: err instanceof Error && /[.]$/.test(err.message) ? err.message : friendlyError(err, "bring this over") });
    }
    await write();
  }
  const { made } = current!;
  await adminApi.recordAuditLog("catalog", `Brought the old shop over: ${made.products.filter((p) => !p.failed).length} products, ${made.collections.length} collections, ${made.pages.length} pages, ${made.notes.length} customers, ${made.orders} past orders`).catch(() => {});
  current = { ...current!, stage: "done" };
  void tickSteps(current);
  await write();
  tell();
}

async function undo(): Promise<void> {
  try {
    const kept = await takeBack(current!, () => {});
    current = { ...current!, stage: "undone", kept, parts: {} };
  } catch (err) {
    current = { ...current!, stage: "done", kept: [friendlyError(err, "take it all back"), ...current!.kept] };
    undoFailed = true;
  }
  await write();
  tell();
}
let undoFailed = false;
/** True when the last take-back stopped half way: pressing it again finishes the rest. */
export const takeBackFailed = () => undoFailed;

/** Brings everything ticked over; pressed again after something failed, only what is left. */
export function startMove(): Promise<void> {
  if (!current || running) return Promise.resolve();
  const parts = Object.fromEntries(Object.entries(current.parts).filter(([, p]) => p?.state === "done"));
  // Old links are worked out from everything that is here, so they are always looked at again.
  delete parts.links;
  if (!parts.products) delete parts.collections;
  current = { ...current, stage: "running", parts, kept: [] };
  tell(); void write();
  return alone(bring);
}

export function startTakeBack(): Promise<void> {
  if (!current || running) return Promise.resolve();
  undoFailed = false;
  current = { ...current, stage: "undoing" };
  tell(); void write();
  return alone(undo);
}

/** Picks a move up where it stopped when the page closed. Quietly does nothing when there is none. */
export async function resumeMove(): Promise<void> {
  const move = await openMove();
  if (!running && (move.stage === "running" || move.stage === "undoing")) await alone(carryOn);
}
