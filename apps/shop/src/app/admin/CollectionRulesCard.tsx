// Self-filling collections (products round two, step 10): the rules editor on a collection's page, with a live list of
// what matches now. Rules in features/site/collectionRules.ts, the same ones the shop page uses.
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { SecondaryButton, SectionCard, SelectField, TextField } from "./riso/components";
import { MONEY_SIGN } from "./moneySign";
import { RULE_FIELDS, RULE_SORTS, ruleProblem, type CollectionRule, type CollectionRules, type RuleField } from "../features/site/collectionRules";
import { useShopWords } from "./shopWords";

const OTHER = "__other";
const photoOf = (b: any) => b?.photoUrl || b?.photos?.[0]?.url || "";

export function CollectionRulesCard({ rules, onChange, matches, categoryNames, tags }: {
  rules: CollectionRules; onChange: (rules: CollectionRules) => void;
  /** Products matching now (published ones), in the collection's order. */
  matches: any[]; categoryNames: string[]; tags: string[];
}) {
  const w = useShopWords();
  const setRule = (i: number, rule: CollectionRule) => onChange({ ...rules, conditions: rules.conditions.map((c, j) => (j === i ? rule : c)) });
  const shown = matches.slice(0, 8);
  const [typed, setTyped] = useState<Set<number>>(new Set());

  const valueField = (rule: CollectionRule, i: number) => {
    const needs = RULE_FIELDS.find((f) => f.field === rule.field)?.needs;
    const problem = ruleProblem(rule) && String(rule.value ?? "") !== "" ? ruleProblem(rule) : undefined;
    const value = String(rule.value ?? "");
    if (needs === "days") return <TextField label="Days" inputMode="numeric" value={value} error={problem} onChange={(e) => setRule(i, { ...rule, value: e.target.value })} />;
    if (needs === "money") return <TextField label={`Amount (${MONEY_SIGN})`} inputMode="decimal" value={value} error={problem} onChange={(e) => setRule(i, { ...rule, value: e.target.value })} />;
    if (needs === "category") {
      const typing = typed.has(i) || (!!value && !categoryNames.includes(value)) || !categoryNames.length;
      return (
        <div className="cr-value">
          <SelectField label="Category" value={typing ? OTHER : value} onChange={(e) => {
            const other = e.target.value === OTHER;
            setTyped((s) => { const n = new Set(s); if (other) n.add(i); else n.delete(i); return n; });
            setRule(i, { ...rule, value: other ? "" : e.target.value });
          }}>
            {!value && !typing && <option value="">Pick one</option>}
            {categoryNames.map((n) => <option key={n} value={n}>{n}</option>)}
            <option value={OTHER}>Other: type its name</option>
          </SelectField>
          {typing && <TextField label="Category name" value={value} onChange={(e) => setRule(i, { ...rule, value: e.target.value })} />}
        </div>
      );
    }
    if (needs === "tag") {
      return (
        <>
          <TextField label="Tag" value={value} list={`cr-tags-${i}`} placeholder="summer" onChange={(e) => setRule(i, { ...rule, value: e.target.value })} />
          <datalist id={`cr-tags-${i}`}>{tags.map((t) => <option key={t} value={t} />)}</datalist>
        </>
      );
    }
    return null;
  };

  return (
    <SectionCard title="Rules" description={w("Books that match go in by themselves, and leave when they stop matching.")}>
      <div className="cr-top">
        <SelectField label={w("Books go in when they match")} value={rules.match} onChange={(e) => onChange({ ...rules, match: e.target.value === "any" ? "any" : "all" })}>
          <option value="all">every rule</option>
          <option value="any">any one rule</option>
        </SelectField>
        <SelectField label="Order on the page" value={rules.sort} onChange={(e) => onChange({ ...rules, sort: e.target.value as CollectionRules["sort"] })}>
          {RULE_SORTS.map((s) => <option key={s.sort} value={s.sort}>{s.label}</option>)}
        </SelectField>
      </div>
      <ol className="cr-rules">
        {rules.conditions.map((rule, i) => (
          <li key={i} className="cr-rule">
            <SelectField label={`Rule ${i + 1}`} value={rule.field} onChange={(e) => setRule(i, { field: e.target.value as RuleField, value: "" })}>
              {RULE_FIELDS.map((f) => <option key={f.field} value={f.field}>{f.label}</option>)}
            </SelectField>
            <div className="cr-val">{valueField(rule, i)}</div>
            <button type="button" className="col-icon cr-remove" aria-label={`Remove rule ${i + 1}`} disabled={rules.conditions.length === 1}
              onClick={() => onChange({ ...rules, conditions: rules.conditions.filter((_, j) => j !== i) })}><X size={16} aria-hidden /></button>
          </li>
        ))}
      </ol>
      <div className="cr-add">
        <SecondaryButton disabled={rules.conditions.length >= 10} onClick={() => onChange({ ...rules, conditions: [...rules.conditions, { field: "inStock" }] })}><Plus size={16} aria-hidden /> Add a rule</SecondaryButton>
        <p className="rp-hint">For anything else, give those {w("books")} a tag and use “Has the tag”.</p>
      </div>
      <div className="cr-preview" role="status" aria-live="polite">
        <strong>{matches.length ? `${matches.length} ${w(matches.length === 1 ? "book matches" : "books match")} now` : `No ${w("books")} match yet`}</strong>
        {matches.length > 0 ? (
          <ul className="cr-preview-list">
            {shown.map((b) => (
              <li key={b.id}>
                {photoOf(b) ? <img src={photoOf(b)} alt="" width={28} height={36} loading="lazy" decoding="async" className="col-item-photo" /> : <span className="col-item-photo col-art-blank" />}
                <span className="col-item-title">{b.title || "Untitled"}</span>
              </li>
            ))}
            {matches.length > shown.length && <li className="rp-hint">and {matches.length - shown.length} more</li>}
          </ul>
        ) : <p className="rp-hint">{w("Only published books count. Try fewer rules, or “any one rule”.")}</p>}
      </div>
    </SectionCard>
  );
}
