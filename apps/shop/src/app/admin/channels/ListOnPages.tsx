// Channels › Amazon › List: Amazon keeps one page for each product, so the owner says which page each choice is. A barcode
// finds it by itself; otherwise they pick from pictures, or look with other words, a barcode or a link. One choice is open
// at a time. A choice they leave out stays off Amazon. Several picked products follow each other in the same window.
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { adminApi } from "../api";
import { plainError } from "../plainError";
import { productPhoto as photoOf } from "../productPhoto";
import { Photo } from "../riso/board";
import { Dialog, PrimaryButton, SecondaryButton, SelectField, TextField } from "../riso/components";
import { samePage, type Listing, type Market, type MarketReady, type PageChoice, type PreparedPages, type SoldPage } from "./market";

/** One product page there, to tick. */
function PageRow({ group, page, picked, disabled, name, onPick }: { group: string; page: SoldPage; picked: boolean; disabled: boolean; name: string; onPick: () => void }) {
  return (
    <li data-on={picked || undefined}>
      <label><input type="radio" name={group} checked={picked} disabled={disabled} onChange={onPick} /><Photo src={page.photo} name={page.title} size={56} />
        <span className="ch-name"><strong>{page.title}</strong>{page.by && <em>{page.by}</em>}</span></label>
      <a href={page.link} target="_blank" rel="noopener noreferrer" aria-label={`See ${page.title} on ${name}`}><ExternalLink size={17} aria-hidden /></a>
    </li>
  );
}

