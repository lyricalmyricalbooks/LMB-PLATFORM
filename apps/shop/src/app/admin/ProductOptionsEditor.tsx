// Book editor › Editions › Options (plan 10.2; sizes and colours plan step 1, 3 December 2026): sizes, colours or
// materials for a product sold in combinations. The owner picks an option's name from a short list (or Other) and types
// each choice as a tag; the combinations table below follows as they go, with no "make the editions" button
// (`onApply` runs a moment after each change). Every combination keeps the price and stock it already had
// (src/shared/productOptions.ts `variantsForOptions`, `carryRenamedPicks`); only a change that would drop stock asks
// first (BookEditor `applyOptions`, which answers false when the owner says no, and the rows go back).
// A book with plain editions never needs this card; leaving it empty changes nothing.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { SectionCard } from "./riso/components";
import { MAX_OPTIONS, optionCombinations, optionProblems, productOptions, type ProductOption } from "../../shared/productOptions";
import { SIZE_SETS, orderSizes, type SizeSet } from "../../shared/productSizes";
import { sizeListsFor, typeOfProduct } from "../../shared/productTypes";
import { useShopWords } from "./shopWords";

/** One option being edited; `set` is the ready-made size list it came from, so its sizes can be tapped on and off. */
export type Row = { name: string; values: string[]; set?: string };

/** The names offered in the option's pick list, after the product type's own (Scent, Metal). "Other" is always last. */
export const OPTION_NAMES = ["Size", "Colour", "Material", "Style", "Finish"] as const;
const OTHER = "__other";

const sameText = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** Typed text → choices: split on commas (a pasted list), trimmed, blanks dropped. */
export const splitValues = (text: string) => text.split(",").map((v) => v.trim()).filter(Boolean);

/** Adds choices to a row, skipping ones it already has (any case); a size-list row keeps the list's order. */
export function addValues(row: Row, text: string): Row {
  const next = [...row.values];
  for (const value of splitValues(text)) if (!next.some((v) => sameText(v, value))) next.push(value);
  return { ...row, values: row.set ? orderSizes(row.set, next) : next };
}

/** Moves one choice to another place (drag or Alt+arrow), so shoppers see the choices in the owner's order. */
export function moveValue(row: Row, from: number, to: number): Row {
  if (from === to || from < 0 || to < 0 || from >= row.values.length || to >= row.values.length) return row;
  const next = [...row.values];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return { ...row, values: next };
}

/** The size list a saved option most likely came from: same option name and every value in the list. */
export function setForOption(name: string, values: string[]): SizeSet | null {
  return SIZE_SETS.find((set) => sameText(set.option, name) && values.length > 0
    && values.every((v) => set.values.some((s) => sameText(s, v)))) ?? null;
}

/** Turns one size on or off in a row from a size list, keeping the list's order (S before XL). */
export function toggleSize(row: Row, size: string): Row {
  const on = row.values.some((v) => sameText(v, size));
  const next = on ? row.values.filter((v) => !sameText(v, size)) : [...row.values, size];
  return { ...row, values: orderSizes(row.set || "", next) };
}

/** The editor's rows → options (tidied like the saved product). */
export function rowsToOptions(rows: Row[]): ProductOption[] {
  return productOptions({ options: rows.map((r) => ({ name: r.name, values: r.values })) });
}

/** The names the pick list offers: the type's own first, then the usual ones, then a saved name it doesn't know. */
export function nameChoices(typeChoices: readonly string[], current: string): string[] {
  const out: string[] = [];
  for (const name of [...typeChoices, ...OPTION_NAMES, current]) if (name.trim() && !out.some((n) => sameText(n, name))) out.push(name.trim());
  return out;
}

const rowsOf = (form: any): Row[] => productOptions(form).map((o) => ({ name: o.name, values: o.values, set: setForOption(o.name, o.values)?.id }));

