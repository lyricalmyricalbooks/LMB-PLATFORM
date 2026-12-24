// "Best customers can buy 1 day before everyone else": early access to one launch, as a sentence to fill in.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Board, BoardTile, Initials } from "../riso/board";
import { SecondaryButton } from "../riso/components";
import { launchesApi } from "./launchesApi";
import { DAY, HOUR, keepChoices, leadWords, LEADS, MOST, mostWords, reachWords, type EarlyChoice, type EarlyReach, type EarlySaved } from "./earlyWords";

const OTHER = "other", GROUP = "group:";
const wholeOf = (text: string, max: number) => Math.min(max, Math.max(0, Math.floor(Number(text)) || 0));

function Pick({ label, value, onChange, disabled, children }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean; children: ReactNode }) {
  return <select className="es-pick" aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>{children}</select>;
}
function Count({ label, value, onChange, max }: { label: string; value: number; onChange: (n: number) => void; max: number }) {
  return <input className="es-pick lm-count" type="number" inputMode="numeric" min={1} max={max} aria-label={label} value={value || ""} onChange={(e) => onChange(wholeOf(e.target.value, max))} />;
}
/** One of the offered numbers, or any other typed beside the list. */
function NumberPick({ label, value, choices, words, other, max, onChange }: { label: string; value: number; choices: number[]; words: (n: number) => string; other: string; max: number; onChange: (n: number) => void }) {
  const [own, setOwn] = useState(!choices.includes(value));
  return <>
    <Pick label={label} value={own ? OTHER : String(value)} onChange={(v) => { setOwn(v === OTHER); if (v !== OTHER) onChange(Number(v)); }}>
      {choices.map((n) => <option key={n} value={n}>{words(n)}</option>)}
      <option value={OTHER}>{other}</option>
    </Pick>
    {own && <Count label={other} value={value} max={max} onChange={onChange} />}
  </>;
}
function LeadPick({ minutes, onChange, disabled }: { minutes: number; onChange: (minutes: number) => void; disabled: boolean }) {
  const [own, setOwn] = useState(!LEADS.includes(minutes));
  const [unit, setUnit] = useState(minutes % DAY === 0 ? DAY : HOUR);
  if (disabled) return <b>{leadWords(minutes)}</b>;
  return <>
    <Pick label="How early" value={own ? OTHER : String(minutes)} onChange={(v) => { setOwn(v === OTHER); if (v !== OTHER) { onChange(Number(v)); setUnit(Number(v) % DAY === 0 ? DAY : HOUR); } }}>
      {LEADS.map((n) => <option key={n} value={n}>{leadWords(n)}</option>)}
      <option value={OTHER}>Another time</option>
    </Pick>
    {own && <>
      <Count label="How many hours or days" value={Math.round(minutes / unit)} max={unit === DAY ? 60 : 72} onChange={(n) => onChange(n * unit)} />
      <Pick label="Hours or days" value={String(unit)} onChange={(v) => { const next = Number(v); onChange(Math.min(Math.round(minutes / unit), next === DAY ? 60 : 72) * next); setUnit(next); }}>
        <option value={HOUR}>hours</option><option value={DAY}>days</option>
      </Pick>
    </>}
  </>;
}

