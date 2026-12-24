// Ready-made details (products round two, step 2, 3 December 2026): the "Details for <kind>" card in the product
// editor. Each product kind brings the details that kind of thing has (shared/productDetails.ts); colour and size follow
// the product's own choices until the owner sets them here. Values come from the list, or the owner's own words
// ("Other…"), and the shop can give any list value its own name for every product (settings/productDetails).

import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { adminApi } from "./api";
import { Dialog, PrimaryButton, SecondaryButton, SectionCard, TextField } from "./riso/components";
import { effectiveKind, useKinds } from "./ProductKindField";
import { kindLeaf } from "../../shared/productKinds";
import { isBookKind, productKind, productOptions } from "../../shared/productOptions";
import { US_SHOP } from "./moneySign";

const say = (text: string) => spelled(text, US_SHOP);
import {
  OWN_VALUE, spelled, cleanDetailNames, kindFacets, relabelFacets, cleanKindFacets, cleanKindDetails, detailFromChoices, detailsForKind, orderDetails, productDetails, topKindOf, valueLabel,
  type DetailNames, type DetailsFile, type KindDetails, type KindFacets,
} from "../../shared/productDetails";

const files = new Map<string, DetailsFile>();
const fileLoads = new Map<string, Promise<DetailsFile>>();

/** One top kind's details file, loaded once per visit. */
export function loadDetailsFile(top: string): Promise<DetailsFile> {
  const have = files.get(top);
  if (have) return Promise.resolve(have);
  let load = fileLoads.get(top);
  if (!load) {
    load = fetch(`${import.meta.env.BASE_URL}product-kinds/details/${top}.en.json`)
      .then((res) => { if (!res.ok) throw new Error(`details ${res.status}`); return res.json() as Promise<DetailsFile>; })
      .then((file) => { files.set(top, file); return file; })
      .catch((err) => { fileLoads.delete(top); throw err; });
    fileLoads.set(top, load);
  }
  return load;
}

function useDetailsFile(top: string | null): { file: DetailsFile | null; failed: boolean } {
  const [state, setState] = useState<{ top: string | null; file: DetailsFile | null; failed: boolean }>(
    { top, file: top ? files.get(top) ?? null : null, failed: false });
  useEffect(() => {
    if (!top) return;
    if (files.has(top)) { setState({ top, file: files.get(top)!, failed: false }); return; }
    let live = true;
    setState({ top, file: null, failed: false });
    loadDetailsFile(top).then((file) => { if (live) setState({ top, file, failed: false }); })
      .catch(() => { if (live) setState({ top, file: null, failed: true }); });
    return () => { live = false; };
  }, [top]);
  return state.top === top ? state : { file: null, failed: false };
}

let names: DetailNames | null = null;
let namesLoad: Promise<DetailNames> | null = null;
const namesListeners = new Set<(n: DetailNames) => void>();

function loadNames(): Promise<DetailNames> {
  if (names) return Promise.resolve(names);
  namesLoad ??= Promise.resolve().then(() => adminApi.getDetailNames())
    .then((n) => { names = n; namesListeners.forEach((fn) => fn(n)); return n; })
    .catch(() => { namesLoad = null; return {}; });
  return namesLoad;
}

function useDetailNames(): DetailNames {
  const [now, setNow] = useState<DetailNames>(names ?? {});
  useEffect(() => {
    namesListeners.add(setNow);
    void loadNames().then(setNow);
    return () => { namesListeners.delete(setNow); };
  }, []);
  return now;
}

async function saveNames(next: DetailNames, file: DetailsFile) {
  const clean = cleanDetailNames(next);
  await adminApi.saveDetailNames(clean);
  names = clean;
  namesListeners.forEach((fn) => fn(clean));
  // Products already saved show the new names on the shop at once: only their saved labels change.
  await adminApi.relabelProductDetails((facets) => relabelFacets(cleanKindFacets(facets), (handle, value) => {
    if (!file.details[handle]?.[1].some(([h]) => h === value)) return null;
    return spelled(valueLabel(file, handle, value, clean), US_SHOP);
  }));
}

