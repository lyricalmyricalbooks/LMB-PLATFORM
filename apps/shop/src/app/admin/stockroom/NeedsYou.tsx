// Tax & Bookkeeping › Overview › Needs you (plan v3, 5 December 2026). One list on top of the Overview: bills, bank
// lines to match, receipts missing, costs noted or maybe missing, and category checks. Each row has one button; the ⋯
// holds the rest (set aside, remind me later, Ask my bookkeeper). Tags filter by kind, and See all opens every row in a
// side panel. The rows come from needsYou.ts; nothing here invents a figure.
import { useEffect, useMemo, useRef, useState } from "react";
import { fmt } from "@stockroom/money.js";

import { ActionMenu, Drawer, EmptyState, PrimaryButton, StatusBadge } from "../riso/components";
import { askedIds, needsYouItems, needTags, withBookkeeperQuestion, type Need, type NeedKind } from "./needsYouList";
import { bankFeedApi, type BankFeedApi, type BankLine } from "./bankFeedApi";
import { defaultUpload, useLineSave, type Upload } from "./lineSave";
import { setNoReceiptNeeded } from "./taxLedger";
import { withGapNote } from "./taxGaps";
import { changeCategory } from "./taxLedger";
import type { SaveNote } from "./saveTaxCenter";
import "./money.css";

type Row = Record<string, any>;
type Input = Omit<Parameters<typeof needsYouItems>[0], "bank">;
const SHOWN = 5;
const KIND_WORD: Record<NeedKind, string> = { bank: "Bank line", receipt: "Receipt", cost: "Cost", bill: "Bill", tax: "Tax" };