export function EarlyAccess({ id, saved, choice, onChange, hasDate, mailOn, onAddDate, problem }: {
  id: string; saved: EarlySaved; choice: EarlyChoice; onChange: (next: EarlyChoice) => void; hasDate: boolean; mailOn: boolean; onAddDate: () => void; problem: string;
}) {
  const set = (patch: Partial<EarlyChoice>) => onChange({ ...choice, ...patch });
  const [reach, setReach] = useState<EarlyReach | null>(saved.reach);
  const [newGroup, setNewGroup] = useState(false);
  const { who, groupId, first } = choice;
  const asIs = who === saved.who && groupId === saved.groupId && first === saved.first;
  const shown = useRef(saved.reach);
  shown.current = saved.reach;
  useEffect(() => {
    if (asIs) { setReach(shown.current); return undefined; }
    if (who === "first" && !first) return undefined;
    let alive = true;
    setReach(null);
    // A typed number settles before it is asked about.
    const timer = setTimeout(() => { launchesApi.who(id, { who, groupId, first }).then((r) => { if (alive) setReach(r); }, () => { if (alive) setReach(null); }); }, 350);
    return () => { alive = false; clearTimeout(timer); };
  }, [id, who, groupId, first, asIs]);

  const toggle = <button type="button" role="switch" className="es-switch" aria-checked={choice.on} aria-label="Early access" onClick={() => set({ on: !choice.on })} />;
  if (!hasDate) return (
    <Board label="Early access" wide><BoardTile title="Early access" tone="lilac" className="lm-early lm-early-off">
      <p className="lm-say">Let your best customers buy before everyone else.</p>
      <div className="rp-btile-foot"><SecondaryButton onClick={onAddDate}>Add a date first</SecondaryButton></div>
    </BoardTile></Board>
  );
  if (!choice.on) return (
    <Board label="Early access" wide><BoardTile title="Early access" tone="lilac" className="lm-early lm-early-off" aside={toggle}>
      <p className="lm-say">Let your best customers buy before everyone else.</p>
    </BoardTile></Board>
  );
  const group = saved.groups.find((g) => g.id === groupId);
  const whoValue = newGroup ? "new" : who === "group" ? GROUP + groupId : who === "first" ? (first === 50 ? "first:50" : "first:other") : who;
  const pickWho = (v: string) => {
    setNewGroup(v === "new");
    if (v === "new") return;
    if (v.startsWith(GROUP)) set({ who: "group", groupId: v.slice(GROUP.length) });
    else if (v.startsWith("first")) set({ who: "first", groupId: "", first: v === "first:50" ? 50 : first === 50 ? 20 : first });
    else set({ who: v as "best" | "list", groupId: "" });
  };
  const pieces = saved.pieces;
  const names = reach?.names || [], all = reach ? reach.mailed + reach.others : 0;
  return (
    <Board label="Early access" wide>
      <BoardTile title="Early access" tone="lilac" className="lm-early" aside={toggle}>
        <p className="lm-say">
          {saved.opened ? <b>{who === "best" ? "Best customers" : who === "list" ? "Everyone on the list" : who === "first" ? `The first ${first} to join` : group?.name || "Your group"}</b> : (
            <Pick label="Who gets in early" value={whoValue} onChange={pickWho}>
              <option value="best">Best customers</option>
              <option value="list">Everyone on the list</option>
              <option value="first:50">First 50 to join</option>
              <option value="first:other">First to join, any number</option>
              {saved.groups.map((g) => <option key={g.id} value={GROUP + g.id}>{g.name}</option>)}
              {who === "group" && !group && <option value={GROUP + groupId}>A group you removed</option>}
              <option value="new">Another group</option>
            </Pick>
          )}{!saved.opened && whoValue === "first:other" && <> <Count label="How many people" value={first} max={5000} onChange={(n) => set({ first: n })} /></>}
          {" "}can buy <LeadPick minutes={choice.minutes} disabled={saved.opened} onChange={(minutes) => set({ minutes })} /> before everyone else.
        </p>
        {newGroup && <p className="lm-hint">Save a group on the <a href="#customers">Customers page</a> and it shows in this list.</p>}
        <p className="lm-say lm-say2">
          {pieces ? <>Keep <NumberPick label="Kept for launch day" value={choice.keep} choices={[0, ...keepChoices(pieces)]} words={(n) => (n ? `${n} of ${pieces}` : "none")} other="Another number" max={pieces - 1} onChange={(keep) => set({ keep })} /> for launch day, and let each person buy </> : <>Let each person buy </>}
          <NumberPick label="Most each person can buy" value={choice.max} choices={[...MOST, 0]} words={mostWords} other="Another number" max={99} onChange={(max) => set({ max })} />.
        </p>
        {newGroup ? null : problem ? <p className="lm-hint" role="alert">{problem}</p> : (
          <div className="lm-who" aria-live="polite">
            {reach ? <>{all > 0 && <b>{((mailOn && reach.mailed) || all).toLocaleString("en-US")}</b>}{names.length > 0 && <span aria-hidden="true">{names.map((n) => <Initials key={n} name={n} plain size={36} />)}</span>}<p>{reachWords(reach, mailOn)}</p></> : <p>Counting…</p>}
          </div>
        )}
      </BoardTile>
    </Board>
  );
}
