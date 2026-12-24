// "Who it's for" in every pop-up window: type part of a name, email or phone number and pick them, or add someone new.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { GhostButton, LoadingState, SearchField, SecondaryButton, TextField } from "./riso/components";
import { Initials } from "./riso/board";
import { findPeople, loadPeople, personSays, type Person } from "./peopleStore";

export type Who = { name: string; email: string; phone: string };
export const NOBODY_YET: Who = { name: "", email: "", phone: "" };
export const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
const phoneOk = (s: string) => s.replace(/\D/g, "").length >= 7;
/** Enough to save: a name, and the ways to reach them the window needs. */
export const whoReady = (who: Who, needs: "email" | "either" | "name" = "either") =>
  !!who.name.trim() && (!who.email.trim() || looksLikeEmail(who.email)) && (needs === "name" || (needs === "email" ? looksLikeEmail(who.email) : looksLikeEmail(who.email) || phoneOk(who.phone)));
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "";

/** What was typed, as the start of someone new: an email or a phone number lands in its own box. */
export function startedFrom(typed: string): Who {
  const t = typed.trim();
  if (t.includes("@")) return { ...NOBODY_YET, email: t };
  return /^[+()\d\s.-]{3,}$/.test(t) ? { ...NOBODY_YET, phone: t } : { ...NOBODY_YET, name: t };
}

function Marked({ text, typed }: { text: string; typed: string }) {
  const at = typed.trim() ? text.toLowerCase().indexOf(typed.trim().toLowerCase()) : -1;
  return at < 0 ? <>{text}</> : <>{text.slice(0, at)}<mark>{text.slice(at, at + typed.trim().length)}</mark>{text.slice(at + typed.trim().length)}</>;
}

export function PersonFinder({ value, onChange, onPerson, needs = "either", autoFocus, children }: {
  value: Who; onChange: (who: Who) => void;
  /** Someone the shop knows was picked (null: cleared), with their last visit. */ onPerson?: (p: Person | null) => void;
  needs?: "email" | "either" | "name"; autoFocus?: boolean; /** Under the person once there is one ("Same as last time?"). */ children?: ReactNode;
}) {
  const [mode, setMode] = useState<"find" | "chosen" | "new">(() => (whoReady(value, needs) ? "chosen" : value.name || value.email || value.phone ? "new" : "find"));
  const [typed, setTyped] = useState("");
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState(0);
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  // Read when someone starts looking, not whenever a window opens.
  const looking = mode === "find" && !!typed.trim();
  useEffect(() => {
    if (!looking || people) return;
    let live = true;
    loadPeople().then((p) => { if (live) { setPeople(p); setFailed(false); } }).catch(() => { if (live) { setPeople([]); setFailed(true); } });
    return () => { live = false; };
  }, [looking, people]);
  const found = useMemo(() => (people ? findPeople(people, typed) : []), [people, typed]);
  useEffect(() => { setAt(0); }, [typed]);
  // Escape clears the search first; the window closes on the next one (its own listener sits above this box).
  useEffect(() => {
    const el = box.current;
    if (!el || mode !== "find" || !typed) return;
    const clear = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setTyped(""); } };
    el.addEventListener("keydown", clear);
    return () => el.removeEventListener("keydown", clear);
  }, [mode, typed]);
  const focusSoon = () => window.setTimeout(() => box.current?.querySelector<HTMLElement>("input,button")?.focus(), 0);

  const pick = (p: Person) => {
    const who = { name: p.name, email: p.email, phone: p.phone };
    onChange(who); onPerson?.(p); setTyped("");
    // A saved customer may be missing what this window needs (a name, or an email): the boxes open for it.
    setMode(whoReady(who, needs) ? "chosen" : "new"); focusSoon();
  };
  const addNew = () => { onChange(startedFrom(typed)); onPerson?.(null); setTyped(""); setMode("new"); focusSoon(); };
  const again = () => { onChange(NOBODY_YET); onPerson?.(null); setMode("find"); focusSoon(); };

  if (mode === "chosen") {
    return (
      <div ref={box} className="rp-pop-finder">
        <div className="rp-pop-person">
          <Initials name={value.name} size={44} />
          <div><strong>{value.name}</strong><span>{[value.email, value.phone].filter(Boolean).join(" · ")}</span></div>
          <GhostButton size="sm" onClick={() => setMode("new")}>Edit</GhostButton>
          <GhostButton size="sm" onClick={again}>Change</GhostButton>
        </div>
        {children}
      </div>
    );
  }
  if (mode === "new") {
    const badEmail = !!value.email.trim() && !looksLikeEmail(value.email);
    return (
      <div ref={box} className="rp-pop-finder">
        <div className="rp-pop-newhead"><p className="rp-pop-label">Their details</p><SecondaryButton size="sm" onClick={again}>Find a customer</SecondaryButton></div>
        <TextField label="Name" value={value.name} autoComplete="off" onChange={(e) => onChange({ ...value, name: e.target.value })} />
        <TextField label={needs === "name" ? "Email (optional)" : "Email"} type="email" value={value.email} autoComplete="off" onChange={(e) => onChange({ ...value, email: e.target.value })}
          error={badEmail && /@.+\../.test(value.email) ? "Check this address." : undefined} hint={needs === "either" ? "An email or a phone number, whichever they have." : undefined} />
        <TextField label={needs === "either" ? "Phone" : "Phone (optional)"} type="tel" value={value.phone} autoComplete="off" onChange={(e) => onChange({ ...value, phone: e.target.value })} />
        {children}
      </div>
    );
  }
  const options = found.length + (typed.trim() ? 1 : 0);
  return (
    <div ref={box} className="rp-pop-finder">
      <SearchField label="Find a customer" placeholder="Name, email or phone" value={typed} autoComplete="off" autoFocus={autoFocus} data-autofocus={autoFocus || undefined}
        role="combobox" aria-expanded={looking} aria-controls={listId} aria-activedescendant={looking && people ? `${listId}-${at}` : undefined}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (!looking) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((i) => (i + (e.key === "ArrowDown" ? 1 : options - 1)) % options); }
          if (e.key === "Enter" && people) { e.preventDefault(); if (found[at]) pick(found[at]); else addNew(); }
        }} />
      {looking && (people === null ? <LoadingState label="Looking…" /> : (
        <div className="rp-pop-results" role="listbox" id={listId} aria-label="Customers">
          {found.map((p, i) => (
            <button key={p.key} type="button" role="option" id={`${listId}-${i}`} aria-selected={at === i} tabIndex={-1} className="rp-pop-result" onClick={() => pick(p)}>
              <Initials name={p.name || p.email} size={40} />
              <span><strong><Marked text={p.name || p.email || p.phone} typed={typed} /></strong><small>{personSays(p)}</small></span>
            </button>
          ))}
          <button type="button" role="option" id={`${listId}-${found.length}`} aria-selected={at === found.length} tabIndex={-1} className="rp-pop-result" onClick={addNew}>
            <span className="rp-pop-plus" aria-hidden="true"><Plus size={18} /></span>
            <span><strong>Add “{typed.trim()}” as someone new</strong><small>{failed ? "Your customer list couldn't be read just now" : "Phone or email, whichever they have"}</small></span>
          </button>
        </div>
      ))}
      {!looking && <GhostButton size="sm" className="rp-pop-more" icon={<Plus size={16} aria-hidden />} onClick={addNew}>Someone new</GhostButton>}
    </div>
  );
}
