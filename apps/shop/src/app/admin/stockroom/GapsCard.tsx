// Tax centre › Costs that may be missing: the old app's gap list and category checks, each with Remind me later
// (30 days) and Not a gap, "Move to …" for a business cost, and Show hidden to bring every set-aside one back.
import { useState } from "react";
import { sellsBooks } from "../../../shared/shopSells";
import { useShopSells } from "../shopWords";
import { gapTitle } from "./needsYouList";

import { ActionMenu, EmptyState, GhostButton, PrimaryButton, SecondaryButton, SectionCard, StatusBadge } from "../riso/components";
import { Photo, RowPic } from "../riso/board";
import { usePhotoFinder } from "../productPhotos";
import { costIcon } from "./costIcon";
import { saveTaxCenter, type SaveNote } from "./saveTaxCenter";
import { changeCategory } from "./taxLedger";
import { openMismatches, withGapNote, withGapNotesCleared, type GapAction } from "./taxGaps";

type Row = Record<string, any>;
type Gap = { id: string; title: string; category: string; detail: string; estimate: number | null };

/** Rows shown before "Show all": a shop with many products has one row for each without a cost. */
const FIRST = 5;

export function GapsCard({ gaps, hidden, books, states, taxCenter, today, money, onSaved, onAdd, tone }: {
  gaps: Gap[]; hidden: number; books: Record<string, Row>; states: Record<string, Row>; taxCenter: Row | null; today: string;
  money: (n: number) => string; onSaved?: (tc: Row) => void;
  /** Opens Log expense, so a cost that is missing can be added from its own row. */ onAdd?: () => void;
  /** "apricot": the coloured card that opens Bookkeeping › Expenses while something may be missing (mockup, 5 December 2026). */ tone?: "apricot";
}) {
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const printed = sellsBooks(useShopSells());
  const titleOf = (g: Gap) => gapTitle(g.title, printed);
  const photoOf = usePhotoFinder();
  // A product with no cost shows its own photo; a cost that is missing altogether shows its kind.
  const picOf = (g: Gap) => {
    const book = g.id.startsWith("no-production-cost:") ? books[g.id.slice(19)] : null;
    return book ? <Photo src={photoOf({ id: book.id, title: book.title })} name={String(book.title || "")} size={44} /> : <RowPic icon={costIcon(g.category)} tone={tone ? undefined : "apricot"} />;
  };
  const [note, setNote] = useState<SaveNote | null>(null);
  const checks = openMismatches({ books, states, taxCenter }, today);
  const hiddenCount = hidden + checks.hidden;
  const empty = !gaps.length && !checks.open.length;

  async function run(mutate: (tc: Row | null) => Row, done: string) {
    if (busy || !onSaved) return;
    setBusy(true); setNote({ tone: "busy", text: "Saving…" });
    const r = await saveTaxCenter(mutate, done);
    if (r.ok && r.taxCenter) onSaved(r.taxCenter);
    setNote(r.note); setBusy(false);
  }
  const act = (id: string, action: GapAction) =>
    void run((tc) => withGapNote(tc, id, action), action === "snooze" ? "We'll remind you in 30 days." : "Set aside.");
  // Calmer admin: each row is a short line with Add, the set-aside answer and a ⋯ for Remind me later.
  const actions = (id: string, setAside: string, add?: boolean) => onSaved && (
    <span className="rp-money-line-actions">
      {add && onAdd && <PrimaryButton size="sm" disabled={busy} onClick={onAdd}>Add</PrimaryButton>}
      <GhostButton size="sm" disabled={busy} onClick={() => act(id, "dismiss")}>{setAside}</GhostButton>
      <ActionMenu label="More for this cost" actions={[{ label: "Remind me in 30 days", onSelect: () => act(id, "snooze") }]} />
    </span>
  );

  const open = gaps.length + checks.open.length;
  // Folded only when it hides more than a row or two; the money pages' coloured card is the only one that folds.
  const fold = !!tone && !all && open > FIRST + 2;
  const shownGaps = fold ? gaps.slice(0, FIRST) : gaps;
  const shownChecks = fold ? checks.open.slice(0, Math.max(0, FIRST - gaps.length)) : checks.open;
  const showHidden = onSaved && hiddenCount > 0 && { label: `Show ${hiddenCount} set aside`, onSelect: () => void run(withGapNotesCleared, "Everything set aside is back.") };
  return (
    <div className="rp-gaps" data-tone={tone && !empty ? tone : undefined}>
    <SectionCard title="Costs that may be missing" description={tone ? undefined : "Gaps in your own records, not tax advice."} flush={empty} collapsible={false}
      actions={tone
        ? <span className="rp-gaps-head">{open ? `${open} to check` : null}{showHidden && <ActionMenu label="More for costs that may be missing" actions={[showHidden]} />}</span>
        : showHidden && <SecondaryButton size="sm" disabled={busy} onClick={showHidden.onSelect}>Show hidden ({hiddenCount})</SecondaryButton>}>
      {empty
        ? <EmptyState inline title="Nothing obviously missing" description="Checked again each time you open this page." />
        : <ul className="rp-money-gaps">
            {shownGaps.map((g) => (
              <li key={g.id} className="rp-money-gap-row">
                {picOf(g)}
                <div className="rp-money-gap-main">
                  <strong>{titleOf(g)}</strong>
                  <span className="rp-money-gap-meta" title={g.detail}>{tone ? [g.estimate != null ? `About ${money(g.estimate)}` : "", g.category].filter(Boolean).join(" · ") : [g.category, g.estimate != null ? `about ${money(g.estimate)}` : "", g.detail].filter(Boolean).join(" · ")}</span>
                </div>
                {actions(g.id, "Not missing", true)}
              </li>
            ))}
            {shownChecks.map((f) => (
              <li key={f.id}>
                <strong>{f.title}</strong> <StatusBadge glyph={false}>{f.currentCategory}</StatusBadge>
                <span className="rp-money-sub"> {money(f.amount)}</span>
                <p>{f.detail}</p>
                <span className="rp-money-line-actions">
                  {onSaved && f.canMove && <SecondaryButton size="sm" disabled={busy}
                    onClick={() => void run((tc) => changeCategory(tc, f.expenseId, f.suggestedCategory), `Moved to ${f.suggestedCategory}.`)}>Move to {f.suggestedCategory}</SecondaryButton>}
                  {actions(f.id, "Not a mistake")}
                </span>
              </li>
            ))}
          </ul>}
      {fold && <button type="button" className="rp-gaps-all" onClick={() => setAll(true)}>Show all {open}</button>}
      {note && <p className="rp-sr-save" data-tone={note.tone} role={note.tone === "error" ? "alert" : "status"}>{note.text}</p>}
    </SectionCard>
    </div>
  );
}
