// Product kinds (products round two, step 1, 3 December 2026): the "Product kind" row in the product editor's Product
// type card, and the window that picks one from Shopify's Standard Product Taxonomy (shared/productKinds.ts). The list
// is a 64,000-row file the admin loads once, in the background, the first time a product editor opens.
//
// A product the owner hasn't given a kind follows its type and name on its own (`auto`), and gets that kind when it is
// saved, so every saved product has one. Picking a kind here fixes it; the owner can go back to the suggestion.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, Search } from "lucide-react";
import { Dialog, SecondaryButton } from "./riso/components";
import {
  broaderKind, cleanStandardKind, kindLeaf, kindOf, parentKind, searchKinds, startingKind, suggestKind,
  type KindIndex, type KindRow, type StandardKind,
} from "../../shared/productKinds";
import { typeOfProduct } from "../../shared/productTypes";
import { cleanKindDetails } from "../../shared/productDetails";

let loaded: KindIndex | null = null;
let loading: Promise<KindIndex> | null = null;

/** The list, loaded once per visit. Rejects when the file can't be fetched; callers fall back to the starting kind. */
export function loadKinds(): Promise<KindIndex> {
  if (loaded) return Promise.resolve(loaded);
  loading ??= import("../../shared/productKinds").then(async ({ kindIndex }) => {
    const res = await fetch(`${import.meta.env.BASE_URL}product-kinds/kinds.en.json`);
    if (!res.ok) throw new Error(`kinds ${res.status}`);
    const file = (await res.json()) as { version: string; kinds: KindRow[] };
    loaded = kindIndex(file);
    return loaded;
  }).catch((err) => { loading = null; throw err; });
  return loading;
}

/** The list once it has loaded, else null (React state, so the row updates when it arrives). */
export function useKinds(): KindIndex | null {
  const [index, setIndex] = useState<KindIndex | null>(loaded);
  useEffect(() => {
    if (index) return;
    let live = true;
    loadKinds().then((i) => { if (live) setIndex(i); }).catch(() => {});
    return () => { live = false; };
  }, [index]);
  return index;
}

/** Where a product starts: its type (or a shop's own type's base), else its kind. */
export function productStart(form: any): StandardKind {
  const type = typeOfProduct(form);
  return startingKind({ typeId: type?.id ?? form?.typeId, group: type?.group ?? null, kind: form?.kind, productType: form?.productType });
}

/** The kind a product has now: the owner's pick, else the suggestion from its type and name. */
export function effectiveKind(form: any, index: KindIndex | null = loaded): StandardKind {
  const saved = cleanStandardKind(form?.standardKind);
  if (saved && !saved.auto) return saved;
  const start = productStart(form);
  return index ? suggestKind(index, String(form?.title || ""), start) : { ...start, auto: true };
}

/** The form as it is saved: always with a kind (the suggestion when the owner hasn't picked one). */
export function withStandardKind<T extends Record<string, any>>(form: T): T {
  const out: Record<string, any> = { ...form, standardKind: effectiveKind(form) };
  // The details the owner set (step 2), tidied. Kept even when empty, so clearing them all saves.
  if ("kindDetails" in out) out.kindDetails = cleanKindDetails(out.kindDetails);
  return out as T;
}

export function ProductKindRow({ form, onPick }: { form: any; onPick: (kind: StandardKind | null) => void }) {
  const index = useKinds();
  const [picking, setPicking] = useState(false);
  const kind = effectiveKind(form, index);
  const parts = kind.path.split(" > ");
  return (
    <div className="be-kind">
      <div className="be-kind-text">
        <span className="be-kind-label">Product kind</span>
        <span className="be-kind-name">{parts[parts.length - 1]}</span>
        {parts.length > 1 && <span className="be-kind-path">{parts.slice(0, -1).join(" › ")}</span>}
        <span className="be-kind-hint">{kind.auto ? "Suggested from the type and name. " : ""}Used for Google, filters and tax.</span>
      </div>
      <SecondaryButton onClick={() => setPicking(true)}>Change</SecondaryButton>
      {picking && (
        <KindPicker open index={index} current={kind} suggestion={kind.auto ? null : effectiveKind({ ...form, standardKind: null }, index)} name={String(form?.title || "")}
          onClose={() => setPicking(false)} onPick={(k) => { setPicking(false); onPick(k); }} />
      )}
    </div>
  );
}

type Row = { kind: StandardKind; note?: string };

