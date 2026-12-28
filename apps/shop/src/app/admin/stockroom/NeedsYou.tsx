// Tax & Bookkeeping › Overview › Do these next (round two, 24 December 2026; was Needs you). Everything that waits, folded
// into up to four jobs (overviewFigures.ts nextJobs); See all opens every bill, bank line, receipt, cost and check in a side
// panel, each with its one button, the ⋯ with the rest (set aside, remind me later, Ask my bookkeeper) and tags by kind. The rows come from needsYou.ts; nothing here invents a figure.
import { Camera, Landmark, Percent, ReceiptText, Tag, Users, type LucideIcon } from "lucide-react";
import { BoardTile, RowPic } from "../riso/board";
import { nextJobs, type Job } from "./overviewFigures";
import { useEffect, useMemo, useRef, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { ActionMenu, Dialog, Drawer, EmptyState, PrimaryButton, SecondaryButton, SelectField, StatusBadge, TextField } from "../riso/components";
import { addRule } from "./taxRules";
import { EXPENSE_CATEGORIES } from "./taxExpense";
import { saveTaxCenter } from "./saveTaxCenter";
import { askedIds, canRule, canSetAside, needsYouItems, needTags, ruleWordsFrom, withBookkeeperQuestion, type Need, type NeedKind } from "./needsYouList";
import { bankFeedApi, type BankFeedApi, type BankLine } from "./bankFeedApi";
import { receiptInboxApi, type ReceiptInboxApi, type WaitingReceipt } from "./receiptInboxApi";
import { defaultUpload, useLineSave, type Upload } from "./lineSave";
import { setNoReceiptNeeded } from "./taxLedger";
import { withGapNote } from "./taxGaps";
import { changeCategory } from "./taxLedger";
import type { SaveNote } from "./saveTaxCenter";
import { useShopWords } from "../shopWords";
import { useReceiptFinder } from "../featuresApi";
import { handOver } from "../helper/handOver";
import "./money.css";

type Row = Record<string, any>;
type Input = Omit<Parameters<typeof needsYouItems>[0], "bank">;
const SHOWN = 4;
const KIND_PIC: Record<NeedKind, LucideIcon> = { bank: Landmark, receipt: Camera, cost: Tag, bill: ReceiptText, tax: Percent };
const KIND_WORD: Record<NeedKind, string> = { bank: "Bank line", receipt: "Receipt", cost: "Cost", bill: "Bill", tax: "Tax" };

const openFinder = (onOpen?: (page: string) => void) => { handOver("receipt-finder", true); onOpen?.("expenses"); };

export function NeedsYou({ input, taxCenter, today, onSaved, onOpen, onLogCost, onConfirmNoted, bankApi = bankFeedApi, inboxApi = receiptInboxApi, onEmailed, upload = defaultUpload, show, owing }: {
  input: Input; /** Makers owed their shares. */ owing?: Parameters<typeof nextJobs>[1]; taxCenter: Row | null; today: string;
  /** Missing on the bookkeeper's read-only view: rows then only show and open. */ onSaved?: (tc: Row) => void;
  onOpen?: (page: string) => void; onLogCost?: () => void; onConfirmNoted?: (item: Row) => void;
  bankApi?: Pick<BankFeedApi, "status">; upload?: Upload;
  inboxApi?: Pick<ReceiptInboxApi, "status">; /** Opens Log expense filled from an emailed receipt. */ onEmailed?: (r: WaitingReceipt) => void;
  /** A figure on the Overview asks to see one kind ("4 without a receipt" opens Receipts); the number changes on each ask. */ show?: { kind: NeedKind; n: number };
}) {
  const w = useShopWords();
  const [bank, setBank] = useState<BankLine[]>([]);
  useEffect(() => {
    let alive = true;
    bankApi.status().then((v) => { if (alive) setBank(v.waiting); }).catch(() => {});
    return () => { alive = false; };
  }, [bankApi]);
  const [emailed, setEmailed] = useState<WaitingReceipt[]>([]);
  useEffect(() => {
    let alive = true;
    inboxApi.status().then((v) => { if (alive && v.on) setEmailed(v.waiting); }).catch(() => {});
    return () => { alive = false; };
  }, [inboxApi]);
  // With the receipt finder they are one job: it reads, sorts and adds them together.
  const finder = useReceiptFinder() && !!onOpen;
  const items = useMemo(() => needsYouItems({ ...input, bank, emailed, together: finder }), [input, bank, emailed, finder]);
  const tags = needTags(items);
  const [all, setAll] = useState(false);
  const [tag, setTag] = useState<NeedKind | "all">("all");
  useEffect(() => { if (show) { setTag(show.kind); setAll(true); } }, [show?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ruleFor, setRuleFor] = useState<Need | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busyAll, setBusyAll] = useState(false);
  const shown = tag === "all" ? items : items.filter((i) => i.kind === tag);
  const [note, setNote] = useState<SaveNote | null>(null);
  const asked = askedIds(taxCenter);

  const jobs = nextJobs(items, owing);
  if (!jobs.length) {
    return <BoardTile title="Do these next" className="rp-ov-next" phone>
      <div className="rp-ov-caught"><EmptyState inline title="You're all caught up" description="Bills, bank lines, receipts and costs to check show up here." /></div>
    </BoardTile>;
  }
  const open = (kind: NeedKind | "all") => { setTag(kind); setAll(true); };
  // A job goes straight to its place when it has one; the rest open the list at their kind.
  const start = (j: Job) => {
    if (j.need?.ref.finder) return openFinder(onOpen);
    if (j.need?.ref.emailed && onEmailed) return onEmailed(j.need.ref as WaitingReceipt);
    if (j.need?.ref.noted && onConfirmNoted) return onConfirmNoted(j.need.ref);
    if (j.need?.ref.gap && onLogCost) return onLogCost();
    const page = j.id === "salestax" ? "taxcenter" : j.id === "bill" ? "expenses" : j.id === "bank" ? "reconcile" : j.id === "makers" ? "artists" : "";
    if (page && onOpen) return onOpen(page);
    open(j.kind);
  };
  const tagRow = tags.length > 1 && (
    <div className="rp-needs-tags" role="group" aria-label="Show">
      {[{ id: "all" as const, label: "All", count: items.length }, ...tags].map((t) => (
        <button key={t.id} type="button" className="rp-needs-tag" aria-pressed={tag === t.id} onClick={() => setTag(t.id)}>
          {t.label}{t.id !== "all" && <span> {t.count}</span>}
        </button>
      ))}
    </div>
  );
  const list = (rows: Need[], pick = false) => (
    <ul className="rp-needs-list">
      {rows.map((n) => <NeedRow key={n.id} need={n} asked={asked.has(n.id)} today={today} onSaved={onSaved} onNote={setNote} onOpen={onOpen}
        onLogCost={onLogCost} onConfirmNoted={onConfirmNoted} onEmailed={onEmailed} upload={upload} onRule={setRuleFor}
        picked={pick && onSaved ? picked.has(n.id) : undefined} onPick={(on) => setPicked((p) => { const x = new Set(p); if (on) x.add(n.id); else x.delete(n.id); return x; })} />)}
    </ul>
  );
  // See all › pick several: one save for every picked row (Ask my bookkeeper, or set aside where that fits).
  const chosen = items.filter((i) => picked.has(i.id));
  async function together(mutate: (tc: Row | null, n: Need) => Row, rows: Need[], done: string) {
    if (!onSaved || !rows.length || busyAll) return;
    setBusyAll(true); setNote({ tone: "busy", text: "Saving…" });
    const r = await saveTaxCenter((tc) => rows.reduce<Row>((acc, n) => mutate(acc, n), tc || {}), done);
    if (r.ok && r.taxCenter) { onSaved(r.taxCenter); setPicked(new Set()); }
    setNote(r.note); setBusyAll(false);
  }
  const asideRows = chosen.filter(canSetAside);
  const drawerFoot = onSaved && chosen.length > 0 ? <>
    {asideRows.length > 0 && <SecondaryButton disabled={busyAll} onClick={() => void together((tc, n) => withGapNote(tc, String(n.ref.id), "dismiss"), asideRows, `${asideRows.length} set aside.`)}>Set aside {asideRows.length}</SecondaryButton>}
    <PrimaryButton disabled={busyAll} onClick={() => void together((tc, n) => withBookkeeperQuestion(tc, n, today), chosen, "Your bookkeeper will see these questions.")}>Ask my bookkeeper about {chosen.length}</PrimaryButton>
  </> : undefined;
  return (
    <BoardTile title="Do these next" tone="apricot" className="rp-ov-next" phone>
      <ul className="rp-ov-jobs">
        {jobs.slice(0, SHOWN).map((j) => (
          <li key={j.id}>
            <RowPic icon={j.id === "makers" ? Users : KIND_PIC[j.kind]} />
            <div><strong>{w(j.title)}</strong>{j.detail && <small>{j.detail}</small>}</div>
            <PrimaryButton size="sm" aria-label={`${j.button}: ${j.title}`} onClick={() => start(j)}>{j.button}</PrimaryButton>
          </li>
        ))}
      </ul>
      {items.length > 0 && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => open("all")}>See all {items.length}</SecondaryButton></div>}
      {note && !all && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
      <Drawer open={all} onClose={() => { setAll(false); setPicked(new Set()); }} title={`Everything to do · ${shown.length}`}
        description={onSaved ? "Tick several to ask your bookkeeper or set them aside at once." : undefined} footer={drawerFoot}>
        {tagRow}
        {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
        {list(shown, true)}
      </Drawer>
      {ruleFor && onSaved && <RuleDialog need={ruleFor} onClose={() => setRuleFor(null)} onSaved={(tc, text) => { onSaved(tc); setNote({ tone: "ok", text }); setRuleFor(null); }} />}
    </BoardTile>
  );
}

function NeedRow({ need: n, asked, today, onSaved, onNote, onOpen, onLogCost, onConfirmNoted, onEmailed, upload, onRule, picked, onPick }: {
  need: Need; asked: boolean; today: string; onSaved?: (tc: Row) => void; onNote: (n: SaveNote) => void;
  onOpen?: (page: string) => void; onLogCost?: () => void; onConfirmNoted?: (item: Row) => void; onEmailed?: (r: WaitingReceipt) => void; upload: Upload;
  onRule: (n: Need) => void; /** Set in See all: the row has a tick box. */ picked?: boolean; onPick: (on: boolean) => void;
}) {
  const { busy, run, attach } = useLineSave(onSaved || (() => {}), onNote);
  const picker = useRef<HTMLInputElement>(null);
  const r = n.ref;
  const can = !!onSaved;
  const main = (() => {
    if (!can) return null;
    if (r.finder) return <PrimaryButton size="sm" onClick={() => openFinder(onOpen)}>Look at them</PrimaryButton>;
    if (n.kind === "receipt" && r.emailed) return onEmailed ? <PrimaryButton size="sm" onClick={() => onEmailed(r as WaitingReceipt)}>Log cost</PrimaryButton> : null;
    if (n.kind === "receipt") return <>
      <PrimaryButton size="sm" disabled={busy} onClick={() => picker.current?.click()}>Attach</PrimaryButton>
      <input ref={picker} type="file" accept="image/*,application/pdf" hidden aria-label={`Receipt for ${n.title}`}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void attach(r.id, f, upload); }} />
    </>;
    if (n.kind === "cost" && r.noted && onConfirmNoted) return <PrimaryButton size="sm" onClick={() => onConfirmNoted(r)}>Log cost</PrimaryButton>;
    if (n.kind === "cost" && onLogCost) return <PrimaryButton size="sm" onClick={onLogCost}>Log cost</PrimaryButton>;
    if (n.kind === "tax" && r.salesTax) return <PrimaryButton size="sm" onClick={() => onOpen?.("taxcenter")}>Open</PrimaryButton>;
    if (n.kind === "tax" && r.canMove) return <PrimaryButton size="sm" disabled={busy}
      onClick={() => void run((tc) => changeCategory(tc, r.expenseId, r.suggestedCategory), `Moved to ${r.suggestedCategory}.`)}>Move</PrimaryButton>;
    if (n.kind === "bank") return <PrimaryButton size="sm" onClick={() => onOpen?.("reconcile")}>Match</PrimaryButton>;
    return <PrimaryButton size="sm" onClick={() => onOpen?.("expenses")}>Open</PrimaryButton>;
  })();
  const more = can ? [
    n.kind === "receipt" && !r.emailed && { label: "No receipt needed", onSelect: () => void run((tc) => setNoReceiptNeeded(tc, r.id, true), "Marked as needing no receipt.") },
    canSetAside(n) && { label: n.kind === "tax" ? "Not a mistake" : "Not missing", onSelect: () => void run((tc) => withGapNote(tc, String(r.id), "dismiss"), "Set aside.") },
    canSetAside(n) && { label: "Remind me in 30 days", onSelect: () => void run((tc) => withGapNote(tc, String(r.id), "snooze"), "We'll remind you in 30 days.") },
    canRule(n) && { label: "Always file like this…", onSelect: () => onRule(n) },
    !asked && { label: "Ask my bookkeeper", onSelect: () => void run((tc) => withBookkeeperQuestion(tc, n, today), "Your bookkeeper will see this question.") },
  ].filter(Boolean) as Array<{ label: string; onSelect: () => void }> : [];
  return (
    <li className="rp-needs-row" data-pick={picked === undefined ? undefined : ""}>
      {picked !== undefined && <span className="rp-needs-pick"><input type="checkbox" aria-label={`Pick ${n.title}`} checked={picked} onChange={(e) => onPick(e.currentTarget.checked)} /></span>}
      <span className="rp-needs-kind"><RowPic icon={KIND_PIC[n.kind]} /><span className="rp-sr-only">{KIND_WORD[n.kind]}</span></span>
      <div className="rp-needs-main"><strong>{n.title}</strong><small>{n.detail}{asked && <> · <StatusBadge glyph={false}>Asked</StatusBadge></>}</small></div>
      <span className="rp-needs-amt">{n.amount == null ? "" : `${n.amount > 0 ? "+" : "−"}${fmt(Math.abs(n.amount), n.currency)}`}</span>
      <span className="rp-needs-act">{main}</span>
      <span className="rp-needs-dots">{more.length > 0 && <ActionMenu label={`More for ${n.title}`} actions={more} />}</span>
    </li>
  );
}

