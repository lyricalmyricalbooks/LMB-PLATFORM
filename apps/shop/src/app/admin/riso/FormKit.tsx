import { CardMark } from "./cardMark";
import { TileArt, type TileArtName } from "./tileArt";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Plus, ChevronDown, ChevronUp } from "lucide-react";
import "./foldSection.css";

/*
 * The v4 form kit (Julian's mockups, 12 Nov 2026): every form page reads the same way. Sections are named on the
 * left, their fields sit in one card on the right, anything with money shows its total in a rail beside the form,
 * and one status bar at the bottom says what is left to do and holds the one main button.
 */

/** The page: the sections, with an optional summary rail on the right (it wraps below on narrow panes). */
export function FormPage({ rail, children }: { rail?: ReactNode; children: ReactNode }) {
  return (
    <div className="rp-fk" data-rail={rail ? "" : undefined}>
      <div className="rp-fk-sections">{children}</div>
      {rail && <aside className="rp-fk-rail">{rail}</aside>}
    </div>
  );
}

/** One section: its title and one plain line on the left, its fields in one card on the right. */
export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="rp-fk-section" aria-labelledby={id}>
      <div className="rp-fk-section-head">
        <CardMark title={title} />
        <h2 id={id} className="rp-fk-section-title">{title}</h2>
        {description && <p className="rp-fk-section-desc">{description}</p>}
      </div>
      <div className="rp-fk-card">{children}</div>
    </section>
  );
}

/** Fields most people leave as they are: one button that says what is in there, and `now` for what they hold until it is
 * opened. `openWhen` opens it by itself (something in it is filled in or wrong); once open it stays open. Everything stays
 * in the form while it is closed. */
export function FormMore({ label, now, openWhen = false, line, say, children }: {
  label: string; now?: string; openWhen?: boolean; children: ReactNode;
  /** One quiet sentence, `now` first, ending in an underlined `label`. */ line?: boolean; /** The button in full, when `label` is one word. */ say?: string;
}) {
  const [open, setOpen] = useState(openWhen);
  const inside = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  useEffect(() => { if (openWhen) setOpen(true); }, [openWhen]);
  // The button goes away when it is pressed, so the cursor moves to the first field it showed.
  useEffect(() => { if (open && pressed.current) { pressed.current = false; inside.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus(); } }, [open]);
  return open ? <div className="rp-fk-more-in" ref={inside}>{children}</div> : line ? (
    <p className="rp-fk-more-line">{now && <span>{now}</span>} <button type="button" aria-expanded={false} aria-label={say} onClick={() => { pressed.current = true; setOpen(true); }}>{label}</button></p>
  ) : (
    <div className="rp-fk-more">
      <button type="button" className="rp-fk-pill" aria-expanded={false} onClick={() => { pressed.current = true; setOpen(true); }}>{!now && <Plus size={14} aria-hidden />} {label}</button>
      {now && <span>{now}</span>}
    </div>
  );
}

/** Related short fields share a row (they wrap on a phone). */
export function FormRow({ children }: { children: ReactNode }) {
  return <div className="rp-fk-row">{children}</div>;
}

/**
 * A field: label above, hint below. `required` writes "Required" at the label's right; while `empty` is true too
 * the word and the input's ring turn amber, so the eye finds what is left.
 */
export function FormField({ label, hint, error, required, empty, prefix, suffix, children }: {
  label: string; hint?: string; error?: string; required?: boolean; empty?: boolean; prefix?: string; suffix?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-required"?: boolean; "aria-invalid"?: boolean }) => ReactNode;
}) {
  const id = useId();
  const missing = !!(required && empty) || !!error;
  const note = error || hint;
  // An untouched empty field stays calm (Julian's critique, 9 December 2026): it turns amber once the person has left it
  // or pressed the blocked main button (StatusBar marks the page); an error shows at once.
  const [touched, setTouched] = useState(false);
  return (
    <div className="rp-fk-field" data-missing={missing ? "" : undefined} data-touched={touched || error ? "" : undefined} onBlurCapture={() => setTouched(true)}>
      <div className="rp-fk-label-row">
        <label htmlFor={id} className="rp-fk-label">{label}</label>
        {required && <span className="rp-fk-required">Required</span>}
      </div>
      <div className="rp-fk-control" data-prefix={prefix ? "" : undefined} data-suffix={suffix ? "" : undefined}>
        {prefix && <span className="rp-fk-affix" aria-hidden>{prefix}</span>}
        {children({ id, "aria-describedby": note ? `${id}-hint` : undefined, "aria-required": required || undefined, "aria-invalid": missing || undefined })}
        {suffix && <span className="rp-fk-affix" aria-hidden>{suffix}</span>}
      </div>
      {note && <span id={`${id}-hint`} className="rp-fk-hint" data-error={error ? "" : undefined} role={error ? "alert" : undefined}>{note}</span>}
    </div>
  );
}

