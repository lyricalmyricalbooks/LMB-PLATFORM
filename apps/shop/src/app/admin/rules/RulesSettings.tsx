// Settings › Rules (#settings/rules): six ready-made "when this happens, do that" rules, each off until it is switched on.
// The tile says the rule in one sentence and how often it runs; Change opens the parts you can set.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { RULE_IDS, type OwnerRules, type RuleId } from "../../../shared/ownerRules";
import { loadOrderBooks, refreshOrdersCache } from "../ordersStore";
import { ErrorState, LoadingState, Toggle } from "../riso/components";
import { friendlyError } from "../settingsLayout";
import { RULE_LOOK } from "./ruleLook";
import { RuleWindow } from "./RuleWindow";
import { rulesApi, type RuleRuns } from "./rulesApi";
import { caughtBy, tileNote, type Caught } from "./rulesView";
import "./rules.css";

export function RulesSettings() {
  const [rules, setRules] = useState<OwnerRules | null>(null);
  const [runs, setRuns] = useState<RuleRuns>({ month: "", counts: {} });
  const [seen, setSeen] = useState<{ orders: any[]; books: any[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<RuleId | null>(null);
  const [saving, setSaving] = useState<RuleId | null>(null);
  const load = () => {
    setFailed(false);
    rulesApi.load().then((page) => { setRules(page.rules); setRuns(page.runs); }, () => setFailed(true));
    // Only for "would have happened": the page works without them.
    Promise.all([refreshOrdersCache({ incremental: true }), loadOrderBooks()]).then(([orders, books]) => setSeen({ orders, books: books || [] }), () => {});
  };
  useEffect(load, []);
  const caught = useMemo(() => {
    if (!rules || !seen) return null;
    return Object.fromEntries(RULE_IDS.map((id) => [id, caughtBy(id, rules, seen.orders, seen.books)])) as Record<RuleId, Caught>;
  }, [rules, seen]);

  if (failed) return <ErrorState title="Rules not loaded" description="Check your connection, then try again." onRetry={load} />;
  if (!rules) return <LoadingState label="Reading your rules…" />;

  const save = async (id: RuleId, next: OwnerRules, done: string) => {
    const before = rules;
    setSaving(id);
    setRules(next);
    try {
      await rulesApi.save(next);
      setOpen(null);
      toast.success(done);
    } catch (error) {
      setRules(before);
      toast.error(`${friendlyError(error, "save the rule")} Nothing was changed.`);
    } finally { setSaving(null); }
  };

  return (
    <>
      <div className="rl-grid">
        {RULE_IDS.map((id) => {
          const { name, tint, When, Do, words } = RULE_LOOK[id], on = rules[id].on;
          return (
            <article key={id} className="rl-tile" data-tint={tint} data-on={on || undefined} aria-labelledby={`rl-${id}`}>
              <div className="rl-flow">
                <span aria-hidden="true"><When size={27} strokeWidth={1.8} /></span><i aria-hidden="true" /><span aria-hidden="true"><Do size={27} strokeWidth={1.8} /></span>
                <Toggle label={name} checked={on} disabled={saving !== null} onChange={(v) => void save(id, { ...rules, [id]: { ...rules[id], on: v } }, v ? "Rule on" : "Rule off")} />
              </div>
              <h2 id={`rl-${id}`}>{words(rules)}</h2>
              <footer><span>{tileNote(id, rules, runs, caught?.[id] ?? null)}</span><button type="button" aria-label={`Change: ${name}`} onClick={() => setOpen(id)}>{id === "soldOut" || id === "abroad" ? "Look closer" : "Change"}</button></footer>
            </article>
          );
        })}
      </div>
      {open && <RuleWindow key={open} id={open} rules={rules} seen={seen} saving={saving === open} onClose={() => setOpen(null)}
        onSave={(next) => void save(open, next, rules[open].on ? "Rule saved" : "Rule on")} />}
    </>
  );
}
