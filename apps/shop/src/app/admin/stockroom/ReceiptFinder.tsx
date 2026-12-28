// Tax & Bookkeeping › Expenses › Receipt finder (28 December 2026, Julian's approved drawing): a year of emailed receipts
// sent to the shop's own address in one go, read, sorted against the books, and added or attached together. Nothing is
// added until the owner says so. Sorting: receiptSort.ts. Saving: receiptSave.ts. Notes: docs/agent-notes/admin/2026-12-28-receipt-finder.md.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { Board, BoardTile, FilterTabs, ListCard } from "../riso/board";
import { ActionMenu, Drawer, EmptyState, GhostButton, LoadingState, PageActions, PageHead, PrimaryButton, SearchField, SecondaryButton, useConfirm, type MenuAction } from "../riso/components";
import { setPageCount } from "../pageCounts";
import type { CostLine } from "./costLines";
import { dayText } from "./CostsList";
import { ReceiptAuto } from "./ReceiptAuto";
import { ReceiptLook } from "./ReceiptLook";
import { ReceiptStart, type MailKind } from "./ReceiptStart";
import { gmailLink, sortReceipts, stopUsual, usualMissing, type Found, type FoundGroup } from "./receiptSort";
import { checkedAgo, senderName, type InboxView, type ReceiptInboxApi } from "./receiptInboxApi";
import { saveReceipts, type ToSave } from "./receiptSave";
import type { uploadReceipt } from "./receiptUpload";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { EXPENSE_CURRENCIES } from "./taxExpense";
import "./receipt-finder.css";

type Row = Record<string, any>;
const GROUPS: Array<{ id: FoundGroup; label: string }> = [{ id: "new", label: "New costs" }, { id: "match", label: "Matched" }, { id: "check", label: "To check" }, { id: "out", label: "Left out" }];
const STEP = 40;
const plain = (error: unknown) => (error instanceof Error && error.message ? error.message : "That didn’t work just now. Try again in a minute.");
const MAIL_KEY = "receipt-finder-mail";
const keptMail = (): MailKind => { try { const v = localStorage.getItem(MAIL_KEY); return v === "outlook" || v === "apple" || v === "other" ? v : "gmail"; } catch { return "gmail"; } };

/** "CA$1,284.60", or each currency on its own when there is more than one. */
function sums(found: Found[]): string {
  const by = new Map<string, number>();
  for (const f of found) by.set(f.form.currency, (by.get(f.form.currency) || 0) + (Number(f.form.amount) || 0));
  return [...by].map(([c, n]) => fmt(n, c)).join(" and ");
}

