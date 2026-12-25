// The private note, tags and phone on a customer's page. They save by themselves a moment after typing stops, and when
// the page is left, so there is no button to forget. Nothing is saved before the stored note has been read: that would
// replace it with blanks.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { parseTags } from "../customerInsights";
import { TextArea, TextField } from "../riso/components";
import { useShopWords } from "../shopWords";

export type CustomerNote = { note: string; tags: string[]; phone: string };
const same = (a: CustomerNote, b: CustomerNote) => a.note === b.note && a.phone.trim() === b.phone.trim() && a.tags.join("\n") === b.tags.join("\n");
const PAUSE = 900;

export function CustomerNotes({ stored, state, onRetry, onSave, knownTags, services, showPhone, phoneFound }: {
  /** What is saved now; null until it has been read. */
  stored: CustomerNote | null; state: "loading" | "ok" | "failed"; onRetry: () => void;
  onSave: (next: CustomerNote) => Promise<void>;
  knownTags: string[]; services: boolean; showPhone: boolean;
  /** A number from an order or a booking, used until one is typed here. */
  phoneFound: string;
}) {
  const w = useShopWords();
  const [draft, setDraft] = useState<CustomerNote | null>(stored);
  const [adding, setAdding] = useState("");
  const [status, setStatus] = useState<"" | "saving" | "saved" | "failed">("");
  const saved = useRef<CustomerNote | null>(stored);
  const live = useRef({ draft, onSave });
  live.current = { draft, onSave };

  useEffect(() => { if (stored && !saved.current) { saved.current = stored; setDraft(stored); } }, [stored]);
  const save = async (next: CustomerNote) => {
    if (!saved.current || same(next, saved.current)) return;
    const before = saved.current;
    saved.current = next;
    setStatus("saving");
    try { await live.current.onSave(next); setStatus("saved"); }
    catch { if (saved.current === next) saved.current = before; setStatus("failed"); }
  };
  useEffect(() => {
    if (!draft || !saved.current || same(draft, saved.current)) return;
    const t = window.setTimeout(() => void save(draft), PAUSE);
    return () => window.clearTimeout(t);
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps
  // Left before the pause was over: save now.
  useEffect(() => () => {
    const { draft: last, onSave: send } = live.current;
    if (last && saved.current && !same(last, saved.current)) void send(last).catch(() => {});
  }, []);

  if (!draft) {
    return state === "failed"
      ? <p className="cu-soft" role="status">Their note couldn't be read. <button type="button" className="cu-link" onClick={onRetry}>Try again</button></p>
      : <p className="cu-soft" role="status">Reading their note…</p>;
  }
  const set = (patch: Partial<CustomerNote>) => { setStatus(""); setDraft({ ...draft, ...patch }); };
  const addTag = (words: string) => { const tags = parseTags([...draft.tags, words].join(",")); setAdding(""); if (tags.length !== draft.tags.length) set({ tags }); };
  const have = draft.tags.map((t) => t.toLowerCase());
  const ideas = knownTags.filter((t) => !have.includes(t.toLowerCase()) && t.toLowerCase().includes(adding.trim().toLowerCase())).slice(0, 6);
  const onTagKey = (e: KeyboardEvent) => { if ((e.key === "Enter" || e.key === ",") && adding.trim()) { e.preventDefault(); addTag(adding); } };
  return (
    <div className="cu-notes">
      <div className="cu-tags" role="group" aria-label="Tags">
        {draft.tags.map((t) => <span key={t} className="cu-tag">{t}<button type="button" aria-label={`Take the tag ${t} off`} onClick={() => set({ tags: draft.tags.filter((x) => x !== t) })}><X size={13} aria-hidden /></button></span>)}
        {draft.tags.length < 20 && <input aria-label="Add a tag" placeholder={draft.tags.length ? "Add a tag" : services ? "Add a tag, like regular" : "Add a tag, like wholesale"} maxLength={40} value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={onTagKey} onBlur={() => { if (adding.trim()) addTag(adding); }} />}
      </div>
      {ideas.length > 0 && draft.tags.length < 20 && <div className="cu-ideas" role="group" aria-label="Tags you've used before">{ideas.map((t) => <button key={t} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setAdding(""); addTag(t); }}><Plus size={13} aria-hidden />{t}</button>)}</div>}
      <TextArea label={services ? "Private notes" : "Private note"} hideLabel rows={services ? 7 : 5} maxLength={5000} value={draft.note}
        placeholder={services ? "Colour formulas, session notes, what they like. Clients never see it." : w("What they like, how they pay, what you promised. Customers never see it.")}
        onChange={(e) => set({ note: e.target.value })} />
      {showPhone && <TextField label="Phone" type="tel" autoComplete="off" maxLength={40} value={draft.phone} placeholder={phoneFound || undefined} onChange={(e) => set({ phone: e.target.value })} />}
      <p className="cu-soft" role="status">{status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "failed"
        ? <>That didn't save. <button type="button" className="cu-link" onClick={() => void save(draft)}>Try again</button></> : "Only you and your team see this. It saves by itself."}</p>
    </div>
  );
}