export function ListOnPages({ market, ids, books, listings, ready, price, onListed, onClose }: {
  market: Market; ids: string[]; books: Map<string, any>; listings: Map<string, Listing>; ready: MarketReady; price: (n: number) => string;
  onListed: (listing: Listing) => void; onClose: (listed: number) => void;
}) {
  const group = useId();
  const [at, setAt] = useState(0);
  const [found, setFound] = useState<PreparedPages | null>(null);
  const [failed, setFailed] = useState("");
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [words, setWords] = useState("");
  const [looking, setLooking] = useState(false);
  const [nothing, setNothing] = useState(false);
  const [condition, setCondition] = useState<"new" | "used">("new");
  const [saving, setSaving] = useState(false);
  const [refused, setRefused] = useState("");
  const listed = useRef(0);
  const turn = useRef(0);

  const id = ids[at];
  const book = books.get(id);
  const before = listings.get(id);
  const up = before?.state === "on";
  const name = String(book?.title || before?.title || "this product");
  const busy = saving || looking;

  const start = async () => {
    const mine = ++turn.current;
    setFailed("");
    try {
      const pages = Object.fromEntries((before?.lines || []).flatMap((l) => (l.page ? [[l.variantId, l.page]] : [])));
      const answer = await adminApi.marketplaces("prepare", { place: market.id, productId: id, pages, condition: before?.condition || "new" }) as unknown as PreparedPages;
      if (mine !== turn.current) return;
      setFound(answer);
      setPicked(Object.fromEntries(answer.choices.filter((c) => c.sure && c.page).map((c) => [c.variantId, c.page])));
      setOpenId(answer.choices.find((c) => !c.sure)?.variantId ?? null);
    } catch (err) { if (mine === turn.current) setFailed(plainError(err, "It couldn't be looked up")); }
  };
  useEffect(() => {
    setFound(null); setPicked({}); setOpenId(null); setWords(""); setNothing(false); setRefused(""); setLooking(false);
    setCondition(before?.condition || "new");
    void start();
    return () => { turn.current += 1; };
  }, [id]);

  const look = async (choice: PageChoice) => {
    const mine = turn.current;
    setLooking(true); setNothing(false); setRefused("");
    try {
      const answer = await adminApi.marketplaces("prepare", { place: market.id, productId: id, variantId: choice.variantId, words: words.trim(), condition }) as unknown as PreparedPages;
      if (mine !== turn.current) return;
      const pages = answer.choices[0]?.pages || [];
      if (!pages.length) { setNothing(true); return; }
      setFound((f) => f && { ...f, choices: f.choices.map((c) => (c.variantId === choice.variantId ? { ...c, pages } : c)) });
      setPicked((p) => (pages.some((x) => x.page === p[choice.variantId]) ? p : { ...p, [choice.variantId]: "" }));
    } catch (err) { if (mine === turn.current) setRefused(plainError(err, "It couldn't be looked up")); }
    finally { if (mine === turn.current) setLooking(false); }
  };
  const show = (variantId: string | null) => { setOpenId(variantId); setWords(""); setNothing(false); };
  const pick = (choice: PageChoice, page: string) => {
    const now = { ...picked, [choice.variantId]: page };
    setPicked(now); setRefused("");
    // On to the next one still to pick; the last one stays open so nothing jumps away.
    const next = found?.choices.find((c) => c.variantId !== choice.variantId && !now[c.variantId]);
    if (next && found!.choices.length > 1) show(next.variantId);
  };

  const next = () => { if (at + 1 < ids.length) setAt(at + 1); else onClose(listed.current); };
  const chosen = found?.choices.filter((c) => picked[c.variantId]) || [];
  const twice = found ? samePage(found.choices, picked) : "";
  const closed = found && chosen.map((c) => found.closed[picked[c.variantId]]).find(Boolean);
  const canList = chosen.length > 0 && !twice && !closed && !busy;
  const pageOf = (c: PageChoice) => c.pages.find((p) => p.page === picked[c.variantId]);

  const list = async () => {
    if (!canList) return;
    setSaving(true); setRefused("");
    try {
      const { listing } = await adminApi.marketplaces("list", { place: market.id, productId: id, condition, pages: Object.fromEntries(chosen.map((c) => [c.variantId, picked[c.variantId]])) });
      if (listing) onListed(listing);
      listed.current += 1;
      setSaving(false);
      next();
    } catch (err) { setRefused(plainError(err, "It wasn't listed")); setSaving(false); }
  };

  const several = (found?.choices.length || 0) > 1;
  const counted = chosen.length ? chosen : found?.choices || [];
  const prices = counted.map((c) => c.price);
  const copies = counted.reduce((n, c) => n + c.quantity, 0);
  const options = (choice: PageChoice) => (
    <div className="mk-pick">
      {choice.pages.length > 0 && <ul aria-label={several ? `${choice.name} on ${market.name}` : `On ${market.name}`}>{choice.pages.map((p) => (
        <PageRow key={p.page} group={`${group}${choice.variantId}`} page={p} name={market.name} picked={picked[choice.variantId] === p.page} disabled={busy} onPick={() => pick(choice, p.page)} />))}
        {several && picked[choice.variantId] && <li><label className="mk-none"><input type="radio" name={`${group}${choice.variantId}`} checked={false} disabled={busy} onChange={() => pick(choice, "")} /><span className="ch-name"><strong>None of these, leave it out</strong></span></label></li>}</ul>}
      <form className="mk-search" onSubmit={(e) => { e.preventDefault(); if (words.trim()) void look(choice); }}>
        <TextField label={choice.pages.length ? "Not there? Look for it" : `Look for it on ${market.name}`} value={words} maxLength={200} placeholder="Name, barcode or link" disabled={busy}
          error={nothing ? `${market.name} found nothing for that` : undefined} onChange={(e) => { setWords(e.target.value); setNothing(false); }} />
        <SecondaryButton type="submit" disabled={busy || !words.trim()}>{looking ? "Looking…" : "Find"}</SecondaryButton></form>
    </div>
  );
  return (
    <Dialog open onClose={() => { if (!saving) onClose(listed.current); }} title={up ? `Change it on ${market.name}` : `Sell it on ${market.name}`} appearance="light"
      description={ids.length > 1 ? `${at + 1} of ${ids.length}` : undefined}
      footer={<>
        <SecondaryButton disabled={saving} onClick={() => (ids.length > 1 ? next() : onClose(listed.current))}>{ids.length > 1 ? "Skip" : "Cancel"}</SecondaryButton>
        <PrimaryButton disabled={!canList} onClick={() => { void list(); }}>{saving ? (up ? "Saving…" : "Listing…") : up ? "Save" : at + 1 < ids.length ? "List it, then the next" : "List it"}</PrimaryButton>
      </>}>
      <div className="mk-form">
        <div className="mk-what"><Photo src={photoOf(book)} name={name} size={64} />
          <span className="ch-name"><strong>{name}</strong><em>{found ? (prices.length ? `${new Set(prices).size > 1 ? "from " : ""}${price(Math.min(...prices))} on ${market.name}, ${copies.toLocaleString("en-CA")} for sale` : "") : failed ? "" : `Looking for it on ${market.name}…`}</em></span></div>
        {failed ? <div className="ad-need"><p role="alert">{failed}</p><SecondaryButton size="sm" onClick={() => { void start(); }}>Try again</SecondaryButton></div>
          : !found ? <div className="mk-wait" aria-hidden="true"><i /><i /><i /></div> : <>
          {refused && <div className="ad-need"><p role="alert">{refused}</p></div>}
          {twice && <div className="ad-need"><p role="alert">{twice} is on the same page as another choice. Pick a different one for each.</p></div>}
          {closed && <div className="ad-need"><p role="alert">{closed.ask ? `${market.name} wants to approve you for this page first.` : closed.said}</p>
            {closed.link && <a className="rp-btn rp-btn-secondary rp-btn-sm" href={closed.link} target="_blank" rel="noopener noreferrer">{closed.ask ? `Ask ${market.name}` : "See why"}</a>}</div>}
          <section className="mk-pages" aria-label={`Which one is it on ${market.name}?`}>
            <h3>Which one is it on {market.name}?</h3>
            {several ? <ul className="mk-choices">{found.choices.map((c) => {
              const isOpen = openId === c.variantId;
              return (
                <li key={c.variantId}>
                  <button type="button" aria-expanded={isOpen} disabled={busy} onClick={() => show(isOpen ? null : c.variantId)}>
                    <span className="ch-name"><strong>{c.name}</strong><em>{pageOf(c)?.title || (picked[c.variantId] ? "Picked" : "Not picked, so it stays off")}</em></span><ChevronDown size={18} aria-hidden /></button>
                  {isOpen && options(c)}
                </li>
              );
            })}</ul> : found.choices.map((c) => <div key={c.variantId}>{options(c)}</div>)}
          </section>
          <SelectField label="Condition" value={condition} disabled={busy} onChange={(e) => setCondition(e.target.value === "used" ? "used" : "new")}><option value="new">New</option><option value="used">Used, good</option></SelectField>
          {(ready.addLink || found.addLink) && <p className="mk-line">Not on {market.name} yet? <a href={found.addLink || ready.addLink} target="_blank" rel="noopener noreferrer">Add it there first</a>, then come back.</p>}
        </>}
      </div>
    </Dialog>
  );
}