/** Up to four short choices as pill buttons (long lists use a select instead). */
export function FormChoice<T extends string>({ label, options, value, onChange }: {
  label: string; options: { value: T; label: string; disabled?: boolean }[]; value: T; onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div className="rp-fk-field">
      <span id={id} className="rp-fk-label">{label}</span>
      <div className="rp-fk-choice" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} disabled={o.disabled || undefined} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

/** A switch on its own row, with a bold label and a short hint. */
export function FormToggle({ label, hint, checked, onChange, disabled }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="rp-fk-toggle">
      <span className="rp-fk-toggle-text">
        <span id={id} className="rp-fk-toggle-label">{label}</span>
        {hint && <span className="rp-fk-hint">{hint}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} disabled={disabled}
        className="rp-fk-switch" onClick={() => onChange(!checked)} />
    </div>
  );
}

/** A value that is changed somewhere else, with a link there. */
export function FormReadOnly({ label, value, action }: { label: string; value: ReactNode; action?: ReactNode }) {
  return (
    <div className="rp-fk-field">
      <span className="rp-fk-label">{label}</span>
      <div className="rp-fk-readonly"><span>{value}</span>{action}</div>
    </div>
  );
}

export type RailTone = "mint" | "sky" | "apricot" | "white";
/** What the form adds up to: a title, one big value (optional), a short line, then a few rows and a note. */
export function SummaryRail({ tone = "white", title, value, sub, rows, note, picture, art }: {
  tone?: RailTone; /** What it is about, on top. */ picture?: ReactNode; /** A drawing on top when there is no picture. */ art?: TileArtName; title: string; value?: ReactNode; sub?: ReactNode; rows?: { label: string; value: ReactNode }[]; note?: ReactNode;
}) {
  return (
    <div className="rp-fk-summary" data-tone={tone} aria-live="polite">
      {picture ?? (art && <TileArt name={art} />)}
      <div className="rp-fk-summary-title">{title}</div>
      {value != null && value !== "" && <div className="rp-fk-summary-value" data-long={(typeof value === "string" && value.length > 14) || undefined}>{value}</div>}
      {sub && <div className="rp-fk-summary-sub">{sub}</div>}
      {rows && rows.length > 0 && (
        <dl className="rp-fk-summary-rows">
          {rows.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
        </dl>
      )}
      {note && <p className="rp-fk-summary-note">{note}</p>}
    </div>
  );
}

/** `short`: the words on a phone, where the bar also holds two or three buttons. */
export type FormStatus = { tone: "good" | "warn"; text: string; short?: string };
/**
 * The status bar's words, in the kit's order: missing required fields first, then a create form's "Ready to …",
 * then "Unsaved changes", then "All saved".
 */
export function formStatus({ missing, create, verb = "create", dirty }: { missing: number; create?: boolean; verb?: string; dirty?: boolean }): FormStatus {
  if (missing > 0) return { tone: "warn", text: missing === 1 ? "1 required field to fill in" : `${missing} required fields to fill in` };
  if (create) return { tone: "good", text: `Ready to ${verb}` };
  if (dirty) return { tone: "warn", text: "Unsaved changes" };
  return { tone: "good", text: "All saved" };
}

/**
 * The one status bar at the end of a form page: a dot and what is left on the left, Cancel / Discard and one main
 * button on the right. The main button is dimmed while something required is missing; pressing it anyway calls
 * `onBlocked` (the page shows "Fill in the highlighted fields").
 */
/** How far to scroll so a field's first 64px clear the status bar (0 when they already do). Below the bar counts too:
 * the space under a floating bar is too small to type in. A tall box isn't scrolled to its end. Pure, for the test. */
export function hiddenBehindBar(field: { top: number; bottom: number }, bar: { top: number }, gap = 16): number {
  const visibleEnd = Math.min(field.bottom, field.top + 64);
  return Math.max(0, Math.ceil(visibleEnd - (bar.top - gap)));
}

function scrollParentOf(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const y = getComputedStyle(node).overflowY;
    if ((y === "auto" || y === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return (document.scrollingElement as HTMLElement | null) || null;
}

/** A blocked main button lights every missing field on the page (the page's main area, so a second form is unaffected). */
function markAttempted(from: HTMLElement | null) {
  (from?.closest("main") || document.body).classList.add("rp-fk-attempted");
}

export function StatusBar({ status, primaryLabel, onPrimary, busy, blocked, onBlocked, cancelLabel, onCancel, secondary, quiet, lead, busyLabel }: {
  status: FormStatus; primaryLabel: string; onPrimary: () => void; busy?: boolean; blocked?: boolean; onBlocked?: () => void;
  cancelLabel?: string; onCancel?: () => void;
  /** Big words at the start in place of the dot and what is left (an invoice's total and its due day). */ lead?: ReactNode; /** What the main button says meanwhile. */ busyLabel?: string;
  /** Nothing to save: the bar steps away, so it never covers a page that is only being read. */ quiet?: boolean;
  /** A second button before the main one ("Save draft" next to "Publish"). Dimmed while `blocked`; pressing it then calls `onBlocked`. */
  secondary?: { label: string; onClick: () => void; blocked?: boolean; onBlocked?: () => void };
}) {
  const bar = useRef<HTMLDivElement>(null);
  // The bar floats over the bottom of the page, so a field you move into (Tab, a tap, a "go to" link) could sit behind
  // it. When one does, scroll just enough to show it above the bar (plan "Add a product", change 1, 18 November 2026).
  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const el = event.target as HTMLElement | null;
      const own = bar.current;
      if (!el || !own || own.contains(el) || !(el.matches?.("input, textarea, select, [contenteditable='true']"))) return;
      requestAnimationFrame(() => {
        const hidden = hiddenBehindBar(el.getBoundingClientRect(), own.getBoundingClientRect());
        if (hidden > 0) scrollParentOf(el)?.scrollBy({ top: hidden, behavior: "smooth" });
      });
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);
  return (
    <div ref={bar} className="rp-fk-status" data-quiet={quiet || undefined} data-lead={lead ? "" : undefined} role="region" aria-label="Form status">
      {lead ? <span className="rp-fk-lead">{lead}</span> : <span className="rp-fk-status-text" role="status"><span className="rp-fk-dot" data-tone={status.tone} aria-hidden />{status.short ? <><span className="rp-fk-long">{status.text}</span><span className="rp-fk-short" aria-hidden>{status.short}</span></> : status.text}</span>}
      <span className="rp-fk-status-actions">
        {onCancel && <button type="button" className={`rp-fk-cancel${secondary ? " rp-fk-cancel-extra" : ""}`} onClick={onCancel} disabled={busy}>{cancelLabel || "Cancel"}</button>}
        {secondary && <button type="button" className="rp-fk-cancel rp-fk-secondary" aria-disabled={secondary.blocked || busy || undefined}
          onClick={() => { if (busy) return; if (secondary.blocked) { markAttempted(bar.current); secondary.onBlocked?.(); return; } secondary.onClick(); }}>{secondary.label}</button>}
        <button type="button" className="rp-fk-primary" aria-disabled={blocked || busy || undefined}
          onClick={() => { if (busy) return; if (blocked) { markAttempted(bar.current); onBlocked?.(); return; } onPrimary(); }}>
          {busy ? busyLabel || "Saving…" : primaryLabel}
        </button>
      </span>
    </div>
  );
}

/**
 * Progressive-disclosure wrapper for optional/advanced sections on dense screens.
 * Keeps `children` mounted while collapsed (`hidden`) so typed/unsaved edits are never lost.
 */
export function FoldSection({
  title,
  summary,
  defaultOpen = false,
  needs = false,
  children,
}: {
  title: string;
  summary: string;
  defaultOpen?: boolean;
  /** Something inside needs the owner, so it opens. */
  needs?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen || needs);
  const bodyId = useId();
  useEffect(() => { if (needs) setOpen(true); }, [needs]);
  return (
    <div className="rp-fold" data-open={open ? "true" : "false"}>
      {!open ? (
        <div className="rp-fold-row">
          <div className="rp-fold-text">
            <h3 className="rp-fold-title">{title}</h3>
            <p className="rp-fold-summary">{summary}</p>
          </div>
          <button
            type="button"
            className="rp-btn rp-btn-secondary rp-btn-sm rp-fold-toggle"
            aria-expanded={false}
            aria-controls={bodyId}
            onClick={() => setOpen(true)}
          >
            Open <ChevronDown size={14} aria-hidden />
          </button>
        </div>
      ) : (
        <div className="rp-fold-bar">
          <button
            type="button"
            className="rp-btn rp-btn-ghost rp-btn-sm rp-fold-toggle"
            aria-expanded={true}
            aria-controls={bodyId}
            onClick={() => setOpen(false)}
          >
            Hide {title.toLowerCase()} <ChevronUp size={14} aria-hidden />
          </button>
        </div>
      )}
      <div id={bodyId} className="rp-fold-body" hidden={!open}>
        {children}
      </div>
    </div>
  );
}

/** A named part of a pop-up's long form: a picture on its colour, a short title and the fields it is about. */
export function FormGroup({ title, icon, tone, children }: { title: string; icon: ReactNode; tone: "mint" | "apricot" | "sky" | "lilac"; children: ReactNode }) {
  const id = useId();
  return (
    <section className="rp-fg" aria-labelledby={id}>
      <h3 id={id} className="rp-fg-title"><span className="rp-card-mark" data-tone={tone} aria-hidden="true">{icon}</span>{title}</h3>
      <div className="rp-fg-fields">{children}</div>
    </section>
  );
}
