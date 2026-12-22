// A short bring-over window: choose a file, see every line, say yes, and take it back if it was wrong. Used by Move
// your shop for discount codes and blog posts. Nothing is written before the yes; only what this window added is ever
// taken back.
import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Dialog, PrimaryButton, SecondaryButton, StatusBadge } from "./riso/components";
import { readProblem } from "./spreadsheetFile";
import type { Skipped } from "./moveImports";

export interface MoveItem { key: string; title: string; detail: string; save: () => Promise<string> }
export interface MovePreview { items: MoveItem[]; skipped: Skipped[]; problem: string }
interface Kept { file: string; ids: string[] }

const MAX_BYTES = 5 * 1024 * 1024;
const SHOWN = 100;
const storeKey = (id: string) => `colophon-move-undo:${id}`;
const readKept = (id: string): Kept | null => {
  try { const v = JSON.parse(localStorage.getItem(storeKey(id)) || "null"); return Array.isArray(v?.ids) && v.ids.length ? v : null; } catch { return null; }
};
const writeKept = (id: string, v: Kept | null) => {
  try { v ? localStorage.setItem(storeKey(id), JSON.stringify(v)) : localStorage.removeItem(storeKey(id)); } catch { /* no storage: the list is still in its own page */ }
};

export function MoveListDialog({ id, title, description, noun, nouns, accept, read, remove, after, onClose }: {
  id: string; title: string; description: string; noun: string; nouns: string; accept: string;
  read: (file: File) => Promise<MovePreview>;
  remove: (savedId: string) => Promise<void>;
  /** What the owner should know once they're in: drafts to publish, and the like. */
  after: string;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<MovePreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ saved: number; failed: number } | null>(null);
  const [kept, setKept] = useState<Kept | null>(() => readKept(id));
  const [takenBack, setTakenBack] = useState("");
  const count = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? noun : nouns}`;

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(""); setPreview(null); setDone(null); setTakenBack(""); setFileName(file.name);
    if (file.size > MAX_BYTES) { setError("That file is larger than 5 MB. Split it into smaller files."); return; }
    try {
      const next = await read(file);
      if (next.problem) setError(next.problem); else setPreview(next);
    } catch (err) { setError(readProblem(err)); }
  }

  async function run() {
    if (!preview) return;
    setBusy(true);
    const ids: string[] = [];
    let failed = 0;
    for (const item of preview.items) {
      try { ids.push(await item.save()); } catch { failed++; }
    }
    const next = ids.length ? { file: fileName, ids } : kept;
    writeKept(id, next); setKept(next);
    setDone({ saved: ids.length, failed }); setBusy(false);
  }

  async function takeBack() {
    if (!kept) return;
    setBusy(true); setError("");
    const left: string[] = [];
    for (const saved of kept.ids) {
      try { await remove(saved); } catch { left.push(saved); }
    }
    const next = left.length ? { ...kept, ids: left } : null;
    writeKept(id, next); setKept(next); setBusy(false); setPreview(null); setDone(null);
    setTakenBack(`${count(kept.ids.length - left.length)} taken back${left.length ? `; ${count(left.length)} couldn't be. Try again` : ""}.`);
  }

  const items = preview?.items || [];
  return (
    <Dialog open onClose={() => !busy && onClose()} title={title} description={description} size="md"
      footer={<>
        <SecondaryButton disabled={busy} onClick={onClose}>{done ? "Done" : "Cancel"}</SecondaryButton>
        {!done && items.length > 0 && <PrimaryButton busy={busy} onClick={() => void run()}>Yes, bring {count(items.length)} over</PrimaryButton>}
      </>}>
      <div className="rp-stack" style={{ gap: 14 }}>
        <input ref={fileRef} type="file" accept={accept} hidden onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <SecondaryButton icon={<Upload size={16} aria-hidden />} disabled={busy} onClick={() => fileRef.current?.click()}>{fileName ? "Choose another file" : "Choose a file"}</SecondaryButton>
          {fileName && <span className="rp-hint" style={{ overflowWrap: "anywhere" }}>{fileName}</span>}
        </div>
        {error && <p role="alert" style={{ margin: 0, color: "var(--rp-danger)" }}>{error}</p>}
        {takenBack && <p role="status" className="rp-hint" style={{ margin: 0 }}>{takenBack}</p>}
        {done && <p role="status" style={{ margin: 0 }}>{count(done.saved)} came over{done.failed ? `, ${done.failed} didn't: check your connection and run the file again` : ""}. {done.saved > 0 && after}</p>}
        {preview && !done && (
          <>
            <p style={{ margin: 0 }}><StatusBadge tone="info">{count(items.length)} to bring over</StatusBadge>{preview.skipped.length > 0 && <> <StatusBadge>{preview.skipped.length} left out</StatusBadge></>}</p>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", maxHeight: 320, overflowY: "auto" }}>
              {items.slice(0, SHOWN).map((i) => <li key={i.key} style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "8px 0", borderTop: "1px solid var(--rp-border)" }}><strong style={{ overflowWrap: "anywhere" }}>{i.title}</strong><span className="rp-hint" style={{ textAlign: "right" }}>{i.detail}</span></li>)}
              {preview.skipped.slice(0, SHOWN).map((s, n) => <li key={`s${n}`} style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "8px 0", borderTop: "1px solid var(--rp-border)", opacity: 0.75 }}><span style={{ overflowWrap: "anywhere" }}>{s.name}</span><span className="rp-hint" style={{ textAlign: "right" }}>{s.why}</span></li>)}
            </ul>
            {items.length > SHOWN && <p className="rp-hint" style={{ margin: 0 }}>And {(items.length - SHOWN).toLocaleString("en")} more.</p>}
          </>
        )}
        {kept && !preview && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderRadius: "var(--rp-radius-lg, 12px)", background: "var(--rp-surface-2)" }}>
            <span className="rp-hint">Last time: {count(kept.ids.length)} from {kept.file}.</span>
            <SecondaryButton size="sm" busy={busy} onClick={() => void takeBack()}>Take them back</SecondaryButton>
          </div>
        )}
      </div>
    </Dialog>
  );
}
