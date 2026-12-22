import { useEffect, useState, type FormEvent } from "react";
import { Dialog, StatusBadge } from "../riso/components";
import { shopActionsApi, useAiWriter, type HelperChange, type HelperLine } from "../shopHelper";
import { runsOnColophon } from "../../../lib/shopProfile";
import { money } from "./OverviewParts";
import "./askHelper.css";

// Home › Ask for something (shop helper plan, step 3): the owner types what they want, sees each value as it is and as
// it would be, and says yes or not now. Every change made here can be undone. Shown only on a Colophon shop whose
// helper is switched on. Nothing in this file changes the shop: the server does, and only what it showed.

const EXAMPLES = ["Put one product on sale for 20% this weekend", "Make a code for 10% off until Friday", "Change the price of a product"];

const PRICES = ["retailPrice", "price", "salePrice"];
/** "2026-12-27" as "27 Dec", read as a plain calendar day. */
const dayText = (value: string) => {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return day ? new Date(+day[1], +day[2] - 1, +day[3]).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : value;
};
function valueText(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return field.startsWith("sale") ? "None" : "Empty";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (PRICES.includes(field)) return money(Number(value));
  return /At$|Date$/.test(field) ? dayText(String(value)) : String(value);
}
const LONG = ["description", "metaDescription"];

/** What a new draft or code will hold, as label and value. */
function madeRows(make: NonNullable<HelperChange["make"]>): [string, string][] {
  const d = make.data;
  if (make.type === "product") {
    return [["Name", d.title], ["Price", money(d.retailPrice)], ["Stock", String(d.stockLevel)], ...(d.description ? [["Description", d.description] as [string, string]] : []), ["Shown in your shop", "Not until you publish it"]];
  }
  return [["Code", d.code], ["Takes off", d.type === "percentage" ? `${d.value}%` : money(d.value)], ["Starts", d.startDate ? dayText(d.startDate) : "Right away"], ["Ends", d.expiryDate ? dayText(d.expiryDate) : "No end date"], ...(d.usageLimit ? [["Uses", `${d.usageLimit} in all`] as [string, string]] : [])];
}

const byProduct = (lines: HelperLine[]) => {
  const groups = new Map<string, HelperLine[]>();
  for (const line of lines) groups.set(line.product, [...(groups.get(line.product) || []), line]);
  return [...groups];
};