export function ProductOptionsEditor({ form, onApply, onClear, children }: {
  form: any;
  /** Shown at the foot of the card (the colour dots, sizes and colours plan step 4). */
  children?: ReactNode;
  /** Make one edition per combination of these options; false when the owner turned the change down. */
  onApply: (options: ProductOption[]) => Promise<boolean> | boolean | void;
  /** Stop using options: the editions stay as a plain list. */
  onClear: () => void;
}) {
  const w = useShopWords();
  const saved = productOptions(form);
  const savedKey = JSON.stringify(saved);
  const [rows, setRows] = useState<Row[]>(() => rowsOf(form));
  // "Other" rows whose name is still being typed: the name joins the options when the field is left or Enter pressed.
  const [otherName, setOtherName] = useState<Record<number, string>>({});
  const [typing, setTyping] = useState<Record<number, string>>({});
  const dragFrom = useRef<{ row: number; index: number } | null>(null);
  // A different product (or the change just applied) resets the rows.
  useEffect(() => { setRows(rowsOf(form)); setOtherName({}); }, [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = rowsToOptions(rows);
  const optionsKey = JSON.stringify(options);
  const problems = [
    ...rows.filter((r) => r.values.length && !r.name.trim()).map(() => "Give every option a name, such as Size or Colour."),
    ...optionProblems(options),
  ];
  const count = optionCombinations(options).length;

  // The table follows the options: a moment after a change that can be saved, the combinations are remade.
  useEffect(() => {
    if (optionsKey === savedKey || problems.length || !count) return;
    let live = true;
    const timer = setTimeout(async () => {
      const ok = await onApply(options);
      if (live && ok === false) setRows(rowsOf(form));
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [optionsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (i: number, patch: Partial<Row>) => setRows((now) => now.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const change = (i: number, next: (row: Row) => Row) => setRows((now) => now.map((r, j) => (j === i ? next(r) : r)));

  // Product types plan, change 6: the type's ready-made size lists and usual choices, one tap each.
  const type = typeOfProduct(form);
  const lists = sizeListsFor(type).filter((set) => !rows.some((r) => r.set === set.id || (sameText(r.name, set.option) && r.values.length)));
  const typeChoices = type?.choices ?? [];
  const quickNames = typeChoices.filter((name) => !rows.some((r) => sameText(r.name, name)));
  const full = rows.length >= MAX_OPTIONS;
  const addList = (set: SizeSet) => {
    const row: Row = { name: set.option, values: [...(set.common ?? set.values)], set: set.id };
    const blank = rows.findIndex((r) => !r.values.length && (!r.name.trim() || sameText(r.name, set.option)));
    setRows(blank >= 0 ? rows.map((r, j) => (j === blank ? row : r)) : [...rows, row]);
  };
  const addOption = (name: string) => {
    const blank = rows.findIndex((r) => !r.name.trim() && !r.values.length);
    setRows(blank >= 0 ? rows.map((r, j) => (j === blank ? { name, values: [] } : r)) : [...rows, { name, values: [] }]);
  };
  const nextName = () => [...typeChoices, ...OPTION_NAMES].find((n) => !rows.some((r) => sameText(r.name, n))) ?? "";

  const commitTyping = (i: number) => {
    const text = typing[i] || "";
    if (text.trim()) change(i, (row) => addValues(row, text));
    setTyping((t) => ({ ...t, [i]: "" }));
  };
  const onValueKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); commitTyping(i); }
    else if (e.key === "Backspace" && !(typing[i] || "") && rows[i].values.length) change(i, (row) => ({ ...row, values: row.values.slice(0, -1) }));
  };
  const commitOther = (i: number) => {
    if (otherName[i] === undefined) return;
    update(i, { name: otherName[i].trim(), set: undefined });
    setOtherName(({ [i]: _gone, ...rest }) => rest);
  };

  return (
    <SectionCard title="Sizes, colours and other choices"
      description={w("For anything sold in sizes, colours or materials. Pick what the choice is, then type each one and press Enter. Every combination becomes an edition below with its own price, stock and photo. Leave this empty for a book with plain editions.")}
      actions={<button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={full}
        onClick={() => setRows([...rows, { name: nextName(), values: [] }])}><Plus size={14} aria-hidden /> Add a choice</button>}>
      {(lists.length > 0 || quickNames.length > 0) && !full && (
        <div className="be-quick" role="group" aria-label={`Ready-made for ${type?.name ?? "this type"}`}>
          <span className="be-quick-label">Ready-made for {type?.name ?? "this type"}</span>
          <div className="be-chips">
            {lists.map((set) => <button key={set.id} type="button" className="be-chip" onClick={() => addList(set)}><Plus size={13} aria-hidden /> {set.label}</button>)}
            {quickNames.map((name) => <button key={name} type="button" className="be-chip" onClick={() => addOption(name)}><Plus size={13} aria-hidden /> {name}</button>)}
          </div>
        </div>
      )}
      {!rows.length && <p className="be-note">{w("No sizes or colours. Shoppers pick from the editions below, as they do today.")}</p>}
      {rows.map((row, i) => {
        const names = nameChoices(typeChoices, row.name);
        const isOther = otherName[i] !== undefined;
        const set = row.set ? SIZE_SETS.find((x) => x.id === row.set) : undefined;
        const own = set ? row.values.filter((v) => !set.values.some((s) => sameText(s, v))) : row.values;
        const label = row.name.trim() || `choice ${i + 1}`;
        return (
          <div key={i} className="be-opt" role="group" aria-label={`Choice ${i + 1}: ${label}`}>
            <div className="be-opt-head">
              <label className="be-opt-name">
                <span className="be-label-xs">What it is</span>
                <select className="rp-select" value={isOther ? OTHER : row.name || ""}
                  onChange={(e) => {
                    if (e.target.value === OTHER) { setOtherName((o) => ({ ...o, [i]: "" })); return; }
                    setOtherName(({ [i]: _gone, ...rest }) => rest);
                    update(i, { name: e.target.value, set: row.set && !sameText(e.target.value, set?.option || "") ? undefined : row.set });
                  }}>
                  {!row.name && !isOther && <option value="">Choose…</option>}
                  {names.map((n) => <option key={n} value={n}>{n}</option>)}
                  <option value={OTHER}>Other…</option>
                </select>
              </label>
              {isOther && (
                <label className="be-opt-name">
                  <span className="be-label-xs">Its name</span>
                  <input className="rp-input" autoFocus placeholder="e.g. Scent" value={otherName[i]}
                    onChange={(e) => setOtherName((o) => ({ ...o, [i]: e.target.value }))}
                    onBlur={() => commitOther(i)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitOther(i); } }} />
                </label>
              )}
              <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm be-opt-remove" onClick={() => setRows(rows.filter((_, j) => j !== i))}
                aria-label={`Remove ${label}`}><Trash2 size={13} aria-hidden /> Remove</button>
            </div>
            {set && (
              <div className="be-sizes" role="group" aria-label={`${set.label}: tap to add or remove`}>
                {set.values.map((size) => {
                  const picked = row.values.some((v) => sameText(v, size));
                  return <button key={size} type="button" className={`be-chip be-size ${picked ? "is-on" : ""}`} aria-pressed={picked}
                    onClick={() => change(i, (r) => toggleSize(r, size))}>{size}</button>;
                })}
              </div>
            )}
            <div className="be-ovals" onClick={(e) => (e.currentTarget.querySelector("input") as HTMLInputElement | null)?.focus()}>
              {own.map((value) => {
                const index = row.values.indexOf(value);
                return (
                  <span key={value} className="be-oval" draggable={!set} tabIndex={set ? undefined : 0}
                    aria-label={set ? value : `${value}. Alt and arrow keys move it.`}
                    onDragStart={() => { dragFrom.current = { row: i, index }; }}
                    onDragOver={(e) => { if (dragFrom.current?.row === i) e.preventDefault(); }}
                    onDrop={(e) => { e.preventDefault(); const from = dragFrom.current; dragFrom.current = null; if (from?.row === i) change(i, (r) => moveValue(r, from.index, index)); }}
                    onKeyDown={(e) => {
                      if (set || !e.altKey) return;
                      if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); change(i, (r) => moveValue(r, index, index - 1)); }
                      if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); change(i, (r) => moveValue(r, index, index + 1)); }
                    }}>
                    {value}
                    <button type="button" aria-label={`Remove ${value}`} onClick={(e) => { e.stopPropagation(); change(i, (r) => ({ ...r, values: r.values.filter((v) => v !== value) })); }}><X size={12} aria-hidden /></button>
                  </span>
                );
              })}
              <input className="be-oval-input" aria-label={set ? `Add your own ${label.toLowerCase()}` : `Add a ${label.toLowerCase()}`}
                placeholder={set ? "Add your own, then Enter" : row.values.length ? "Add another, then Enter" : sameText(row.name, "Colour") ? "e.g. Red, then Enter" : "Type one, then Enter"}
                value={typing[i] || ""} onChange={(e) => setTyping((t) => ({ ...t, [i]: e.target.value }))}
                onKeyDown={(e) => onValueKey(i, e)} onBlur={() => commitTyping(i)}
                onPaste={(e) => { const text = e.clipboardData.getData("text"); if (text.includes(",")) { e.preventDefault(); change(i, (r) => addValues(r, text)); } }} />
            </div>
          </div>
        );
      })}
      {problems.length > 0 && <ul className="be-note" role="alert">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      {(rows.length > 0 || saved.length > 0) && (
        <div className="be-inline-actions">
          {count > 0 && !problems.length && (
            <span className="be-note" role="status">{w(count === 1 ? "1 combination: it's the edition below." : `${count} combinations: each one is an edition below with its own price, stock and photo.`)}</span>
          )}
          {saved.length > 0 && (
            <button type="button" className="rp-btn rp-btn-ghost rp-btn-sm" onClick={() => { setRows([]); onClear(); }}>{w("Stop using sizes and colours")}</button>
          )}
        </div>
      )}
      {children}
    </SectionCard>
  );
}
