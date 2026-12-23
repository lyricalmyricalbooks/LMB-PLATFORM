// Bookkeeping › Receipts (mockup, 12 November 2026; calmer admin 4 December 2026): the filters (all, missing, kept,
// not needed) with their counts, the photo drop zone as the list's first card, and one card per expense of the year with where its receipt stands. Business expenses missing one get Attach receipt
// and No receipt needed; a book's own costs keep theirs on the book. Figures from expensesModel (moneyReports.ts).
import { useAiWriter } from "../shopHelper";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { fmt, fmtD } from "@stockroom/money.js";

import { EmptyState, GhostButton } from "../riso/components";
import { FilterTabs } from "../riso/board";
import { useShopWords } from "../shopWords";
import { expensesModel, type ExpenseLine } from "./moneyReports";
import { setNoReceiptNeeded } from "./taxLedger";
import { inMoneyPeriod } from "./moneyPeriod";
import { AttachReceiptButton, defaultUpload, useLineSave, type Upload } from "./lineSave";
import type { SaveNote } from "./saveTaxCenter";
import type { StockroomRecords } from "./stockroomData";
import { SHOP_CURRENCY } from "../moneySign";
import { receiptInboxApi, type ReceiptInboxApi } from "./receiptInboxApi";

type Row = Record<string, any>;
type Filter = "all" | "needs" | "filed" | "exempt";

/** What a card counts in the base currency (its own amount when no rate is saved yet). */
const baseOf = (l: ExpenseLine) => (l.baseAmount != null ? l.baseAmount : l.amount);

/** The year's receipt figures and the cards a filter shows. Pure. */
export function receiptsModel(lines: ExpenseLine[], year: string) {
  const inYear = lines.filter((l) => inMoneyPeriod(l.date, year));
  const counted = inYear.filter((l) => l.receipt !== "exempt");
  const needs = inYear.filter((l) => l.receipt === "missing");
  const filed = inYear.filter((l) => l.receipt === "attached");
  const exempt = inYear.filter((l) => l.receipt === "exempt");
  const pick = (f: Filter) => (f === "needs" ? needs : f === "filed" ? filed : f === "exempt" ? exempt : inYear);
  return { inYear, filedCount: filed.length, countedCount: counted.length, needsCount: needs.length, exemptCount: exempt.length, needsWorth: needs.reduce((s, l) => s + baseOf(l), 0), pick };
}

/** Three or more of the same receipt, standing the same way (a bill paid every month), make one pile. Pure. */
export function pileUp(lines: ExpenseLine[]): Array<ExpenseLine | { key: string; lines: ExpenseLine[] }> {
  const keyOf = (l: ExpenseLine) => [l.scope, l.itemId, l.desc.trim().toLowerCase(), l.receipt].join("|");
  const groups = new Map<string, ExpenseLine[]>();
  for (const l of lines) groups.set(keyOf(l), [...(groups.get(keyOf(l)) || []), l]);
  const done = new Set<string>();
  return lines.flatMap((l): Array<ExpenseLine | { key: string; lines: ExpenseLine[] }> => {
    const key = keyOf(l), group = groups.get(key)!;
    if (!l.desc.trim() || group.length < 3) return [l];
    if (done.has(key)) return [];
    done.add(key);
    return [{ key, lines: group }];
  });
}

const TAG = { attached: ["Kept", "mint"], missing: ["Missing", "apricot"], exempt: ["Not needed", "plain"], reference: ["Reference on file", "plain"] } as const;

function MissingButtons({ line, onSaved, onNote, upload }: { line: ExpenseLine; onSaved: (tc: Row) => void; onNote: (n: SaveNote) => void; upload: Upload }) {
  const { busy, run, attach } = useLineSave(onSaved, onNote);
  return (
    <span className="rp-rc-actions">
      <AttachReceiptButton desc={line.desc} busy={busy} onFile={(f) => void attach(line.id, f, upload)} />
      <GhostButton size="sm" disabled={busy} aria-label={`${line.desc || "This expense"} needs no receipt`}
        onClick={() => void run((tc) => setNoReceiptNeeded(tc, line.id, true), "Marked as needing no receipt.")}>No receipt needed</GhostButton>
    </span>
  );
}

/** "Drop receipts here": a receipt photo dropped or picked opens Log expense with the photo read (receiptRead.ts). */
/** "2026-04-01" reads "Apr 1, 2026", like the dates in Waiting for you beside it (8 December 2026 polish). */
function receiptDate(d: unknown): string {
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  }
  return fmtD(d);
}

/** A long receipts address may wrap after "@" or a dot, never in the middle of a word. */
function breakableAddress(address: string) {
  return address.split(/(?<=[@.+])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>);
}

function DropZone({ onPhoto, address }: { onPhoto: (file: File) => void; address?: string }) {
  const picker = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (f: File | undefined) => { if (f && f.type.startsWith("image/")) onPhoto(f); };
  return (
    <button type="button" className="rp-rc-drop" data-over={over || undefined} onClick={() => picker.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}>
      <span className="rp-rc-drop-icon" aria-hidden="true"><Camera size={24} /></span>
      <strong>Drop a receipt photo</strong>
      {address ? <span>or forward it to <span className="rp-rc-address">{breakableAddress(address)}</span></span> : <span>We read the shop, date and amount for you.</span>}
      <input ref={picker} type="file" accept="image/*" hidden aria-label="Receipt photo" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
    </button>
  );
}