export function NeedsYou({ input, taxCenter, today, onSaved, onOpen, onLogCost, onConfirmNoted, bankApi = bankFeedApi, upload = defaultUpload }: {
  input: Input; taxCenter: Row | null; today: string;
  /** Missing on the bookkeeper's read-only view: rows then only show and open. */ onSaved?: (tc: Row) => void;
  onOpen?: (page: string) => void; onLogCost?: () => void; onConfirmNoted?: (item: Row) => void;
  bankApi?: Pick<BankFeedApi, "status">; upload?: Upload;
}) {
  const [bank, setBank] = useState<BankLine[]>([]);
  useEffect(() => {
    let alive = true;
    bankApi.status().then((v) => { if (alive && v.addOn.on) setBank(v.waiting); }).catch(() => {});
    return () => { alive = false; };
  }, [bankApi]);
  const items = useMemo(() => needsYouItems({ ...input, bank }), [input, bank]);
  const tags = needTags(items);
  const [tag, setTag] = useState<NeedKind | "all">("all");
  const shown = tag === "all" ? items : items.filter((i) => i.kind === tag);
  const [all, setAll] = useState(false);
  const [note, setNote] = useState<SaveNote | null>(null);
  const asked = askedIds(taxCenter);

  if (!items.length) {
    return (
      <section className="rp-card rp-needs" data-done="">
        <EmptyState inline title="Nothing needs you" description="Bank lines, receipts and costs to check show up here." />
      </section>
    );
  }
  const tagRow = tags.length > 1 && (
    <div className="rp-needs-tags" role="group" aria-label="Show">
      {[{ id: "all" as const, label: "All", count: items.length }, ...tags].map((t) => (
        <button key={t.id} type="button" className="rp-needs-tag" aria-pressed={tag === t.id} onClick={() => setTag(t.id)}>
          {t.label}{t.id !== "all" && <span> {t.count}</span>}
        </button>
      ))}
    </div>
  );
  const list = (rows: Need[]) => (
    <ul className="rp-needs-list">
      {rows.map((n) => <NeedRow key={n.id} need={n} asked={asked.has(n.id)} today={today} onSaved={onSaved} onNote={setNote} onOpen={onOpen}
        onLogCost={onLogCost} onConfirmNoted={onConfirmNoted} upload={upload} />)}
    </ul>
  );
  return (
    <section className="rp-card rp-needs" aria-labelledby="needs-you-title">
      <div className="rp-needs-head">
        <h2 id="needs-you-title">Needs you <span>· {items.length}</span></h2>
        {tagRow}
      </div>
      {list(shown.slice(0, SHOWN))}
      {shown.length > SHOWN && (
        <div className="rp-needs-more"><button type="button" onClick={() => setAll(true)}>See all {shown.length}</button></div>
      )}
      {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
      <Drawer open={all} onClose={() => setAll(false)} title={`Needs you · ${shown.length}`}>
        {list(shown)}
      </Drawer>
    </section>
  );
}

function NeedRow({ need: n, asked, today, onSaved, onNote, onOpen, onLogCost, onConfirmNoted, upload }: {
  need: Need; asked: boolean; today: string; onSaved?: (tc: Row) => void; onNote: (n: SaveNote) => void;
  onOpen?: (page: string) => void; onLogCost?: () => void; onConfirmNoted?: (item: Row) => void; upload: Upload;
}) {
  const { busy, run, attach } = useLineSave(onSaved || (() => {}), onNote);
  const picker = useRef<HTMLInputElement>(null);
  const r = n.ref;
  const can = !!onSaved;
  const main = (() => {
    if (!can) return null;
    if (n.kind === "receipt") return <>
      <PrimaryButton size="sm" disabled={busy} onClick={() => picker.current?.click()}>Attach</PrimaryButton>
      <input ref={picker} type="file" accept="image/*,application/pdf" hidden aria-label={`Receipt for ${n.title}`}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void attach(r.id, f, upload); }} />
    </>;
    if (n.kind === "cost" && r.noted && onConfirmNoted) return <PrimaryButton size="sm" onClick={() => onConfirmNoted(r)}>Log cost</PrimaryButton>;
    if (n.kind === "cost" && onLogCost) return <PrimaryButton size="sm" onClick={onLogCost}>Log cost</PrimaryButton>;
    if (n.kind === "tax" && r.canMove) return <PrimaryButton size="sm" disabled={busy}
      onClick={() => void run((tc) => changeCategory(tc, r.expenseId, r.suggestedCategory), `Moved to ${r.suggestedCategory}.`)}>Move</PrimaryButton>;
    if (n.kind === "bank") return <PrimaryButton size="sm" onClick={() => onOpen?.("reconcile")}>Match</PrimaryButton>;
    return <PrimaryButton size="sm" onClick={() => onOpen?.("expenses")}>Open</PrimaryButton>;
  })();
  const more = can ? [
    n.kind === "receipt" && { label: "No receipt needed", onSelect: () => void run((tc) => setNoReceiptNeeded(tc, r.id, true), "Marked as needing no receipt.") },
    (n.kind === "tax" || (n.kind === "cost" && r.gap)) && { label: n.kind === "tax" ? "Not a mistake" : "Not missing", onSelect: () => void run((tc) => withGapNote(tc, String(r.id), "dismiss"), "Set aside.") },
    (n.kind === "tax" || (n.kind === "cost" && r.gap)) && { label: "Remind me in 30 days", onSelect: () => void run((tc) => withGapNote(tc, String(r.id), "snooze"), "We'll remind you in 30 days.") },
    !asked && { label: "Ask my bookkeeper", onSelect: () => void run((tc) => withBookkeeperQuestion(tc, n, today), "Your bookkeeper will see this question.") },
  ].filter(Boolean) as Array<{ label: string; onSelect: () => void }> : [];
  return (
    <li className="rp-needs-row">
      <span className="rp-needs-kind">{KIND_WORD[n.kind]}</span>
      <div className="rp-needs-main"><strong>{n.title}</strong><small>{n.detail}{asked && <> · <StatusBadge glyph={false}>Asked</StatusBadge></>}</small></div>
      <span className="rp-needs-amt">{n.amount == null ? "" : `${n.amount > 0 ? "+" : "−"}${fmt(Math.abs(n.amount), n.currency)}`}</span>
      <span className="rp-needs-act">{main}</span>
      <span className="rp-needs-dots">{more.length > 0 && <ActionMenu label={`More for ${n.title}`} actions={more} />}</span>
    </li>
  );
}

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
