// Channels › eBay › List: one product at a time, with the category the marketplace suggests and every detail it asks for,
// already filled in where the shop knows it. Several picked products follow each other in the same window.
import { useEffect, useId, useRef, useState } from "react";
import { adminApi } from "../api";
import { plainError } from "../plainError";
import { productPhoto as photoOf } from "../productPhoto";
import { Photo } from "../riso/board";
import { Dialog, PrimaryButton, SecondaryButton, SelectField, TextField } from "../riso/components";
import { missingDetails, startDetails, type Ask, type Listing, type Market, type MarketReady, type PolicyKind, type Prepared } from "./market";

const POLICY_WORDS: Record<PolicyKind, string> = { shipping: "Posting", returns: "Returns", payment: "Payment" };
const ELSE = "else";

function Detail({ ask, value, error, disabled, onChange }: { ask: Ask; value: string; error?: string; disabled: boolean; onChange: (v: string) => void }) {
  const id = useId();
  // A marketplace's own closed list takes nothing else, so there is no "Something else" to offer there.
  if (!ask.own) return (
    <SelectField label={ask.name} value={value} error={error} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose one</option>{ask.values.map((v) => <option key={v} value={v}>{v}</option>)}</SelectField>
  );
  return <>
    <TextField label={ask.name} value={value} maxLength={65} error={error} disabled={disabled} list={ask.values.length ? id : undefined} onChange={(e) => onChange(e.target.value)} />
    {ask.values.length > 0 && <datalist id={id}>{ask.values.slice(0, 60).map((v) => <option key={v} value={v} />)}</datalist>}
  </>;
}

