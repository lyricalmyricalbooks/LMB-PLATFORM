// Tax & Bookkeeping › Tax centre › Your tax dates (round two, 24 December 2026): the next dates on one line, what is late or
// unpaid under "Now". A sales tax date opens its return; an income tax date opens a small window to tick it. The dates are
// shared/taxDates.ts, which the reminder emails read too.
import { CalendarDays } from "lucide-react";
import { useState } from "react";

import { BoardTile } from "../riso/board";
import { Dialog, PrimaryButton, SecondaryButton } from "../riso/components";
import type { TaxDate } from "../../../shared/taxDates";
import { inDays, movedWords, shortDay } from "./taxDateWords";

export type ShownDate = { key: string; now: boolean; day: string; text: string; onOpen?: () => void };
const FIRST = 5;

export function TaxDatesCard({ dates, ask, loading }: { dates: ShownDate[]; /** Shown when the income tax dates can't be worked out yet. */ ask?: { text: string; label: string; onClick: () => void }; loading?: boolean }) {
  const [all, setAll] = useState(false);
  // Many late at once would push every coming date off the line: the oldest, a count, then what comes next.
  const late = dates.filter((d) => d.now), folded = late.length > 2 && dates.length > FIRST;
  const shown = all ? dates : folded ? [late[0], { key: "more", now: true, day: "Now", text: `${late.length - 1} more to send or pay`, onOpen: () => setAll(true) }, ...dates.filter((d) => !d.now)].slice(0, FIRST) : dates.slice(0, FIRST);
  return (
    <section className="rp-board rp-tc-dates" aria-label="Your tax dates">
      <BoardTile title="Your tax dates" tone="sky" aside={dates.length > FIRST ? <button type="button" className="rp-tc-link" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? "Show fewer" : `Show all ${dates.length}`}</button> : undefined}>
        {shown.length > 0 && <ol className="rp-tc-line" data-few={shown.length < 4 || undefined} data-four={shown.length === 4 || undefined}>
          {shown.map((d) => {
            const inside = <><i aria-hidden="true" /><b>{d.day}</b><span>{d.text}</span></>;
            return <li key={d.key} data-now={d.now || undefined}>{d.onOpen ? <button type="button" onClick={d.onOpen}>{inside}</button> : <div>{inside}</div>}</li>;
          })}
        </ol>}
        {!shown.length && !ask && <p className="rp-btile-line">{loading ? "Working out your dates…" : "Nothing to send or pay in the next year."}</p>}
        {ask && <div className="rp-tc-ask" data-only={!shown.length || undefined}><p>{ask.text}</p><SecondaryButton size="sm" onClick={ask.onClick}>{ask.label}</SecondaryButton></div>}
      </BoardTile>
    </section>
  );
}

/** One income tax date: what it is, why it moved, and the tick that takes it off the line and stops its reminder. */
export function TaxDateDialog({ date, busy, onDone, onClose }: { date: TaxDate; busy: boolean; onDone?: () => void; onClose: () => void }) {
  const moved = movedWords(date.due, date.named), sent = date.kind === "send" || date.kind === "slips";
  return (
    <Dialog open onClose={onClose} size="sm" title={date.title} mark={{ icon: <CalendarDays size={20} />, tone: "sky" }}
      footer={<><SecondaryButton onClick={onClose}>{onDone ? "Not yet" : "Close"}</SecondaryButton>{onDone && <PrimaryButton busy={busy} onClick={onDone}>{sent ? "I sent it" : "I paid it"}</PrimaryButton>}</>}>
      <p className="rp-tc-say"><b>{date.late ? `It was due ${shortDay(date.due)}` : `Due ${shortDay(date.due, String(new Date().getFullYear()))}, ${inDays(date.daysLeft)}`}</b>{moved ? `, because ${moved}.` : "."}</p>
      {date.detail && <p className="rp-money-note">{date.detail}</p>}
      {onDone && <p className="rp-money-note">Once you tick it, it leaves this line and we stop reminding you.</p>}
    </Dialog>
  );
}