export function ReceiptFinder({ api, initial, lines, taxCenter, base, today, claims, onTaxCenter, onView, onClose, upload }: {
  api: ReceiptInboxApi; initial: InboxView | null; /** Every year's costs. */ lines: CostLine[]; taxCenter: Row | null; base: string; today: string; claims: boolean;
  onTaxCenter: (tc: Row) => void; /** Keeps the page behind in step. */ onView: (view: InboxView) => void; onClose: () => void; upload?: typeof uploadReceipt;
}) {
  const [view, setShown] = useState<InboxView | null>(initial);
  const [note, setNote] = useState<SaveNote | null>(null), [busy, setBusy] = useState(""), [step, setStep] = useState<{ done: number; of: number } | null>(null);
  const [tab, setTab] = useState<FoundGroup | "">(""), [query, setQuery] = useState(""), [shown, setCount] = useState(STEP);
  const [starting, setStarting] = useState(false), [looking, setLooking] = useState(false), [waited, setWaited] = useState(false), [finished, setFinished] = useState(false);
  const [auto, setAuto] = useState(false), [senders, setSenders] = useState(false), [queue, setQueue] = useState<string[]>([]), [place, setPlace] = useState({ at: 1, of: 1 });
  const [mail, setMailKind] = useState<MailKind>(keptMail);
  const [ask, confirmNode] = useConfirm();
  const alive = useRef(true), told = useRef(onView);
  told.current = onView;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const setView = useCallback((next: InboxView) => { if (alive.current) { setShown(next); told.current(next); } }, []);
  const setMail = (kind: MailKind) => { setMailKind(kind); try { localStorage.setItem(MAIL_KEY, kind); } catch { /* it only means asking again */ } };

  // The first look: what is held already, then whatever arrived since.
  useEffect(() => {
    void (async () => {
      try { const first = await api.status(); setView(first); if (first.on) setView(await api.check()); }
      catch (error) { if (alive.current) { setNote({ tone: "error", text: plain(error) }); setShown((v) => v || { available: false, on: false, address: "", checkedAt: "", gmailCode: null, waiting: [] }); } }
    })();
  }, [api, setView]);
  // A big email is read a few at a time, so it asks again until all of it is here. After "I've sent them", or while Gmail's
  // code is on its way, it also looks every little while, for a few minutes.
  const wants = !!view?.on && (!!view.more || looking || (auto && !view.gmailCode));
  useEffect(() => {
    if (!wants) return;
    let stop = false, tries = 0, before = "";
    void (async () => {
      while (!stop) {
        const next = await api.check().catch(() => null);
        if (stop) return;
        const now = next ? `${next.waiting.length}|${next.reading?.read ?? ""}` : before;
        if (next) { setView(next); if (next.waiting.length || next.more) setLooking(false); }
        if (++tries > 18 && !next?.more) { setLooking(false); setWaited(true); return; }
        await new Promise((r) => setTimeout(r, next?.more && now !== before ? 800 : next?.more ? 5000 : 16000));
        before = now;
      }
    })();
    return () => { stop = true; };
  }, [api, setView, wants]);

  const found = useMemo(() => sortReceipts({ waiting: view?.on ? view.waiting : [], lines, taxCenter, base, currencies: [base, ...EXPENSE_CURRENCIES.filter((c) => c !== base)], today, claims, money: (n, c) => fmt(n, c) }), [view, lines, taxCenter, base, today, claims]);
  const by = useMemo(() => Object.fromEntries(GROUPS.map((g) => [g.id, found.filter((f) => f.group === g.id)])) as Record<FoundGroup, Found[]>, [found]);
  const usual = useMemo(() => usualMissing(lines, today, taxCenter)[0], [lines, today, taxCenter]);
  const real = by.new.length + by.match.length + by.check.length;
  useEffect(() => { setPageCount("stockroom/expenses", "emails", real); }, [real]);
  const picked: FoundGroup = tab && (by[tab].length || query) ? tab : GROUPS.find((g) => by[g.id].length)?.id || "new";
  const looked = queue.length ? found.find((f) => f.r.id === queue[0]) : undefined;
  // One that has left the list some other way is passed over.
  useEffect(() => { if (queue.length && !looked) setQueue((q) => q.slice(1)); }, [queue, looked]);

  const run = async (what: string, call: () => Promise<InboxView>, done?: string) => {
    setBusy(what); setNote(null);
    try { const next = await call(); setView(next); if (done && alive.current) setNote({ tone: "ok", text: done }); return true; }
    catch (error) { if (alive.current) setNote({ tone: "error", text: plain(error) }); return false; }
    finally { if (alive.current) setBusy(""); }
  };
  const drop = (ids: string[]) => { const gone = new Set(ids); setShown((v) => { if (!v) return v; const next = { ...v, waiting: v.waiting.filter((r) => !gone.has(r.id)) }; if (!next.waiting.length && !next.more) setFinished(true); queueMicrotask(() => told.current(next)); return next; }); };
  const save = async (what: string, items: ToSave[]) => {
    if (busy || !items.length) return false;
    setBusy(what); setNote({ tone: "busy", text: "Saving…" });
    const r = await saveReceipts(items, taxCenter, { api, upload, onStep: (done, of) => { if (alive.current && of > 1) setStep({ done, of }); } });
    if (r.taxCenter) onTaxCenter(r.taxCenter);
    if (!alive.current) return true;
    setStep(null); setBusy(""); setNote(r.note); drop(r.saved);
    return r.saved.length > 0;
  };
  const clear = async (list: Found[], no: boolean) => {
    setBusy("clear"); setNote(null);
    try { await api.doneAll(list.map((f) => f.r.id), no); if (alive.current) { drop(list.map((f) => f.r.id)); setNote({ tone: "ok", text: list.length === 1 ? "Taken off the list. The email is still in your own inbox." : `${list.length} taken off the list. The emails are still in your own inbox.` }); } return true; }
    catch (error) { if (alive.current) setNote({ tone: "error", text: plain(error) }); return false; }
    finally { if (alive.current) setBusy(""); }
  };
  const asNew = (f: Found): ToSave => ({ id: f.r.id, name: f.name, form: f.form });
  const asMatch = (f: Found): ToSave => ({ ...asNew(f), costId: f.line!.id });
  const look = (list: Found[]) => { setNote(null); setPlace({ at: 1, of: list.length }); setQueue(list.map((f) => f.r.id)); };
  const next = () => { setQueue((q) => q.slice(1)); setPlace((p) => ({ ...p, at: p.at + 1 })); };
  const leaveOut = (f: Found) => run("sender", () => api.sender(f.r.from, "never"), `Emails from ${senderName(f.r.from)} are left out from now on.`);

  const head = (description: string) => <PageHead title="Receipt finder" description={description} back={{ label: "Expenses", onClick: onClose }} />;
  const noteLine = note && <p className="rp-sr-save rp-mo-note" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{step ? `Keeping receipt ${Math.min(step.done + 1, step.of)} of ${step.of}…` : note.text}</p>;
  if (!view) return <>{head("A year of receipts from your email, read and sorted for you.")}<LoadingState label="Opening the receipt finder…" /></>;
  if (!view.available) return <>{head("A year of receipts from your email, read and sorted for you.")}<Board label="Receipt finder"><BoardTile title="Opening soon" tone="sky" phone><p className="rp-btile-line">You’ll get an email address of your own for receipts. Send it what you have, and each one is read and sorted for you.</p></BoardTile></Board>{noteLine}</>;

  const menu: MenuAction[] = view.on ? [
    { label: "Look for new emails now", hint: checkedAgo(view.checkedAt), onSelect: () => void run("check", api.check) },
    ...(found.length && !starting ? [{ label: "Find more receipts", onSelect: () => { setStarting(true); setNote(null); } }] : []),
    ...(view.senders?.length ? [{ label: "Senders you’ve decided on", hint: String(view.senders.length), onSelect: () => setSenders(true) }] : []),
    { label: "Get a new address", onSelect: async () => { if (await ask({ title: "Get a new receipts address?", message: "The old address stops working. Anything you set to forward to it needs the new one.", confirmLabel: "Get a new address" })) void run("new", api.newAddress, "Your new address is ready. The old one no longer works."); } },
    { label: "Turn off", tone: "danger", onSelect: async () => { if (await ask({ title: "Turn off receipts by email?", message: "Receipts sent while it is off are not read. Your address is kept for when you turn it back on.", confirmLabel: "Turn off" })) void run("stop", api.stop, "Turned off. Your address is kept."); } },
  ] : [];
  const actions = view.on && <PageActions><SecondaryButton onClick={() => setAuto(true)}>Collect new ones automatically</SecondaryButton><ActionMenu label="More for the receipt finder" actions={menu} /></PageActions>;
  const more = <>
    {auto && <ReceiptAuto view={view} mail={mail} onMail={setMail} busy={busy === "code"} onCodeUsed={() => void run("code", api.codeSeen)} onClose={() => setAuto(false)} />}
    <Drawer open={senders} onClose={() => setSenders(false)} title="Senders you’ve decided on" description="What happens to their emails from now on.">
      <ul className="rp-rf-senders">{(view.senders || []).map((s) => <li key={s.from}><span><b>{s.from}</b><small>{s.rule === "never" ? "Always left out" : "Always read"}</small></span><SecondaryButton size="sm" disabled={!!busy} onClick={() => void run("sender", () => api.sender(s.from, ""))}>Decide each time</SecondaryButton></li>)}</ul>
      {!view.senders?.length && <EmptyState inline title="Nobody here" description="Each email is looked at on its own." />}
    </Drawer>
    {confirmNode}
  </>;

  if (finished && !found.length && !starting) return <>
    {head("Nothing is added until you say so.")}{actions}
    <Board label="Receipt finder"><BoardTile title="All sorted" tone="mint" art="receipt" phone>
      <p className="rp-btile-big" data-size="words">{note?.tone === "ok" ? note.text.split(". ")[0].replace(/\.$/, "") : "Every email has been dealt with"}</p>
      {note && note.tone !== "ok" && <p className="rp-btile-line" role="status">{note.text}</p>}
      <div className="rp-btile-foot"><PrimaryButton onClick={onClose}>Back to expenses</PrimaryButton><SecondaryButton onClick={() => { setStarting(true); setNote(null); }}>Find more receipts</SecondaryButton></div>
    </BoardTile></Board>{more}
  </>;
  if (starting || (!found.length && !view.more)) return <>
    {head("A year of receipts from your email, read and sorted for you.")}{actions}{noteLine}
    <ReceiptStart view={view} today={today} mail={mail} onMail={setMail} busy={!!busy} looking={looking} waited={waited} onStart={() => void run("start", api.start)}
      onSent={() => { setStarting(false); setWaited(false); setFinished(false); setLooking(true); }} onBack={starting && found.length ? () => setStarting(false) : undefined} />
    {more}
  </>;

  const q = query.trim().toLowerCase();
  const listed = by[picked].filter((f) => !q || `${f.name} ${f.form.desc} ${f.form.amount} ${f.form.cat} ${f.r.subject} ${f.why?.title || ""}`.toLowerCase().includes(q));
  // This year's, so the figure is the one the Expenses page shows.
  const thisYear = today.slice(0, 4), fits = new Set(by.match.map((f) => f.line));
  const stillMissing = lines.filter((l) => l.receipt === "missing" && l.scope === "business" && l.date.startsWith(thisYear) && !fits.has(l)).length;
  const reasons = [...new Set(by.check.map((f) => f.why?.title.toLowerCase()))].filter(Boolean).slice(0, 3) as string[];
  const turned = view.turnedDown?.[0];
  const reading = view.more ? view.reading : null;
  const rowMenu = (f: Found): MenuAction[] => [
    { label: "Look at it", onSelect: () => look([f]) },
    ...(f.group === "out" ? [] : [{ label: "Not a receipt", onSelect: () => void clear([f], true) }]),
    ...(f.r.skip === "sender" ? [{ label: "Read this sender again", onSelect: () => void run("sender", () => api.sender(f.r.from, "")) }] : [{ label: "Leave this sender out", hint: "From now on", onSelect: () => void leaveOut(f) }]),
  ];
  const button = (f: Found) => f.group === "new" ? <SecondaryButton size="sm" disabled={!!busy} aria-label={`Add ${f.form.desc} from ${f.name}`} onClick={() => void save(f.r.id, [asNew(f)])}>Add</SecondaryButton>
    : f.group === "match" ? <SecondaryButton size="sm" disabled={!!busy} aria-label={`Attach the receipt from ${f.name}`} onClick={() => void save(f.r.id, [asMatch(f)])}>Attach</SecondaryButton>
      : f.group === "check" ? <SecondaryButton size="sm" disabled={!!busy} aria-label={`Check ${f.name}`} onClick={() => look([f])}>Check</SecondaryButton>
        : f.line ? null : <SecondaryButton size="sm" busy={busy === `read:${f.r.id}`} disabled={!!busy} aria-label={`Read the email from ${f.name} anyway`} onClick={() => void run(`read:${f.r.id}`, () => api.read(f.r.id), `Read again. Look for ${f.name} under New costs or To check.`)}>Read it</SecondaryButton>;

  return <>
    {head("Nothing is added until you say so.")}{actions}
    <section className="rp-board rp-rf-top" aria-label="What was found">
      <BoardTile title={reading ? "Reading your email" : view.more ? "Still reading" : `${found.length} ${found.length === 1 ? "email" : "emails"} read`} chart="mint" phone aside={reading ? `${reading.read} of ${reading.of}` : view.more ? undefined : checkedAgo(view.checkedAt)}>
        {by.new.length ? <p className="rp-ex-total"><b>{sums(by.new)}</b> in {by.new.length} new {by.new.length === 1 ? "cost" : "costs"}</p> : <p className="rp-ex-total">{view.more ? "New costs show up here as they are read." : "No new costs to add."}</p>}
        <ul className="rp-rf-split">{GROUPS.filter((g) => by[g.id].length).map((g) => <li key={g.id} data-group={g.id} style={{ flexGrow: by[g.id].length }}><button type="button" onClick={() => { setTab(g.id); setCount(STEP); }}><i aria-hidden /><b>{by[g.id].length}</b><span>{g.label}</span></button></li>)}
          {reading && reading.of > reading.read && <li data-group="wait" style={{ flexGrow: reading.of - reading.read }}><div><i aria-hidden /><b>{reading.of - reading.read}</b><span>To read</span></div></li>}</ul>
        {(view.limited || view.full) && <p className="rp-btile-line" role="status">{view.full ? "That’s as many as fit at once. Add or clear some, and the rest are read." : "That’s 150 for today. The rest are read tomorrow, by themselves."}</p>}
        {by.new.length > 0 && <div className="rp-btile-foot"><PrimaryButton busy={busy === "all"} disabled={!!busy} onClick={() => void save("all", by.new.map(asNew))}>{by.new.length === 1 ? "Add it" : `Add all ${by.new.length}`}</PrimaryButton></div>}
      </BoardTile>
      {by.match.length > 0 && <BoardTile title={by.match.length === 1 ? "1 fits a cost with no receipt" : `${by.match.length} fit costs with no receipt`} tone="apricot" phone>
        <p className="rp-btile-line">Same shop, same amount, a few days apart. {stillMissing > 0 ? `Attach ${by.match.length === 1 ? "it" : "them"} and only ${stillMissing} ${stillMissing === 1 ? "is" : "are"} still missing for ${thisYear}.` : `Then every cost of ${thisYear} has its receipt.`}</p>
        <div className="rp-btile-foot"><SecondaryButton size="sm" busy={busy === "match"} disabled={!!busy} onClick={() => void save("match", by.match.map(asMatch))}>{by.match.length === 1 ? "Attach it" : `Attach all ${by.match.length}`}</SecondaryButton></div>
      </BoardTile>}
      {by.check.length > 0 && <BoardTile title={`${by.check.length} to check`} tone="sky" phone>
        <p className="rp-btile-line">{reasons.map((r, i) => (i ? r : r[0].toUpperCase() + r.slice(1))).join(", ")}.</p>
        <div className="rp-btile-foot"><SecondaryButton size="sm" disabled={!!busy} onClick={() => look(by.check)}>{by.check.length === 1 ? "Look at it" : "Go through them"}</SecondaryButton></div>
      </BoardTile>}
    </section>
    <ListCard label="Emails read" head={<>
      <FilterTabs<FoundGroup> label="Show" value={picked} onChange={(t) => { setTab(t); setCount(STEP); }} tabs={GROUPS.map((g) => ({ ...g, count: by[g.id].length || undefined }))} />
      <SearchField label="Search the emails" placeholder="Search" value={query} onChange={(e) => { setTab(picked); setQuery(e.target.value); }} />
    </>}>
      {noteLine}
      {turned && !q && <div className="rp-ex-twice rp-rf-ask"><div className="rp-ex-what"><b>Leave out {turned} from now on?</b><small>You’ve said “Not a receipt” to them three times.</small></div>
        <div className="rp-ex-twiceacts"><SecondaryButton size="sm" disabled={!!busy} onClick={() => void run("sender", () => api.sender(turned, "never"), `Emails from ${turned} are left out from now on.`)}>Leave them out</SecondaryButton><GhostButton size="sm" disabled={!!busy} onClick={() => void run("sender", () => api.sender(turned, ""))}>Keep reading them</GhostButton></div></div>}
      {!turned && usual && !q && <div className="rp-ex-twice rp-rf-ask"><div className="rp-ex-what"><b>No receipt from {usual.name} lately</b><small>One usually comes every month. The last was {dayText(usual.last, true)}.</small></div>
        <div className="rp-ex-twiceacts">{mail === "gmail" && <a className="rp-btn rp-btn-secondary rp-btn-sm" href={gmailLink(`"${usual.name}" after:${usual.last.replace(/-/g, "/")}`)} target="_blank" rel="noopener noreferrer">Look in Gmail</a>}
          <GhostButton size="sm" disabled={!!busy} onClick={async () => { setBusy("usual"); const r = await saveTaxCenter((tc) => stopUsual(tc, usual), "Good. We won’t ask about it again."); if (r.taxCenter) onTaxCenter(r.taxCenter); if (alive.current) { setNote(r.note); setBusy(""); } }}>It has stopped</GhostButton></div></div>}
      {picked === "out" && listed.length > 0 && <div className="rp-ex-lead"><p>These don’t look like receipts you need. They clear by themselves after 30 days.</p><SecondaryButton size="sm" busy={busy === "clear"} disabled={!!busy} onClick={() => void clear(by.out, false)}>Clear them all</SecondaryButton></div>}
      {listed.length ? <ul className="rp-ex-list">{listed.slice(0, shown).map((f) => {
        const day = f.form.date || f.r.receivedAt.slice(0, 10), known = Number(f.form.amount) > 0;
        return <li key={f.r.id} className="rp-ex-row rp-rf-row">
          <span className="rp-ex-slip" data-missing={f.group === "check" ? "" : undefined} data-none={f.group === "out" ? "" : undefined} aria-hidden><i /><i /><i /></span>
          <div className="rp-ex-what"><b><button type="button" className="rp-ex-pile" onClick={() => look([f])}>{known ? f.form.desc : f.r.subject || f.name}</button></b><small>{[f.name, dayText(day, day.slice(0, 4) !== today.slice(0, 4))].filter(Boolean).join(", ")}</small></div>
          <div className="rp-ex-mid">{f.group === "new" ? <><span className="rp-ex-tag">{f.form.cat}</span><span>{Number(f.form.taxPaid) > 0 ? `Tax ${fmt(Number(f.form.taxPaid), f.form.currency)}` : "No tax on it"}</span></>
            : f.group === "match" ? <span>Fits “{f.line!.desc || f.line!.vendor}”, {dayText(f.line!.date)}</span> : <span className="rp-ex-tag">{f.why?.title}</span>}</div>
          <div className="rp-ex-sum">{known && <b>{fmt(Number(f.form.amount), f.form.currency)}</b>}</div>
          <div className="rp-rf-acts">{button(f)}<ActionMenu label={`More for ${f.name}`} actions={rowMenu(f)} /></div>
        </li>; })}</ul>
        : <EmptyState inline sketch="rows" title={q ? "Nothing matches" : view.more ? "Still reading" : "Nothing here"} description={q ? "Try another word, or part of an amount." : view.more ? "They show up here as they are read." : "Every one of these has been dealt with."} />}
      {listed.length > shown && <div className="rp-ex-more"><SecondaryButton size="sm" onClick={() => setCount((n) => n + STEP)}>Show {Math.min(STEP, listed.length - shown)} more</SecondaryButton></div>}
    </ListCard>
    {looked && <ReceiptLook key={looked.r.id} found={looked} place={place} base={base} api={api} busy={!!busy} note={note} onClose={() => { setQueue([]); }} onSkip={next}
      onAdd={async (form, always) => { if (await save("one", [{ id: looked.r.id, name: looked.name, form, always }])) next(); }} onAttach={async () => { if (await save("one", [asMatch(looked)])) next(); }}
      onClear={async (no) => { if (await clear([looked], no)) next(); }} />}
    {more}
  </>;
}