/** The form as saved, with the details the shop's filters, search and Google read (step 3). Books and gift cards
 *  carry none. When the kind's list hasn't loaded, what the product had stays. */
export function withKindFacets<T extends Record<string, any>>(form: T, giftCard = false): T {
  if (giftCard || isBookKind(productKind(form))) return "kindFacets" in form ? { ...form, kindFacets: {} } : form;
  const kind = effectiveKind(form);
  const file = kind.id === "na" ? null : files.get(topKindOf(kind.id));
  if (kind.id === "na") return { ...form, kindFacets: ownDetails(form) };
  if (!file) return form;
  const { own, kept } = sorted(form, file, kind.id);
  return { ...form, ...(Object.keys(own).length || "kindDetails" in form ? { kindDetails: own } : {}), kindFacets: { ...kept, ...kindFacets(file, kind.id, own, names ?? {}, US_SHOP) } };
}

/** Details matched to the kind's ready-made ones by name; the rest stay the shop's own. */
export function matchFacets(facets: KindFacets, file: DetailsFile, kindId: string, us: boolean): { kindDetails: KindDetails; kindFacets: KindFacets } {
  const american = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/colour/g, "color");
  const allowed = detailsForKind(file, kindId);
  const kindDetails: KindDetails = {};
  const own: KindFacets = {};
  for (const [handle, facet] of Object.entries(facets)) {
    const hit = allowed.find((h) => h === handle || american(file.details[h][0]) === american(facet.name));
    if (hit) kindDetails[hit] = [...new Set([...(kindDetails[hit] ?? []), ...detailFromChoices(file, hit, facet.values.map(([, label]) => label))])];
    else own[handle] = facet;
  }
  return { kindDetails, kindFacets: { ...own, ...kindFacets(file, kindId, kindDetails, {}, us) } };
}

/** Details that came over from an old shop and aren't in the ready-made boxes yet: every value is in the old shop's words. */
function ownDetails(form: any): KindFacets {
  const listed = cleanKindDetails(form?.kindDetails);
  return Object.fromEntries(Object.entries(cleanKindFacets(form?.kindFacets)).filter(([handle, facet]) => !(handle in listed) && facet.values.every(([v]) => v === OWN_VALUE)));
}

/** The product's details against its kind's list. One from an old shop fills the box of the same name as soon as the kind
 *  has it, also when the owner picks the kind later; `kept` are the names no box has ("Leg length"). */
function sorted(form: any, file: DetailsFile, kindId: string): { own: KindDetails; kept: KindFacets } {
  const { kindDetails, kindFacets: all } = matchFacets(ownDetails(form), file, kindId, US_SHOP);
  return { own: { ...kindDetails, ...cleanKindDetails(form?.kindDetails) }, kept: Object.fromEntries(Object.entries(all).filter(([handle]) => !(handle in kindDetails))) };
}

/** For tests: forget what was loaded. */
export function resetKindDetails() { files.clear(); fileLoads.clear(); names = null; namesLoad = null; }

function KeptDetails({ form, kept, onFacets }: { form: any; kept: KindFacets; onFacets?: (facets: KindFacets) => void }) {
  return Object.entries(kept).map(([handle, facet]) => (
    <div key={handle} className="be-kd-row" data-detail={handle}>
      <div className="be-kd-head"><span className="be-kd-name">{facet.name}</span><span className="be-kd-note">From your old shop</span></div>
      <div className="be-kd-values">
        {facet.values.map(([, label]) => (
          <span key={label} className="be-oval" data-own="">{label}
            {onFacets && <button type="button" aria-label={`Remove ${label}`} onClick={() => {
              const left = facet.values.filter(([, x]) => x !== label);
              const { [handle]: _was, ...others } = cleanKindFacets(form?.kindFacets);
              onFacets(left.length ? { ...others, [handle]: { ...facet, values: left } } : others);
            }}><X size={14} aria-hidden /></button>}
          </span>
        ))}
      </div>
    </div>
  ));
}

