import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "../riso/components";
import { shopActionsApi, type HelperRule } from "../shopHelper";

// What the helper was asked to remember (shop helper plan, step 7): read it, clear it, or add something in your words.

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");

export function Remembered({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [rules, setRules] = useState<HelperRule[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [words, setWords] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setError(""); setRules(null);
    shopActionsApi.call({ op: "rules" }).then((r) => { if (current) setRules(r.rules || []); }, (e) => { if (current) setError(messageOf(e)); });
    return () => { current = false; };
  }, [open, attempt]);
  const send = async (key: string, body: Parameters<typeof shopActionsApi.call>[0]) => {
    setBusy(key); setError("");
    try { const r = await shopActionsApi.call(body); setRules(r.rules || []); if (key === "add") setWords(""); }
    catch (e) { setError(messageOf(e)); }
    setBusy("");
  };
  const add = (e: FormEvent) => { e.preventDefault(); if (words.trim() && !busy) void send("add", { op: "ruleAdd", rules: [{ kind: "note", text: words }] }); };
  return (
    <Dialog open={open} onClose={onClose} title="What I remember" description="How you like things. I follow these until you clear them.">
      {error && <p className="rp-ask-error" role="alert">{error} {!rules && <button type="button" className="rp-link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>}</p>}
      {!rules && !error && <p className="rp-hint" role="status">Loading…</p>}
      {rules && !rules.length && <p className="rp-hint">Nothing yet. Tell me in the chat, like “never put the gift set on sale”, or add it below.</p>}
      <ul className="rp-ask-past">
        {(rules || []).map((r) => (
          <li key={r.id}>
            <div><strong>{r.text}</strong></div>
            <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} aria-label={`Forget: ${r.text}`} onClick={() => void send(r.id!, { op: "ruleRemove", id: r.id! })}>{busy === r.id ? "Forgetting…" : "Forget"}</button>
          </li>
        ))}
      </ul>
      <form className="hp-remember" onSubmit={add}>
        <input className="rp-input" value={words} maxLength={200} onChange={(e) => setWords(e.target.value)} placeholder="Something to remember" aria-label="Something to remember" />
        <button type="submit" className="rp-btn rp-btn-primary rp-btn-sm" disabled={!words.trim() || !!busy}>{busy === "add" ? "Adding…" : "Add"}</button>
      </form>
    </Dialog>
  );
}