export function ListOnMarket({ market, ids, books, listings, ready, price, onListed, onClose }: {
  market: Market; ids: string[]; books: Map<string, any>; listings: Map<string, Listing>; ready: MarketReady; price: (n: number) => string;
  onListed: (listing: Listing) => void; onClose: (listed: number) => void;
}) {
  const [at, setAt] = useState(0);
  const [found, setFound] = useState<Prepared | null>(null);
  const [failed, setFailed] = useState("");
  const [category, setCategory] = useState("");
  const [searching, setSearching] = useState(false);
  const [words, setWords] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [condition, setCondition] = useState<"new" | "used">("new");
  const [policies, setPolicies] = useState<Partial<Record<PolicyKind, string>>>({});
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refused, setRefused] = useState("");
  const listed = useRef(0);
  const turn = useRef(0);

  const id = ids[at];
  const book = books.get(id);
  const before = listings.get(id);
  const up = before?.state === "on";
  const name = String(book?.title || before?.title || "this product");

  /** Asks the marketplace where the product goes. An answer for a product or a category already left behind is dropped. */
  const ask = async (more: { categoryId?: string; words?: string } = {}, kept: Record<string, string | string[]> = details) => {
    const mine = ++turn.current;
    setAsking(true); setFailed("");
    try {
      const answer = await adminApi.marketplaces("prepare", { place: market.id, productId: id, ...more });
      if (mine !== turn.current) return;
      // Picking another category keeps the choices it was picked from.
      const saved = before?.categoryId === answer.categoryId && before.categoryName ? [{ id: before.categoryId, name: before.categoryName, path: "" }] : [];
      const known = more.categoryId && found ? found.categories : answer.categories;
      const categories = [...known, ...saved.filter((c) => !known.some((k) => k.id === c.id))];
      setFound({ ...answer, categories });
      setCategory(answer.categoryId);
      setDetails(startDetails(answer.asks, kept));
      setSearching(!answer.categoryId);
      if (more.words && !answer.categoryId) setRefused(`${market.name} found nothing for that. Try other words.`);
    } catch (err) { if (mine === turn.current) setFailed(plainError(err, "It couldn't be prepared")); }
    finally { if (mine === turn.current) setAsking(false); }
  };
  useEffect(() => {
    setFound(null); setCategory(""); setDetails({}); setSearching(false); setWords(""); setTried(false); setRefused("");
    setCondition(before?.condition || "new");
    void ask(before?.categoryId ? { categoryId: before.categoryId } : {}, before?.details || {});
    return () => { turn.current += 1; };
  }, [id]);

  const next = () => { if (at + 1 < ids.length) setAt(at + 1); else onClose(listed.current); };
  const missing = found ? missingDetails(found.asks, details) : [];
  const chosen = found?.categories.find((c) => c.id === category);
  const several = (Object.keys(POLICY_WORDS) as PolicyKind[]).filter((k) => (ready.policies?.[k]?.length || 0) > 1);
  const canList = !!found && !!category && !searching && !asking && found.photos > 0 && found.lines.length > 0;

  const list = async () => {
    setTried(true); setRefused("");
    if (!canList || missing.length) return;
    setSaving(true);
    try {
      const { listing } = await adminApi.marketplaces("list", { place: market.id, productId: id, condition, categoryId: category, categoryName: chosen?.name || "", details, ...(Object.keys(policies).length ? { policies } : {}) });
      if (listing) onListed(listing);
      listed.current += 1;
      setSaving(false);
      next();
    } catch (err) { setRefused(plainError(err, "It wasn't listed")); setSaving(false); }
  };

  const prices = found?.lines.map((l) => l.price) || [];
  const copies = found?.lines.reduce((n, l) => n + l.quantity, 0) || 0;
  const busy = saving || asking;
  return (
    <Dialog open onClose={() => { if (!saving) onClose(listed.current); }} title={up ? `Change it on ${market.name}` : `List on ${market.name}`} logo={market.logos[0]} appearance="light"
      description={ids.length > 1 ? `${at + 1} of ${ids.length}` : undefined}
      footer={<>
        <SecondaryButton disabled={saving} onClick={() => (ids.length > 1 ? next() : onClose(listed.current))}>{ids.length > 1 ? "Skip" : "Cancel"}</SecondaryButton>
        <PrimaryButton disabled={!canList || saving} onClick={() => { void list(); }}>{saving ? (up ? "Saving…" : "Listing…") : up ? "Save" : at + 1 < ids.length ? "List it, then the next" : "List it"}</PrimaryButton>
      </>}>
      <div className="mk-form">
        <div className="mk-what"><Photo src={photoOf(book)} name={name} size={64} />
          <span className="ch-name"><strong>{name}</strong><em>{found ? `${new Set(prices).size > 1 ? "from " : ""}${price(Math.min(...prices))} on ${market.name}, ${copies.toLocaleString("en-CA")} for sale` : failed ? "" : `Asking ${market.name} where it goes…`}</em></span></div>
        {failed ? <div className="ad-need"><p role="alert">{failed}</p><SecondaryButton size="sm" onClick={() => { void ask(before?.categoryId ? { categoryId: before.categoryId } : {}, before?.details || {}); }}>Try again</SecondaryButton></div>
          : !found ? <div className="mk-wait" aria-hidden="true"><i /><i /><i /></div> : <>
          {refused && <div className="ad-need"><p role="alert">{refused}</p></div>}
          {!found.photos && <div className="ad-need"><p role="alert">{market.name} needs at least one photo. Add one to the product first.</p></div>}
          {found.categories.length > 0 && <SelectField label="Category" value={searching ? ELSE : category} disabled={busy} hint={!searching ? chosen?.path : undefined} onChange={(e) => {
            if (e.target.value === ELSE) { setSearching(true); return; }
            setSearching(false); setCategory(e.target.value); setTried(false); void ask({ categoryId: e.target.value });
          }}>
            {found.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value={ELSE}>Something else</option></SelectField>}
          {searching && <form className="mk-search" onSubmit={(e) => { e.preventDefault(); setRefused(""); if (words.trim()) void ask({ words: words.trim() }); }}>
            <TextField label="What is it?" value={words} maxLength={200} placeholder="Handmade ceramic mug" disabled={busy} onChange={(e) => setWords(e.target.value)} />
            <SecondaryButton type="submit" disabled={busy || !words.trim()}>{asking ? "Looking…" : "Find"}</SecondaryButton></form>}
          {!searching && <>
            <SelectField label="Condition" value={condition} disabled={busy} onChange={(e) => setCondition(e.target.value === "used" ? "used" : "new")}><option value="new">New</option><option value="used">Used</option></SelectField>
            {found.asks.length > 0 && <fieldset className="mk-asks" disabled={busy}><legend>{market.name} asks for</legend>
              {found.asks.map((a) => <Detail key={a.name} ask={a} value={details[a.name] || ""} disabled={busy} error={tried && missing.includes(a.name) ? "Fill this in" : undefined} onChange={(v) => setDetails((d) => ({ ...d, [a.name]: v }))} />)}</fieldset>}
            {several.map((k) => <SelectField key={k} label={POLICY_WORDS[k]} value={policies[k] || ready.policies![k][0].id} disabled={busy} onChange={(e) => setPolicies((p) => ({ ...p, [k]: e.target.value }))}>
              {ready.policies![k].map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField>)}
          </>}
        </>}
      </div>
    </Dialog>
  );
}
