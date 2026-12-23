import { useEffect, useState } from "react";
import { auth } from "../../../lib/firebase";
import { Dialog, EmptyState, StatusBadge } from "../riso/components";
import { shopActionsApi, type HelperActivity } from "../shopHelper";
import { PlanLines, Skipped, dayText } from "./changes";
import "./activity.css";

// Everything the helper was asked to change (functions/shopActivity.js): the words, who said yes, which AI read it,
// and an Undo. Opening a line shows each value as it was and as it became.

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");
const when = (at: string) => new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const who = (email: string) => (email && email === auth.currentUser?.email ? "you" : email);

const WORDS: Record<HelperActivity["status"], [string, "success" | "warning" | "neutral"]> = {
  proposed: ["Waiting for a yes", "warning"], running: ["Under way", "success"], done: ["Done", "success"], partly: ["Partly done", "warning"],
  stopped: ["Stopped", "neutral"], undone: ["Undone", "neutral"], dismissed: ["Turned down", "neutral"], expired: ["Not answered", "neutral"], replaced: ["Replaced by a newer one", "neutral"],
  started: ["Started, check it on its page", "warning"], failed: ["Didn’t go through", "warning"],
};
const AI: [string, string][] = [["deepseek", "DeepSeek"], ["gemini", "Gemini"]];
const aiName = (model: string) => AI.find(([part]) => model.includes(part))?.[1] || model;

/** What happened to it, in order. */
export function story(item: HelperActivity): [string, string][] {
  const by = (name: string, at: string) => [who(name), when(at)].filter(Boolean).join(", ");
  return [
    [item.outside ? "Prepared by" : "Asked", by(item.by, item.createdAt)],
    ...(item.model ? [["Read by", item.secondOpinion ? `${aiName(item.model)}, as a second opinion` : aiName(item.model)] as [string, string]] : []),
    ...(item.approvedAt ? [["Said yes", by(item.approvedBy, item.approvedAt)] as [string, string]] : []),
    ...(item.undoneAt ? [["Undone", by(item.undoneBy, item.undoneAt)] as [string, string]] : []),
  ];
}

const canUndo = (item: HelperActivity) => (item.type === "change" ? !item.final && (item.status === "done" || item.status === "partly")
  : ["running", "stopped", "done"].includes(item.status) && item.steps.some((s) => s.status === "done"));

const answered = (item: HelperActivity, over: object) => ({ ...item, ...over }) as HelperActivity;

export function Activity({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<HelperActivity[] | null>(null);
  const [more, setMore] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [attempt, setAttempt] = useState(0);
  // Read afresh each time it is opened, so a change made a moment ago is in it.
  useEffect(() => {
    if (!open) return;
    let current = true;
    setError(""); setItems(null);
    shopActionsApi.call({ op: "activity" }).then(
      (r) => { if (current) { setItems(r.activity || []); setMore(r.more || ""); } },
      (e) => { if (current) setError(messageOf(e)); },
    );
    return () => { current = false; };
  }, [open, attempt]);
  const older = async () => {
    setBusy("older"); setError("");
    try { const r = await shopActionsApi.call({ op: "activity", before: more }); setItems((list) => [...(list || []), ...(r.activity || [])]); setMore(r.more || ""); }
    catch (e) { setError(messageOf(e)); }
    setBusy("");
  };
  /** The yes or no to a change that waits here: another person's ask, or one from the owner's own AI. */
  const answer = async (item: HelperActivity, yes: boolean) => {
    setBusy(`${item.id}${yes ? "-yes" : "-no"}`); setError("");
    try {
      const { change, job } = await shopActionsApi.call({ op: item.type === "job" ? (yes ? "jobApply" : "jobDismiss") : yes ? "apply" : "dismiss", id: item.id });
      const now = yes ? { approvedAt: new Date().toISOString(), approvedBy: auth.currentUser?.email || "" } : {};
      const over = job ? { status: job.status, steps: job.steps } : change ? { status: change.status, skipped: change.skipped } : {};
      setItems((list) => (list || []).map((i) => (i.id === item.id ? answered(i, over.status === "proposed" ? over : { ...now, ...over }) : i)));
    } catch (e) { setError(messageOf(e)); }
    setBusy("");
  };
  const undo = async (item: HelperActivity) => {
    setBusy(item.id); setError("");
    try {
      const { change, job } = await shopActionsApi.call({ op: item.type === "job" ? "jobUndo" : "undo", id: item.id });
      const now = { undoneAt: new Date().toISOString(), undoneBy: auth.currentUser?.email || "" };
      setItems((list) => (list || []).map((i) => {
        if (i.id !== item.id) return i;
        if (i.type === "job") return job ? { ...i, ...now, status: job.status, steps: job.steps } : i;
        return change ? { ...i, ...now, status: change.status, skipped: change.skipped } : i;
      }));
    } catch (e) { setError(messageOf(e)); }
    setBusy("");
  };
  return (
    <Dialog open={open} onClose={onClose} size="lg" title="Activity" description="Everything the helper was asked to change, newest first.">
      {error && <p className="rp-ask-error" role="alert">{error} {!items && <button type="button" className="rp-link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>}</p>}
      {!items && !error && <p className="rp-hint" role="status">Loading…</p>}
      {items && !items.length && !more && <EmptyState inline title="Nothing yet" description="When you ask for a change in the chat, it's kept here with an Undo." />}
      <ul className="ha-list">
        {(items || []).map((item) => {
          const [word, tone] = WORDS[item.status];
          return (
            <li key={item.id}>
              <details open={item.status === "proposed" || undefined}>
                <summary>
                  <span className="ha-what">
                    <strong>{item.summary}</strong>
                    {item.asked && <q>{item.asked}</q>}
                  </span>
                  <span className="ha-state"><StatusBadge tone={tone}>{word}</StatusBadge><time dateTime={item.createdAt}>{when(item.createdAt)}</time></span>
                </summary>
                <div className="ha-more">
                  <ul className="ha-story">{story(item).map(([label, value]) => <li key={label}><span>{label}</span> <span>{value}</span></li>)}</ul>
                  {item.type === "change" ? <><PlanLines change={item} /><Skipped change={item} /></>
                    : <ol className="ha-steps">{item.steps.map((s, i) => <li key={i}><b>{dayText(s.on)}</b><PlanLines change={s} />{s.note && <p className="rp-hint">{s.note}</p>}</li>)}</ol>}
                </div>
              </details>
              {item.status === "proposed" && (item.needsOwner ? <p className="ha-answer rp-hint">Only the owner can say yes.</p> : (
                <div className="ha-answer">
                  <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={!!busy} aria-label={`Yes, do it: ${item.summary}`} onClick={() => void answer(item, true)}>{busy === `${item.id}-yes` ? "Working…" : "Yes, do it"}</button>
                  <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} aria-label={`Not now: ${item.summary}`} onClick={() => void answer(item, false)}>Not now</button>
                </div>
              ))}
              {canUndo(item) && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} aria-label={`Undo: ${item.summary}`} onClick={() => void undo(item)}>{busy === item.id ? "Undoing…" : "Undo"}</button>}
            </li>
          );
        })}
      </ul>
      {items && more && <button type="button" className="rp-btn rp-btn-secondary ha-older" disabled={!!busy} onClick={() => void older()}>{busy === "older" ? "Loading…" : "Show older"}</button>}
    </Dialog>
  );
}
