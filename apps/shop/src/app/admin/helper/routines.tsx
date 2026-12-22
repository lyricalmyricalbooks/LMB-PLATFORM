import { useEffect, useState } from "react";
import { Dialog } from "../riso/components";
import { shopActionsApi, type HelperRoutines } from "../shopHelper";

// What the helper may do while the owner is away (shop helper plan, step 8). The server decides what a job may do.

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");

export function WhileAway({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, setState] = useState<HelperRoutines | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setError(""); setState(null);
    shopActionsApi.call({ op: "routines" }).then((r) => { if (current) setState(r.routines || null); }, (e) => { if (current) setError(messageOf(e)); });
    return () => { current = false; };
  }, [open, attempt]);
  const save = async (change: { levels?: Record<string, string>; email?: boolean }) => {
    setBusy(true); setError("");
    try { const r = await shopActionsApi.call({ op: "routineSet", ...change }); if (r.routines) setState(r.routines); }
    catch (e) { setError(messageOf(e)); }
    setBusy(false);
  };
  return (
    <Dialog open={open} onClose={onClose} title="While you're away" description="Once a day I look at your shop. You choose how far I go.">
      {error && <p className="rp-ask-error" role="alert">{error} {!state && <button type="button" className="rp-link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>}</p>}
      {!state && !error && <p className="rp-hint" role="status">Loading…</p>}
      {state && <>
        <ul className="hp-away">
          {state.jobs.map((job) => (
            <li key={job.id}>
              <label htmlFor={`hp-away-${job.id}`}>{job.title}</label>
              <select id={`hp-away-${job.id}`} className="rp-input" value={job.level} disabled={busy} onChange={(e) => void save({ levels: { [job.id]: e.target.value } })}>
                <option value="tell">Only tell me</option>
                <option value="ask">Ask me first</option>
                <option value="do" disabled={!job.mayDo}>Do it and tell me</option>
              </select>
              {!job.mayDo && <span className="rp-hint">“Do it and tell me” opens after you say yes {job.needed} times. {job.yeses} so far.</span>}
            </li>
          ))}
        </ul>
        <label className="hp-away-email">
          <input type="checkbox" checked={state.email} disabled={busy} onChange={(e) => void save({ email: e.target.checked })} />
          <span>Email me when something is waiting</span>
        </label>
        <p className="rp-hint">I make at most 20 changes a day on my own, email you what I did, and every one can be undone.</p>
      </>}
    </Dialog>
  );
}