/** The picker window: search the whole list, or walk it from the current kind up and down. */
export function KindPicker({ open, index, current, suggestion, name, onClose, onPick }: {
  open: boolean; index: KindIndex | null; current: StandardKind; suggestion: StandardKind | null; name: string;
  onClose: () => void;
  /** null goes back to following the suggestion. */
  onPick: (kind: StandardKind | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [browse, setBrowse] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const inputId = useId();

  useEffect(() => {
    if (!open) return;
    setQuery(""); setBrowse(null); setActive(0);
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);
  useEffect(() => setActive(0), [query, browse]);

  const text = query.trim();
  const within = parentKind(current.id) ?? current.id;
  const found = useMemo<Row[]>(() => {
    if (!index) return [];
    if (text) {
      const hits = searchKinds(index, text, { within, limit: 12 });
      const rows: Row[] = hits.map((kind) => ({ kind }));
      if (hits.length) rows.push({ kind: broaderKind(index, hits[0].id), note: "None of these: use the broader kind" });
      return rows;
    }
    // Walking the list: the kinds directly inside `at`.
    const at = browse ?? current.id;
    const kids: Row[] = [];
    for (const r of index.rows) if (parentKind(r.id) === at) kids.push({ kind: kindOf(index, r.id)! });
    if (!browse && !kids.length) {
      // A kind with nothing inside: show it with its neighbours.
      const up = parentKind(current.id);
      for (const r of index.rows) if (parentKind(r.id) === up) kids.push({ kind: kindOf(index, r.id)! });
    }
    return kids.slice(0, 200);
  }, [index, text, within, browse, current.id]);

  const walkingAt = !text && index ? (browse ?? (found.some((r) => parentKind(r.kind.id) === current.id) ? current.id : parentKind(current.id))) : null;
  const choose = (row: Row) => onPick({ id: row.kind.id, path: row.kind.path });
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!found.length) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((i) => (i + 1) % found.length); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActive((i) => (i - 1 + found.length) % found.length); }
    else if (event.key === "Enter") { event.preventDefault(); choose(found[Math.min(active, found.length - 1)]); }
  };
  const optionId = (i: number) => `${listId}-${i}`;

  return (
    <Dialog open={open} onClose={onClose} title="Choose the product kind" size="md" appearance="light"
      footer={<SecondaryButton onClick={onClose}>Cancel</SecondaryButton>}>
      <div className="rp-tp rp-kp">
        <p className="rp-kp-now"><span className="rp-tp-group">Now</span> <strong>{kindLeaf(current)}</strong> <span className="rp-tp-group">{current.path.split(" > ").slice(0, -1).join(" › ")}</span></p>
        {suggestion && suggestion.id !== current.id && (
          <button type="button" className="rp-tp-resume" onClick={() => onPick(null)}>
            <span><span className="rp-tp-name">Use the suggestion: {kindLeaf(suggestion)}</span>
              <span className="rp-tp-group">Follows the type and the name{name ? ` “${name}”` : ""} from now on.</span></span>
          </button>
        )}
        <label htmlFor={inputId} className="rp-tp-label">What is it?</label>
        <div className="rp-search rp-tp-search">
          <Search size={18} className="rp-search-icon" aria-hidden />
          <input ref={input} id={inputId} className="rp-input" type="search" autoComplete="off" spellCheck={false}
            placeholder="Mug, linen shirt, enamel pin…" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey}
            role="combobox" aria-expanded={found.length > 0} aria-controls={listId}
            aria-activedescendant={found.length ? optionId(Math.min(active, found.length - 1)) : undefined} />
        </div>

        {!index ? (
          <div className="rp-tp-empty" role="status"><p>Loading the list of kinds…</p></div>
        ) : (
          <>
            {walkingAt && (
              <div className="rp-tp-head">
                {parentKind(walkingAt) !== null || browse ? (
                  <button type="button" className="rp-tp-back" onClick={() => setBrowse(parentKind(walkingAt) ?? null)}><ChevronLeft size={16} aria-hidden />Up a level</button>
                ) : null}
                <h3 className="rp-tp-title">Kinds inside {kindLeaf(kindOf(index, walkingAt))}</h3>
              </div>
            )}
            {found.length > 0 ? (
              <ul id={listId} role="listbox" aria-label={text ? "Matching kinds" : "Kinds"} className="rp-tp-list">
                {found.map((row, i) => (
                  <li key={`${row.kind.id}-${row.note ?? ""}`} id={optionId(i)} role="option" aria-selected={i === active}
                    className="rp-tp-option" data-active={i === active ? "" : undefined} data-other={row.note ? "" : undefined}
                    onMouseEnter={() => setActive(i)} onClick={() => choose(row)}>
                    <span className="rp-tp-name">{row.note ?? kindLeaf(row.kind)}{row.kind.id === current.id && <span className="rp-tp-now"> · now</span>}</span>
                    {text && <span className="rp-tp-group">{(row.note ? row.kind.path : row.kind.path.split(" > ").slice(0, -1).join(" > ")).split(" > ").join(" › ")}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <div id={listId} className="rp-tp-empty" role="status">
                <p><strong>No kind called “{text}”.</strong></p>
                <p>Try another word for it, or clear the search to walk the list.</p>
              </div>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
