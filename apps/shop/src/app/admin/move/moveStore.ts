// Where a move is kept while it runs: this browser's own database, because the old shop's files can be far bigger than
// localStorage holds. What was found and dropped in is written once; how far it got is written often, so it is kept
// apart from it. A browser that keeps nothing (private windows) still moves; it just can't carry on after closing.
import { shopProfile } from "../../../lib/shopProfile";
import type { Found, MoveRecord } from "./moveTypes";
import type { MoveFile } from "./sortFiles";

const DB = `lm-move-${shopProfile.shopId}`, STORE = "move";
/** Set while a move is running or being taken back, so the admin knows to carry on without opening the database. */
export const RUNNING_FLAG = `lm:move-running:${shopProfile.shopId}`;

type Inputs = { found: Found | null; files: MoveFile[] };
let memory: { inputs: Inputs; state: Omit<MoveRecord, "found" | "files"> } | null = null;
let written: Inputs | null = null;

const open = () => new Promise<IDBDatabase>((yes, no) => {
  if (typeof indexedDB === "undefined") return no(new Error("no database"));
  const ask = indexedDB.open(DB, 1);
  ask.onupgradeneeded = () => { ask.result.createObjectStore(STORE); };
  ask.onsuccess = () => yes(ask.result);
  ask.onerror = () => no(ask.error);
});

async function use<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try {
    return await new Promise<T | undefined>((yes, no) => {
      const tx = db.transaction(STORE, mode);
      const ask = work(tx.objectStore(STORE));
      tx.oncomplete = () => yes(ask ? ask.result : undefined);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}

export async function loadMove(): Promise<MoveRecord | null> {
  try {
    const [inputs, state] = [await use<Inputs>("readonly", (s) => s.get("inputs")), await use<any>("readonly", (s) => s.get("state"))];
    if (!state || state.v !== 1) return null;
    written = inputs ? { found: inputs.found, files: inputs.files } : null;
    return { ...state, found: inputs?.found ?? null, files: inputs?.files ?? [] };
  } catch {
    return memory ? { ...memory.state, ...memory.inputs } : null;
  }
}

export async function saveMove(record: MoveRecord): Promise<void> {
  const { found, files, ...state } = record;
  memory = { inputs: { found, files }, state };
  flag(record.stage === "running" || record.stage === "undoing");
  try {
    const same = written && written.found === found && written.files === files;
    await use("readwrite", (s) => { if (!same) s.put({ found, files }, "inputs"); s.put(state, "state"); });
    written = { found, files };
  } catch { /* kept in memory: the move goes on, it only can't carry on after closing */ }
}

export async function forgetMove(): Promise<void> {
  memory = null; written = null;
  flag(false);
  try { await use("readwrite", (s) => { s.clear(); }); } catch { /* nothing was kept */ }
}

function flag(on: boolean) {
  try { if (on) localStorage.setItem(RUNNING_FLAG, "1"); else localStorage.removeItem(RUNNING_FLAG); } catch { /* no storage */ }
}
