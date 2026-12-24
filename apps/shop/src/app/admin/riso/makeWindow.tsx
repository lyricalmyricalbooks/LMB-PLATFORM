// Windows that make something people will see on the website (24 December 2026): start from one you already have, fill it
// in with its card drawn beside the form as it is typed, and see what is still missing. Used by events, rental items,
// membership plans, services and classes. Panels and pills come from popup.tsx. Look: makeWindow.css.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, Plus } from "lucide-react";
import { Dialog, GhostButton, SearchField, SecondaryButton, TextField } from "./components";
import { Chips, FootSum, Pan } from "./popup";
import "./makeWindow.css";

export type StartCard = { id: string; title: string; note: string; photo?: string; /** Drawn where there is no photo. */ art?: ReactNode };
const FIRST = 5;

/** "New event": an empty one, or a copy of one the shop already has. `children` is what a copy needs first (a date). */
export function StartWindow({ title, description, fresh, cards, picked, onFresh, onPick, onClose, footer, children }: {
  title: string; description: string; /** Under "Start fresh": "An empty event". */ fresh: string;
  cards: StartCard[]; picked?: string; onFresh: () => void; onPick: (id: string) => void; onClose: () => void; footer?: ReactNode; children?: ReactNode;
}) {
  const [all, setAll] = useState(false);
  const [find, setFind] = useState("");
  const typed = find.trim().toLowerCase();
  const shown = typed ? cards.filter((c) => `${c.title} ${c.note}`.toLowerCase().includes(typed)) : all ? cards : cards.slice(0, FIRST);
  // What a copy needs sits under the cards, so picking one brings it into sight.
  const next = useRef<HTMLDivElement>(null);
  useEffect(() => { if (picked) next.current?.scrollIntoView?.({ block: "nearest" }); }, [picked]);
  return (
    <Dialog open onClose={onClose} title={title} description={description} size="wide" footer={footer ?? <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>}>
      <div className="rp-pop">
        {all && <SearchField label="Find one to copy" placeholder="Type part of the name" value={find} autoComplete="off" onChange={(e) => setFind(e.target.value)} />}
        <ul className="rp-mk-start" aria-label="Start from">
          <li><button type="button" className="rp-mk-fresh" onClick={onFresh}><Plus size={24} aria-hidden /><strong>Start fresh</strong><span>{fresh}</span></button></li>
          {shown.map((c) => (
            <li key={c.id}><button type="button" aria-pressed={picked === undefined ? undefined : picked === c.id} aria-label={`Copy ${c.title}, ${c.note}`} onClick={() => onPick(c.id)}>
              <span className="rp-mk-pic">{c.photo ? <img src={c.photo} alt="" loading="lazy" decoding="async" /> : c.art || <i aria-hidden>{c.title.trim().slice(0, 1).toUpperCase() || "?"}</i>}</span>
              <strong>{c.title}</strong><span>{c.note}</span><em aria-hidden>{picked === c.id ? "Copying this one" : "Copy it"}</em>
            </button></li>
          ))}
        </ul>
        {all && typed && !shown.length && <p className="rp-hint">Nothing here matches “{find.trim()}”.</p>}
        {cards.length > FIRST && !all && <GhostButton size="sm" className="rp-pop-more" onClick={() => setAll(true)}>Show all {cards.length}</GhostButton>}
        {children && <div ref={next}>{children}</div>}
      </div>
    </Dialog>
  );
}

/** The form at the left; at the right, staying in sight, how it will look and what is missing. */
export function MakeCols({ children, side }: { children: ReactNode; side: ReactNode }) {
  return <div className="rp-pop rp-mk"><div className="rp-pop-col">{children}</div><div className="rp-pop-col rp-mk-side">{side}</div></div>;
}

/** What went wrong, or what will be saved, at the left of the window's buttons: in sight however far down the form is. */
export function MakeFoot({ problem, title, children }: { problem?: string; title: ReactNode; children?: ReactNode }) {
  return problem ? <div className="rp-pop-sum"><p className="rp-error-text" role="alert">{problem}</p></div> : <FootSum title={title}>{children}</FootSum>;
}

/** The thing as its card reads on the website, redrawn as the owner types. */
export function SeenCard({ photo, art, tag, title, blank, lines, about, list, price, button, children }: {
  photo?: string; art?: ReactNode; /** Over the picture: "Draft". */ tag?: string; title: string; /** Shown grey until it has a name. */ blank: string;
  lines?: string[]; about?: string; /** What's included, ticked. */ list?: string[]; price: string; /** The words on its button. */ button: string; children?: ReactNode;
}) {
  return (
    <Pan title="On your website">
      <div className="rp-mk-seen" aria-label="How it will look" role="group">
        {(photo || art) && <div className="rp-mk-pic">{photo ? <img src={photo} alt="" /> : art}</div>}
        {tag && <span className="rp-mk-tag">{tag}</span>}
        <strong data-blank={!title.trim() || undefined}>{title.trim() || blank}</strong>
        {(lines || []).filter(Boolean).map((l) => <span key={l}>{l}</span>)}
        {about?.trim() && <p>{about.trim()}</p>}
        {!!list?.length && <ul>{list.map((l, i) => <li key={`${i}-${l}`}><Check size={14} aria-hidden />{l}</li>)}</ul>}
        <div className="rp-mk-buy"><b>{price}</b><i aria-hidden>{button}</i></div>
      </div>
      {children}
    </Pan>
  );
}

/** Focuses the field with this label in the window that holds `from`. */
function goTo(from: HTMLElement, label: string) {
  const field = [...(from.closest(".rp-dialog")?.querySelectorAll("label") || [])].find((l) => l.textContent?.trim() === label);
  const input = field && document.getElementById(field.htmlFor);
  input?.scrollIntoView({ block: "center" });
  input?.focus();
}
export type Todo = { done: boolean; text: string; /** The label of the field that settles it. */ field?: string };
/** What it still needs, each a button to its field. Gone once there is nothing left. */
export function StillToAdd({ items }: { items: Todo[] }) {
  const id = useId();
  const left = items.filter((i) => !i.done);
  if (!left.length) return null;
  return (
    <div className="rp-mk-todo" role="group" aria-labelledby={id}>
      <h3 id={id}>Still to add</h3>
      {left.map((i) => <button key={i.text} type="button" onClick={(e) => i.field && goTo(e.currentTarget, i.field)}><Plus size={16} aria-hidden />{i.text}</button>)}
    </div>
  );
}

/** Usual answers as pills, with Something else for any other. `value` is text, as the form keeps it. */
export function PickOr({ label, options, value, onChange, other, hint, error }: {
  label: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void;
  /** The box behind Something else: "Days", "Minutes". */ other: string; hint?: string; error?: string;
}) {
  const known = options.some((o) => o.value === value);
  const [own, setOwn] = useState(!known);
  return (
    <div className="rp-pop">
      <Chips label={label} value={own || !known ? "_own" : value} options={[...options, { value: "_own", label: "Something else" }]}
        onChange={(v) => { if (v === "_own") setOwn(true); else { setOwn(false); onChange(v); } }} />
      {(own || !known) && <TextField label={other} aria-label={`${label}: ${other.toLowerCase()}`} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} />}
      {error ? <p className="rp-error-text" role="alert">{error}</p> : hint && <p className="rp-hint">{hint}</p>}
    </div>
  );
}