function PlanLines({ change }: { change: HelperChange }) {
  if (change.make) {
    return (
      <dl className="rp-ask-made">
        {madeRows(change.make).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    );
  }
  return (
    <ul className="rp-ask-products">
      {byProduct(change.changes).map(([product, lines]) => (
        <li key={product}>
          <strong>{product}</strong>
          <ul>
            {lines.map((line) => (
              <li key={`${line.variantId}-${line.field}`} data-long={LONG.includes(line.field) || undefined}>
                <span className="rp-ask-label">{line.label}</span>
                <span className="rp-ask-from"><span className="rp-sr-only">was </span>{valueText(line.field, line.from)}</span>
                <span className="rp-ask-arrow" aria-hidden>→</span>
                <span className="rp-ask-to"><span className="rp-sr-only">becomes </span>{valueText(line.field, line.to)}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function Skipped({ change }: { change: HelperChange }) {
  if (!change.skipped.length) return null;
  return (
    <ul className="rp-ask-skipped">
      {change.skipped.map((s, i) => <li key={i}>Left as it is: {s.product}, {s.label.toLowerCase()}. {s.reason}</li>)}
    </ul>
  );
}

const STATUS_WORDS: Record<HelperChange["status"], string> = { proposed: "Waiting for your yes", done: "Done", partly: "Partly done", undone: "Undone", dismissed: "Not done" };
const messageOf = (error: unknown) => (error instanceof Error ? error.message : "That didn't work. Try again in a minute.");

export function PastChanges({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [changes, setChanges] = useState<HelperChange[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [attempt, setAttempt] = useState(0);
  // Read afresh each time the list is opened, so a change made a moment ago is in it.
  useEffect(() => {
    if (!open) return;
    let current = true;
    setError(""); setChanges(null);
    shopActionsApi.call({ op: "list" }).then(
      (r) => { if (current) setChanges((r.changes || []).filter((c) => c.status !== "proposed")); },
      (e) => { if (current) setError(messageOf(e)); },
    );
    return () => { current = false; };
  }, [open, attempt]);
  const undo = async (id: string) => {
    setBusy(id); setError("");
    try {
      const { change } = await shopActionsApi.call({ op: "undo", id });
      if (change) setChanges((list) => (list || []).map((c) => (c.id === id ? change : c)));
    } catch (e) { setError(messageOf(e)); }
    setBusy("");
  };
  return (
    <Dialog open={open} onClose={onClose} title="Past changes" description="What the helper has changed, newest first.">
      {error && <p className="rp-ask-error" role="alert">{error} {!changes && <button type="button" className="rp-home-link" onClick={() => setAttempt((n) => n + 1)}>Try again</button>}</p>}
      {!changes && !error && <p className="rp-hint" role="status">Loading…</p>}
      {changes && !changes.length && <p className="rp-hint">Nothing yet. Changes you say yes to are listed here.</p>}
      <ul className="rp-ask-past">
        {(changes || []).map((c) => (
          <li key={c.id}>
            <div>
              <strong>{c.summary}</strong>
              <span className="rp-hint">{new Date(c.appliedAt || c.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
              <Skipped change={c} />
            </div>
            <StatusBadge tone={c.status === "done" ? "success" : c.status === "partly" ? "warning" : "neutral"}>{STATUS_WORDS[c.status]}</StatusBadge>
            {(c.status === "done" || c.status === "partly") && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy === c.id} onClick={() => undo(c.id)}>{busy === c.id ? "Undoing…" : "Undo"}</button>}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function AskBox() {
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState<"" | "asking" | "applying" | "undoing">("");
  const [change, setChange] = useState<HelperChange | null>(null);
  const [say, setSay] = useState("");
  const [error, setError] = useState("");
  const [past, setPast] = useState(false);

  const run = async (kind: "asking" | "applying" | "undoing", body: Parameters<typeof shopActionsApi.call>[0]) => {
    setBusy(kind); setError("");
    try {
      const reply = await shopActionsApi.call(body);
      setChange(reply.change || null);
      setSay(reply.say || "");
    } catch (e) { setError(messageOf(e)); }
    setBusy("");
  };
  const ask = (event: FormEvent) => {
    event.preventDefault();
    if (words.trim() && !busy) { setChange(null); setSay(""); void run("asking", { op: "ask", words: words.trim() }); }
  };
  const notNow = () => { const id = change!.id; setChange(null); setSay(""); shopActionsApi.call({ op: "dismiss", id }).catch(() => {}); };
  const made = change && (change.status === "done" || change.status === "partly");

  return (
    <section className="rp-home-card rp-ask" aria-labelledby="home-ask">
      <div className="rp-home-card-head">
        <div>
          <h3 className="rp-home-h3" id="home-ask">Ask for something</h3>
          <p className="rp-hint">You see every change before it happens.</p>
        </div>
        <button type="button" className="rp-home-link" onClick={() => setPast(true)}>Past changes</button>
      </div>
      <form className="rp-ask-form" onSubmit={ask}>
        <input className="rp-input" value={words} maxLength={600} aria-label="What should change?" placeholder="What should change?" onChange={(e) => setWords(e.target.value)} />
        <button type="submit" className="rp-btn rp-btn-primary" disabled={!words.trim() || !!busy}>Ask</button>
      </form>
      {!change && !say && !error && !busy && (
        <ul className="rp-ask-examples" aria-label="Examples">
          {EXAMPLES.map((example) => <li key={example}><button type="button" onClick={() => setWords(example)}>{example}</button></li>)}
        </ul>
      )}
      <div aria-live="polite">
        {busy === "asking" && <p className="rp-ask-wait"><span className="rp-spinner" aria-hidden /> Working it out…</p>}
        {error && <p className="rp-ask-error" role="alert">{error}</p>}
        {say && <p className="rp-ask-say">{say}</p>}
        {change && (
          <div className="rp-ask-plan" data-status={change.status}>
            <p className="rp-ask-summary">{made ? "Done: " : change.status === "undone" ? "Put back: " : ""}{change.summary}</p>
            {change.status === "proposed" && <PlanLines change={change} />}
            <Skipped change={change} />
            <div className="rp-ask-acts">
              {change.status === "proposed" && <>
                <button type="button" className="rp-btn rp-btn-primary" disabled={!!busy} onClick={() => run("applying", { op: "apply", id: change.id })}>{busy === "applying" ? "Making the change…" : "Yes, do it"}</button>
                <button type="button" className="rp-btn rp-btn-secondary" disabled={!!busy} onClick={notNow}>Not now</button>
              </>}
              {made && <button type="button" className="rp-btn rp-btn-secondary" disabled={!!busy} onClick={() => run("undoing", { op: "undo", id: change.id })}>{busy === "undoing" ? "Undoing…" : "Undo"}</button>}
            </div>
          </div>
        )}
      </div>
      <PastChanges open={past} onClose={() => setPast(false)} />
    </section>
  );
}

export function AskHelper() {
  const on = useAiWriter();
  return runsOnColophon() && on ? <AskBox /> : null;
}