export function KindDetailsCard({ form, onDetails, onFacets }: { form: any; onDetails: (details: KindDetails) => void; onFacets?: (facets: KindFacets) => void }) {
  const index = useKinds();
  const kind = effectiveKind(form, index);
  const top = kind.id === "na" ? null : topKindOf(kind.id);
  const { file, failed } = useDetailsFile(top);
  const shopNames = useDetailNames();
  const [moreOpen, setMoreOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  if (!top) {
    // No kind to give a list: only what came over from an old shop, if anything did.
    const kept = ownDetails(form);
    if (!Object.keys(kept).length) return null;
    return <SectionCard title="Details" description="What shoppers can filter by."><div className="be-kd"><KeptDetails form={form} kept={kept} onFacets={onFacets} /></div></SectionCard>;
  }

  const options = productOptions(form);
  const leaf = kindLeaf(kind);
  if (!file) {
    return (
      <SectionCard title={`Details for ${leaf}`} description="What shoppers can filter by, and what Google reads.">
        <p className="rp-hint" role="status">{failed ? "The list of details couldn't load. Check your connection and open the product again." : "Loading the details for this kind…"}</p>
      </SectionCard>
    );
  }
  const handles = detailsForKind(file, kind.id);
  const { own, kept } = sorted(form, file, kind.id);
  if (!handles.length && !Object.keys(kept).length) return null;
  const { details, from } = productDetails(file, kind.id, own, options, shopNames);
  const { main, more } = orderDetails(file, handles);
  const setOwn = (handle: string, values: string[] | null) => {
    const next = { ...own };
    if (values === null) delete next[handle]; else next[handle] = values;
    onDetails(cleanKindDetails(next));
    // Its saved copy goes too, so a cleared detail from an old shop doesn't fill the box again.
    const facets = cleanKindFacets(form?.kindFacets);
    if (!values?.length && facets[handle]) { const { [handle]: _was, ...others } = facets; onFacets?.(others); }
  };
  const filledMore = more.filter((h) => details[h]?.length).length;
  const usedListValues = Object.entries(details).flatMap(([h, list]) => list.filter((v) => !v.startsWith(OWN_VALUE)).map((v) => [h, v] as const));

  const row = (handle: string) => (
    <DetailRow key={handle} file={file} handle={handle} values={details[handle] ?? []} names={shopNames}
      followsChoice={from[handle] ?? null} canFollow={!from[handle] && own[handle] !== undefined && optionFollows(file, kind.id, options, handle)}
      onChange={(values) => setOwn(handle, values)} onFollow={() => setOwn(handle, null)} />
  );

  return (
    <SectionCard title={`Details for ${leaf}`}
      description="What shoppers can filter by, and what Google reads. Empty ones don't show.">
      <div className="be-kd">
        {main.map(row)}
        <KeptDetails form={form} kept={kept} onFacets={onFacets} />
        {more.length > 0 && (
          <div className="be-kd-more">
            <button type="button" className="be-kd-toggle" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}>
              {moreOpen ? "Fewer details" : `More details (${more.length})`}{!moreOpen && filledMore ? ` · ${filledMore} filled in` : ""}
            </button>
            {moreOpen && more.map(row)}
          </div>
        )}
        {usedListValues.length > 0 && (
          <p className="be-kd-foot">
            <button type="button" className="be-kd-link" onClick={() => setRenaming(true)}>Use your own names for these values</button>
            <span className="rp-hint"> Your names show on every product.</span>
          </p>
        )}
      </div>
      {renaming && <RenameValues file={file} values={usedListValues} names={shopNames} onClose={() => setRenaming(false)} />}
    </SectionCard>
  );
}

function optionFollows(file: DetailsFile, kindId: string, options: ReturnType<typeof productOptions>, handle: string): boolean {
  return !!productDetails(file, kindId, {}, options).from[handle];
}

