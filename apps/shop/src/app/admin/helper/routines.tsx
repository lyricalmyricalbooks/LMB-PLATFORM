import { useEffect, useState } from "react";
import { Dialog } from "../riso/components";
import { shopActionsApi, type HelperRoutinePreview, type HelperRoutines } from "../shopHelper";
import "./activity.css";

// What the helper may do while the owner is away (shop helper plan, step 8). The server decides what a job may do.

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");

export function WhileAway({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, setState] = useState<HelperRoutines | null>(null);
  const [pauseDate, setPauseDate] = useState("");
  const [preview, setPreview] = useState<HelperRoutinePreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let current = true;
    setError(""); setState(null); setPreview(null);
    shopActionsApi.call({ op: "routines" }).then((r) => {
      if (!current) return;
      const next = r.routines || null;
      setState(next);
      setPauseDate(next?.pausedUntil || r.pausedUntil || "");
    }, (e) => { if (current) setError(messageOf(e)); });
    return () => { current = false; };
  }, [open, attempt]);

  const save = async (change: { levels?: Record<string, string>; email?: boolean; pausedUntil?: string | null }) => {
    setBusy(true); setError("");
    try {
      const r = await shopActionsApi.call({ op: "routineSet", ...change });
      if (r.routines) {
        setState(r.routines);
        setPauseDate(r.routines.pausedUntil || r.pausedUntil || "");
      }
    } catch (e) { setError(messageOf(e)); }
    setBusy(false);
  };

  const runPreview = async () => {
    setPreviewing(true); setError("");
    try {
      const r = await shopActionsApi.call({ op: "routinePreview" });
      setPreview({
        pausedUntil: r.pausedUntil || "",
        wouldDo: r.wouldDo || [],
        wouldAsk: r.wouldAsk || [],
        budgetLeft: typeof r.budgetLeft === "number" ? r.budgetLeft : 20,
      });
    } catch (e) { setError(messageOf(e)); }
    setPreviewing(false);
  };

  return (
    <Dialog open={open} onClose={onClose} title="While you're away" description="Once a day I look at your shop. You choose how far I go.">
      {error && <p className="rp-ask-error" role="alert">{error} {!state && <button type="button" className="rp-link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>}</p>}
      {!state && !error && <p className="rp-hint" role="status">Loading…</p>}
      {state && <>
        {state.lastRun && (
          <p className="rp-hint">Last check on {state.lastRun.day}: {state.lastRun.done || 0} {state.lastRun.done === 1 ? "change" : "changes"} made, {state.lastRun.waiting || 0} waiting.</p>
        )}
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
              {job.lastRun && <span className="rp-hint">Last time ({job.lastRun.day}): {job.lastRun.status}{job.lastRun.summary ? ` — ${job.lastRun.summary}` : ""}.</span>}
            </li>
          ))}
        </ul>
        <div className="ha-pause">
          <label htmlFor="hp-away-pause">Pause all routines until</label>
          <div className="ha-pause-row">
            <input id="hp-away-pause" type="date" className="rp-input ha-move-date" value={pauseDate} disabled={busy} onChange={(e) => setPauseDate(e.target.value)} />
            <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy || !pauseDate} onClick={() => void save({ pausedUntil: pauseDate })}>Save pause</button>
            {state.pausedUntil && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy} onClick={() => void save({ pausedUntil: "" })}>Resume now</button>}
          </div>
          {state.pausedUntil && <span className="rp-hint" role="status">Paused until {state.pausedUntil}.</span>}
        </div>
        <label className="hp-away-email">
          <input type="checkbox" checked={state.email} disabled={busy} onChange={(e) => void save({ email: e.target.checked })} />
          <span>Email me when something is waiting</span>
        </label>
        <div className="ha-pause-row">
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={previewing} onClick={() => void runPreview()}>{previewing ? "Checking…" : "See what it would do today"}</button>
        </div>
        {preview && (
          <div className="ha-preview" role="status">
            <p className="rp-hint"><strong>Nothing was changed.</strong> {preview.pausedUntil ? `Paused until ${preview.pausedUntil}. ` : ""}{preview.budgetLeft} of 20 automatic changes left today.</p>
            <div>
              <h4>Would do automatically ({preview.wouldDo.length})</h4>
              {preview.wouldDo.length ? <ul>{preview.wouldDo.map((w) => <li key={w.id}>{w.summary || w.title}</li>)}</ul> : <p className="rp-hint">Nothing automatic today.</p>}
            </div>
            <div>
              <h4>Would ask you first ({preview.wouldAsk.length})</h4>
              {preview.wouldAsk.length ? <ul>{preview.wouldAsk.map((w) => <li key={w.id}>{w.title}</li>)}</ul> : <p className="rp-hint">Nothing waiting to ask.</p>}
            </div>
          </div>
        )}
        <p className="rp-hint">I make at most 20 changes a day on my own, email you what I did, and every one can be undone.</p>
      </>}
    </Dialog>
  );
}
