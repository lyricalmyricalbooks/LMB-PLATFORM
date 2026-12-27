// The parts the pop-up windows share (24 December 2026): panels, choices as pills, a week of days with what is free on
// each, one line that says what will be saved, and the next steps once it is. Look: popup.css.
import { useId, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { IconButton } from "./components";

/** One panel of a window: a heading and its fields. */
export function Pan({ title, children }: { title?: string; children: ReactNode }) {
  const id = useId();
  return <section className="rp-pop-pan" aria-labelledby={title ? id : undefined}>{title && <h3 id={id}>{title}</h3>}{children}</section>;
}

/** Two columns of panels, one under the other on a phone. */
export function TwoCols({ left, right }: { left: ReactNode; right: ReactNode }) {
  return <div className="rp-pop rp-pop-two"><div className="rp-pop-col">{left}</div><div className="rp-pop-col">{right}</div></div>;
}

export type Chip<T extends string> = { value: T; label: ReactNode; disabled?: boolean; /** Said by a screen reader when the label alone isn't enough. */ says?: string };

/** One choice as pills. A list about the owner's own business ends with Something else. */
export function Chips<T extends string>({ label, hideLabel, options, value, onChange, round }: {
  label: string; hideLabel?: boolean; options: readonly Chip<T>[]; value: T | null; onChange: (v: T) => void; round?: boolean;
}) {
  return <ManyChips label={label} hideLabel={hideLabel} options={options} value={value === null ? [] : [value]} onToggle={onChange} round={round} />;
}

/** Any number of choices as pills (weekdays, add-ons). */
export function ManyChips<T extends string>({ label, hideLabel, options, value, onToggle, round }: {
  label: string; hideLabel?: boolean; options: readonly Chip<T>[]; value: readonly T[]; onToggle: (v: T) => void; round?: boolean;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={hideLabel ? undefined : id} aria-label={hideLabel ? label : undefined}>
      {!hideLabel && <p id={id} className="rp-pop-label">{label}</p>}
      <div className={round ? "rp-pop-round" : "rp-pop-chips"}>
        {options.map((o) => (
          <button key={o.value} type="button" className="rp-pop-chip" aria-pressed={value.includes(o.value)} aria-label={o.says} disabled={o.disabled} onClick={() => onToggle(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

/** How many, with a button either side. `of` names the thing ("How many Harbour Lights"). The box takes any text; the window checks it. */
export function Stepper({ of, value, onChange, min = 1, max, invalid }: { of: string; value: string; onChange: (v: string) => void; min?: number; max?: number | null; invalid?: boolean }) {
  const n = Math.floor(Number(value)) || 0;
  return (
    <div className="rp-pop-step">
      <button type="button" aria-label={`One fewer ${of}`} disabled={n <= min} onClick={() => onChange(String(n - 1))}><Minus size={16} aria-hidden /></button>
      <input type="number" inputMode="numeric" min={min} max={max ?? undefined} step={1} aria-label={`How many ${of}`} aria-invalid={invalid || undefined} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" aria-label={`One more ${of}`} disabled={max != null && n >= max} onClick={() => onChange(String(n + 1))}><Plus size={16} aria-hidden /></button>
    </div>
  );
}

/** What the window will save, at the left of its buttons. */
export function FootSum({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return <div className="rp-pop-sum" aria-live="polite"><strong>{title}</strong>{children && <span>{children}</span>}</div>;
}

/** Something to know before saving, with one way to deal with it. */
export function Heads({ title, children, action, tone = "apricot" }: { title: ReactNode; children?: ReactNode; action?: ReactNode; tone?: "apricot" | "mint" }) {
  return <div className="rp-pop-warn" data-tone={tone} role="status"><div><strong>{title}</strong>{children && <span>{children}</span>}</div>{action}</div>;
}

const plusDays = (day: string, n: number) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const words = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: "UTC", ...options });

/** What sits under a day: "4 free", "Closed"; `quiet` for a day with nothing to offer. */
export type DayNote = { note: string; quiet?: boolean };

/** Seven days in a row. `from` is the first one shown; the month's name opens a calendar for any other date. */
export function DayStrip({ from, value, min, notes, onPick, onFrom, action }: {
  from: string; value: string; /** Days before it can't be picked. */ min?: string; /** By day; a day not there yet shows nothing under it. */ notes?: Record<string, DayNote>;
  onPick: (day: string) => void; onFrom: (day: string) => void; /** At the right: "First free time". */ action?: ReactNode;
}) {
  const days = Array.from({ length: 7 }, (_, i) => plusDays(from, i));
  return (
    <div>
      <div className="rp-pop-monthrow" style={{ marginBottom: 12 }}>
        <label className="rp-pop-month">{words(value >= days[0] && value <= days[6] ? value : days[0], { month: "long", year: "numeric" })}
          <input type="date" aria-label="Go to another date" value={value} min={min} data-not-typed
            onClick={(e) => { if (e.defaultPrevented) return; /* the new calendar is open (pickers/) */ try { e.currentTarget.showPicker?.(); } catch { /* the browser opens it its own way */ } }}
            onChange={(e) => { const d = e.target.value; if (d && (!min || d >= min)) { onPick(d); onFrom(d); } }} />
        </label>
        {action}
        <IconButton label="Earlier days" disabled={!!min && from <= min} onClick={() => { const d = plusDays(from, -7); onFrom(min && d < min ? min : d); }}><ChevronLeft size={18} aria-hidden /></IconButton>
        <IconButton label="Later days" onClick={() => onFrom(plusDays(from, 7))}><ChevronRight size={18} aria-hidden /></IconButton>
      </div>
      <div className="rp-pop-days" role="group" aria-label="Day">
        {days.map((d) => {
          const n = notes?.[d];
          return (
            <button key={d} type="button" className="rp-pop-day" aria-pressed={d === value} data-quiet={n?.quiet || undefined} disabled={!!min && d < min} onClick={() => onPick(d)}
              aria-label={`${words(d, { weekday: "long", month: "long", day: "numeric" })}${n ? `, ${n.note}` : ""}`}>
              <span>{words(d, { weekday: "short" })}</span><strong>{Number(d.slice(8))}</strong><em>{n?.note || "\u00a0"}</em>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export type NextStep = { key: string; icon: ReactNode; title: string; note?: string; onClick: () => void; disabled?: boolean };

/** After saving: the thing with its day, then what people usually do next. */
export function SavedTicket({ day, title, lines }: { day: string; title: string; lines: string[] }) {
  return (
    <div className="rp-pop-ticket">
      <div className="rp-pop-leaf"><span>{words(day, { month: "short" })}</span><strong>{Number(day.slice(8))}</strong></div>
      <div><strong>{title}</strong>{lines.map((l) => <span key={l}>{l}</span>)}</div>
    </div>
  );
}
export function NextSteps({ steps }: { steps: NextStep[] }) {
  if (!steps.length) return null;
  return (
    <div className="rp-pop-next" role="group" aria-label="What next">
      {steps.map((s) => <button key={s.key} type="button" onClick={s.onClick} disabled={s.disabled}>{s.icon}<strong>{s.title}</strong>{s.note && <span>{s.note}</span>}</button>)}
    </div>
  );
}
