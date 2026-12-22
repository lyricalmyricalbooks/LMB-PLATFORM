// Customers › Newsletter › Write a newsletter › Draft with AI: a few notes in, a subject and message out. The words go
// into the ordinary boxes for the owner to check; nothing is sent and no customer's details leave the shop.
import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { askAi } from "./aiWriter";
import { useAiWriter } from "./shopHelper";
import { GhostButton, PrimaryButton, SecondaryButton, TextArea } from "./riso/components";
import "./newsletterAiDraft.css";

export type DraftWords = { subject: string; body: string };
const NOTES_MAX = 800;

export function NewsletterAiDraft({ words, onWords, locked = false }: {
  /** What the boxes hold now, so Undo can put it back. */ words: DraftWords;
  onWords: (next: DraftWords) => void;
  /** A test or a send is under way. */ locked?: boolean;
}) {
  const aiOn = useAiWriter();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drafted, setDrafted] = useState<{ before: DraftWords; after: DraftWords } | null>(null);
  const latest = useRef(words); latest.current = words;
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  if (!aiOn) return null;

  const same = (a: DraftWords, b: DraftWords) => a.subject === b.subject && a.body === b.body;
  const write = async () => {
    if (busy || !notes.trim()) return;
    const before = { subject: words.subject, body: words.body };
    setBusy(true); setError("");
    try {
      const out = await askAi("newsletterDraft", { brief: notes.trim() });
      if (!live.current) return;
      if (!same(latest.current, before)) { setError("You changed the newsletter while the AI was writing, so its draft was left out."); return; }
      const after = { subject: String(out.subject || ""), body: String(out.body || "") };
      onWords(after);
      setDrafted({ before, after });
      setOpen(false);
    } catch (failure) {
      if (live.current) setError(failure instanceof Error ? failure.message : "The AI couldn't write this. Try again.");
    } finally { if (live.current) setBusy(false); }
  };

  if (!open) {
    return (
      <div className="nl-ai-row">
        <SecondaryButton size="sm" icon={<Sparkles size={14} aria-hidden />} disabled={locked} onClick={() => { setOpen(true); setError(""); }}>
          {drafted ? "Draft again" : "Draft with AI"}
        </SecondaryButton>
        {drafted
          ? <span className="rp-hint" role="status">Check every fact before you send.
            {same(words, drafted.after) && <> <button type="button" className="nl-ai-undo" onClick={() => { onWords(drafted.before); setDrafted(null); }}>Undo the draft</button></>}</span>
          : <span className="rp-hint">Give it a few notes and it writes the first version.</span>}
      </div>
    );
  }
  return (
    <form className="nl-ai-panel" aria-label="Draft with AI" onSubmit={(e) => { e.preventDefault(); void write(); }}>
      <TextArea label="What's the news?" rows={3} maxLength={NOTES_MAX} value={notes} disabled={busy} autoFocus
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Winter hours start Monday, 10 to 4. New mugs from Ana. Late opening on the 18th until 8."
        hint={words.subject.trim() || words.body.trim() ? "Only these notes are sent. The draft replaces the words below, and you can undo it." : "Only these notes are sent, never your customers' details."}
        error={error || undefined} />
      <div className="nl-ai-row">
        <PrimaryButton size="sm" type="submit" busy={busy} disabled={!notes.trim() || locked}>{busy ? "Writing…" : "Write it"}</PrimaryButton>
        <GhostButton size="sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</GhostButton>
      </div>
    </form>
  );
}