/** "Always file like this": a sorting rule from a Needs you row, so the next cost with these words files by itself. */
function RuleDialog({ need, onClose, onSaved }: { need: Need; onClose: () => void; onSaved: (tc: Row, text: string) => void }) {
  const [match, setMatch] = useState(ruleWordsFrom(need.ref.name || need.ref.desc || need.title));
  const start = need.ref.suggestedCategory || need.ref.cat;
  const [cat, setCat] = useState(EXPENSE_CATEGORIES.includes(start) ? start : EXPENSE_CATEGORIES[0]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true); setError("");
    let problem = "";
    const r = await saveTaxCenter((tc) => { const out = addRule(tc, { match, cat }, `r${Date.now()}`, new Date().toISOString()); if ("error" in out) { problem = out.error; return tc || {}; } return out.taxCenter; }, `New costs with “${match}” go under ${cat}.`);
    setBusy(false);
    if (problem) { setError(problem); return; }
    if (r.ok && r.taxCenter) onSaved(r.taxCenter, r.note.text); else setError(r.note.text);
  }
  return (
    <Dialog open onClose={onClose} title="Always file like this" description="New costs with these words get this category. You can change one by hand any time."
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={() => void save()}>Save rule</PrimaryButton></>}>
      <div className="rp-stack" style={{ gap: 14 }}>
      <TextField label="Words to look for" value={match} onChange={(e) => setMatch(e.currentTarget.value)} error={error || undefined} />
      <SelectField label="File under" value={cat} onChange={(e) => setCat(e.currentTarget.value)}>
        {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </SelectField>
      </div>
    </Dialog>
  );
}

export const hasQuestions = (taxCenter: Row | null) => Array.isArray(taxCenter?.bookkeeperQuestions) && taxCenter!.bookkeeperQuestions.some((q: Row) => !q.answered);

/** The accountant's Overview: the owner's open questions (Ask my bookkeeper) in place of Needs you. Read only. */
export function BookkeeperQuestions({ taxCenter }: { taxCenter: Row | null }) {
  const list: Row[] = Array.isArray(taxCenter?.bookkeeperQuestions) ? taxCenter!.bookkeeperQuestions.filter((q: Row) => !q.answered) : [];
  if (!list.length) return null;
  return (
    <section className="rp-card rp-needs" aria-labelledby="bk-questions-title">
      <div className="rp-needs-head"><h2 id="bk-questions-title">Questions for you <span>· {list.length}</span></h2></div>
      <ul className="rp-needs-list">
        {list.map((q) => (
          <li key={q.id} className="rp-needs-row" data-question="">
            <div className="rp-needs-main"><strong>{q.title}</strong><small>{[q.detail, q.askedAt && `asked ${q.askedAt}`].filter(Boolean).join(" · ")}</small></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