function DetailRow({ file, handle, values, names, followsChoice, canFollow, onChange, onFollow }: {
  file: DetailsFile; handle: string; values: string[]; names: DetailNames; followsChoice: string | null; canFollow: boolean;
  onChange: (values: string[]) => void; onFollow: () => void;
}) {
  const name = say(file.details[handle][0]);
  const list = file.details[handle][1];
  const [other, setOther] = useState<string | null>(null);
  const selectId = useId();
  const left = list.filter(([h]) => !values.includes(h));
  const add = (value: string) => { if (value && !values.includes(value)) onChange([...values, value]); };
  const addOwn = () => {
    const text = (other ?? "").trim();
    if (text) add(`${OWN_VALUE}${text}`);
    setOther(null);
  };
  const onOtherKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); addOwn(); }
    else if (e.key === "Escape") { e.preventDefault(); setOther(null); }
  };
  return (
    <div className="be-kd-row" data-detail={handle}>
      <div className="be-kd-head">
        <label className="be-kd-name" htmlFor={selectId}>{name}</label>
        {followsChoice ? (
          <span className="be-kd-note">From your {followsChoice.toLowerCase()} choices · <button type="button" className="be-kd-link" onClick={() => onChange(values)}>Set them here instead</button></span>
        ) : canFollow ? (
          <span className="be-kd-note"><button type="button" className="be-kd-link" onClick={onFollow}>Follow your choices again</button></span>
        ) : null}
      </div>
      <div className="be-kd-values">
        {values.map((v) => (
          <span key={v} className="be-oval" data-own={v.startsWith(OWN_VALUE) ? "" : undefined}>
            {say(valueLabel(file, handle, v, names))}
            {!followsChoice && (
              <button type="button" aria-label={`Remove ${say(valueLabel(file, handle, v, names))}`} onClick={() => onChange(values.filter((x) => x !== v))}><X size={14} aria-hidden /></button>
            )}
          </span>
        ))}
        {!followsChoice && (other === null ? (
          <select id={selectId} className="rp-select be-kd-add" value="" aria-label={`Add a ${name.toLowerCase()}`}
            onChange={(e) => { const v = e.target.value; if (v === "__other") setOther(""); else add(v); }}>
            <option value="">{values.length ? "Add another…" : "Choose…"}</option>
            {left.map(([h, label]) => <option key={h} value={h}>{names[`${handle}__${h}`] || say(label)}</option>)}
            <option value="__other">Other…</option>
          </select>
        ) : (
          <span className="be-kd-other">
            <input className="rp-input" autoFocus value={other} maxLength={60} placeholder={`Your own ${name.toLowerCase()}`}
              aria-label={`Your own ${name.toLowerCase()}`} onChange={(e) => setOther(e.target.value)} onKeyDown={onOtherKey} />
            <SecondaryButton onClick={addOwn}>Add</SecondaryButton>
          </span>
        ))}
      </div>
    </div>
  );
}

function RenameValues({ file, values, names, onClose }: {
  file: DetailsFile; values: ReadonlyArray<readonly [handle: string, value: string]>; names: DetailNames; onClose: () => void;
}) {
  const [draft, setDraft] = useState<DetailNames>(() => ({ ...names }));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const save = async () => {
    setSaving(true); setProblem("");
    try { await saveNames(draft, file); onClose(); } catch { setProblem("Your names couldn't be saved. Try again in a moment."); setSaving(false); }
  };
  return (
    <Dialog open onClose={onClose} title="Your own names for values" size="md" appearance="light"
      description="Say it the way your shop does: “Navy” can read “Ink” on every product. Leave a box empty to use the usual name."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={save} disabled={saving}>{saving ? "Saving…" : "Save names"}</PrimaryButton></>}>
      <div className="be-kd-rename">
        {values.map(([handle, value]) => {
          const key = `${handle}__${value}`;
          const usual = say(valueLabel(file, handle, value));
          return (
            <TextField key={key} label={`${say(file.details[handle][0])}: ${usual}`} value={draft[key] ?? ""} maxLength={60} placeholder={usual}
              onChange={(e) => setDraft((d) => { const next = { ...d }; if (e.target.value) next[key] = e.target.value; else delete next[key]; return next; })} />
          );
        })}
        {problem && <p className="rp-error-text" role="alert">{problem}</p>}
      </div>
    </Dialog>
  );
}