function Pile({ lines, onOpen }: { lines: ExpenseLine[]; onOpen: () => void }) {
  const [first] = lines;
  const [word, tone] = TAG[first.receipt];
  const days = lines.map((l) => l.date).filter(Boolean).sort();
  const slip = <span className="rp-rc-slip"><i /><i /><i /><b>{fmt(first.amount, first.currency)}</b></span>;
  return (
    <li className="rp-rc-card rp-rc-pile"><div>
      <div className="rp-rc-thumb" data-is={first.receipt} aria-hidden="true">{slip}{slip}<em>×{lines.length}</em></div>
      <div className="rp-rc-head"><strong>{first.desc}</strong></div>
      <div className="rp-rc-foot">
        <span className="rp-rc-meta">{days.length ? `${lines.length} since ${receiptDate(days[0])}` : `${lines.length} of these`}</span>
        <span className="rp-rc-tag" data-tone={tone}>{word}</span>
      </div>
      <span className="rp-rc-actions"><GhostButton size="sm" onClick={onOpen} aria-label={`Show all ${lines.length} for ${first.desc}`}>Show all {lines.length}</GhostButton></span>
    </div></li>
  );
}

export function ReceiptsGrid({ records, year, onSaved, upload = defaultUpload, onPhoto, inbox = receiptInboxApi }: {
  records: StockroomRecords; year: string; onSaved?: (taxCenter: Row) => void; upload?: Upload; inbox?: Pick<ReceiptInboxApi, "status">;
  /** Opens Log expense with a receipt photo to read; no drop zone without it. */ onPhoto?: (file: File) => void;
}) {
  const aiOn = useAiWriter();
  const w = useShopWords();
  const model = useMemo(() => receiptsModel(expensesModel(records).lines, year), [records, year]);
  const base = String(((records.taxCenter || {}) as Row).settings?.baseCurrency || SHOP_CURRENCY);
  const [filter, setFilter] = useState<Filter>("all");
  const [note, setNote] = useState<SaveNote | null>(null);
  // The receipts email address, when receipts by email is on: the drop zone names it (mockup, 5 December 2026).
  const [address, setAddress] = useState("");
  useEffect(() => {
    if (!onPhoto) return;
    let alive = true;
    inbox.status().then((v) => { if (alive && v.available && v.on) setAddress(v.address); }).catch(() => {});
    return () => { alive = false; };
  }, [inbox, !!onPhoto]); // eslint-disable-line react-hooks/exhaustive-deps
  const cards = model.pick(filter);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  // Dropping a photo is for having it read, so without the reading help there is nothing to drop it on.
  const offerDrop = onPhoto && (aiOn || address) ? onPhoto : null;
  return (
    <div className="rp-rc">
      {/* All, Missing, Kept and Not needed: the picked one filters the cards. Nothing to filter, no filters. */}
      {model.inYear.length > 0 && <div className="rp-ftabs-bar">
        <FilterTabs<Filter> label="Show receipts" value={filter} onChange={(f) => { setFilter(f); setOpened(new Set()); }} tabs={[
          { id: "all", label: "All receipts", count: model.inYear.length },
          { id: "needs", label: "Missing", count: model.needsCount },
          { id: "filed", label: "Kept", count: model.filedCount },
          { id: "exempt", label: "Not needed", count: model.exemptCount },
        ]} />
        {model.needsCount > 0 && <span className="rp-rc-worth">Missing ones are worth about {fmt(model.needsWorth, base)}</span>}
      </div>}
      {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
      {cards.length ? (
        <ul className="rp-rc-grid">
          {offerDrop && <li className="rp-rc-card rp-rc-card-drop"><DropZone onPhoto={offerDrop} address={address} /></li>}
          {pileUp(cards).flatMap((p) => ("lines" in p && opened.has(p.key) ? p.lines : [p])).map((l) => {
            if ("lines" in l) return <Pile key={l.key} lines={l.lines} onOpen={() => setOpened((o) => new Set(o).add(l.key))} />;
            const [word, tone] = TAG[l.receipt];
            return (
              <li key={l.key} className="rp-rc-card">
                <div className="rp-rc-thumb" data-is={l.receipt} aria-hidden="true">
                  <span className="rp-rc-slip"><i /><i /><i /><b>{fmt(l.amount, l.currency)}</b></span>
                  {l.receiptCount > 1 && <em>×{l.receiptCount}</em>}
                </div>
                <div className="rp-rc-head">
                  <strong>{l.desc || "(no description)"}</strong>
                  <span className="rp-rc-amount">{fmt(l.amount, l.currency)}</span>
                </div>
                <div className="rp-rc-foot">
                  <span className="rp-rc-meta" title={[l.cat, l.scope === "item" ? l.itemTitle : ""].filter(Boolean).join(" · ")}>{[l.date ? receiptDate(l.date) : "", l.scope === "item" ? l.itemTitle : ""].filter(Boolean).join(" · ")}</span>
                  <span className="rp-rc-tag" data-tone={tone}>{word}</span>
                </div>
                {l.receipt === "missing" && l.scope === "business" && onSaved && <MissingButtons line={l} onSaved={onSaved} onNote={setNote} upload={upload} />}
                {l.receipt === "missing" && l.scope === "item" && <span className="rp-rc-meta">{w("Attach it on the book's own page.")}</span>}
              </li>
            );
          })}
        </ul>
      ) : offerDrop && !model.inYear.length ? <DropZone onPhoto={offerDrop} address={address} />
        : <EmptyState inline title={model.inYear.length ? (filter === "needs" ? "No receipts missing" : "Nothing here") : `No expenses in ${year}`} description={model.inYear.length && filter !== "all" ? "Pick All receipts to see every one." : undefined} />}
    </div>
  );
}
