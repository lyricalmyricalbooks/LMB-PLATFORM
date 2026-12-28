// Tax & Bookkeeping › Expenses › Drives and home › Part of your home: one row with what the shop's room comes to this year,
// and the window that asks for its size and the home's yearly costs. The sums are homeShare.ts.
import { settleCommas } from "../typedAmount";
import { House } from "lucide-react";
import { useState } from "react";

import { ActionMenu, Dialog, GhostButton, PrimaryButton, SecondaryButton } from "../riso/components";
import { RowPic } from "../riso/board";
import { FormChoice, FormField, FormRow, FormToggle } from "../riso/FormKit";
import { HOME_COSTS, HOME_UNITS, homeClaim, homeOf, homeProblem, saveHome, US_HOME, type HomeCosts, type HomeUnit, type HomeYear } from "./homeShare";
import { AmountInput } from "../riso/AmountInput";

type Row = Record<string, any>;
type Run = (mutate: (tc: Row | null) => Row, done: string) => Promise<void>;
type Draft = { way: HomeYear["way"]; unit: HomeUnit; room: string; home: string; only: boolean; hours: string; months: string; costs: Record<keyof HomeCosts, string>; otherName: string };

const text = (n: number) => (n ? String(n) : "");
const number = (s: string) => { const n = parseFloat(settleCommas(s)); return Number.isFinite(n) && n > 0 ? n : 0; };
const toDraft = (h: HomeYear | null): Draft => ({
  way: h?.way || "share", unit: h?.unit || "rooms", room: text(h?.room || 0), home: text(h?.home || 0), only: !h?.hours, hours: text(h?.hours || 0), months: text(h?.months || 12),
  costs: Object.fromEntries(HOME_COSTS.map(({ id }) => [id, text(h?.costs[id] || 0)])) as Draft["costs"], otherName: h?.otherName || "",
});
const fromDraft = (d: Draft): HomeYear => ({
  way: d.way, unit: d.unit, room: number(d.room), home: number(d.home), hours: d.only || d.way === "simple" ? 0 : Math.min(168, number(d.hours)), months: Math.min(12, number(d.months)) || 12,
  costs: Object.fromEntries(HOME_COSTS.map(({ id }) => [id, number(d.costs[id])])) as HomeCosts, otherName: d.otherName.trim(),
});

export function HomeCard({ taxCenter, year, money, busy, run }: { taxCenter: Row | null; year: string; money: (n: number) => string; busy: boolean; /** Saves; without it the row only reads. */ run?: Run }) {
  const saved = homeOf(taxCenter, year), before = homeOf(taxCenter, String(Number(year) - 1));
  const [draft, setDraft] = useState<Draft | null>(null);
  const claim = saved && !homeProblem(saved) ? homeClaim(saved) : null;
  return (
    <li className="rp-ex-row" data-tall="">
      <RowPic icon={House} tone="lilac" />
      <div className="rp-ex-what"><b>Part of your home</b><small>{claim ? claim.words : "For a room or corner of your home that you work in."}</small></div>
      <div className="rp-ex-mid">{run && <SecondaryButton size="sm" disabled={busy} onClick={() => setDraft(toDraft(saved))}>{saved ? "Change" : "Add your home"}</SecondaryButton>}</div>
      <div className="rp-ex-sum">{claim ? <><b>{money(claim.claim)}</b><small>in {year}</small></> : <small>Nothing yet</small>}</div>
      {run && saved ? <ActionMenu label="More for your home" actions={[{ label: `Take it off ${year}`, tone: "danger", onSelect: () => void run((tc) => saveHome(tc, year, null), "Taken off.") }]} /> : <span />}
      {draft && run && <HomeDialog draft={draft} set={(p) => setDraft((d) => (d ? { ...d, ...p } : d))} year={year} money={money} before={saved ? null : before} busy={busy}
        onClose={() => setDraft(null)} onSave={(h) => { setDraft(null); void run((tc) => saveHome(tc, year, h), "Saved."); }} />}
    </li>
  );
}

function HomeDialog({ draft, set, year, money, before, busy, onClose, onSave }: {
  draft: Draft; set: (p: Partial<Draft>) => void; year: string; money: (n: number) => string; before: HomeYear | null; busy: boolean; onClose: () => void; onSave: (h: HomeYear) => void;
}) {
  const [asked, setAsked] = useState(false);
  const home = fromDraft(draft), simple = draft.way === "simple";
  const problem = homeProblem(home) || (!simple && !draft.only && !home.hours ? "Say how many hours a week you work there." : "");
  const claim = problem ? null : homeClaim(home);
  const amount = (key: string, label: string, value: string, on: (v: string) => void, hint?: string, suffix?: string) => (
    <FormField key={key} label={label} hint={hint} suffix={suffix}>{(p) => <AmountInput {...p} className="rp-input" type="number" inputMode="decimal" min={0} step="any" value={value} onChange={(e) => on(e.target.value)} />}</FormField>
  );
  const save = () => { if (problem) setAsked(true); else onSave(home); };
  return (
    <Dialog open onClose={onClose} title={`Part of your home in ${year}`} mark={{ icon: <House size={20} />, tone: "lilac" }} description="Only for your income tax return. Your profit here stays the same."
      footerStart={before ? <GhostButton onClick={() => set(toDraft(before))}>Start from {Number(year) - 1}</GhostButton> : undefined}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy} onClick={save}>Save</PrimaryButton></>}>
      <form className="rp-money-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {US_HOME && <FormChoice label="How to work it out" value={draft.way} onChange={(way) => set(way === "simple" ? { way, unit: draft.unit === "rooms" ? "sqft" : draft.unit, room: draft.unit === "rooms" ? "" : draft.room } : { way })}
          options={[{ value: "share", label: "Part of the real costs" }, { value: "simple", label: "The simple way" }]} />}
        {simple && <p className="rp-money-note">US$5 for each square foot, up to 300. No costs to add up.</p>}
        <FormChoice label="Measure it in" value={draft.unit} onChange={(unit) => set({ unit, room: "", home: "" })} options={simple ? HOME_UNITS.filter((u) => u.value !== "rooms") : HOME_UNITS} />
        <FormRow>
          {amount("room", draft.unit === "rooms" ? "Rooms the shop uses" : "The space the shop uses", draft.room, (room) => set({ room }))}
          {!simple && amount("home", draft.unit === "rooms" ? "Rooms in your home" : "Your whole home", draft.home, (v) => set({ home: v }), draft.unit === "rooms" ? "Leave out bathrooms and halls." : undefined)}
        </FormRow>
        {US_HOME ? <p className="rp-money-note">In the US it only counts when the space is used for nothing but the shop.</p>
          : <FormToggle label="It’s only for the shop" hint="Turn off if you also live in it." checked={draft.only} onChange={(only) => set({ only })} />}
        {!US_HOME && !draft.only && amount("hours", "Hours you work there", draft.hours, (hours) => set({ hours }), undefined, "a week")}
        {!simple && <>
          <h3 className="rp-ex-sub">What your home cost in {year}</h3>
          <div className="rp-ex-pairs">{HOME_COSTS.map((c) => amount(c.id, c.label, draft.costs[c.id], (v) => set({ costs: { ...draft.costs, [c.id]: v } }), c.hint))}
            {number(draft.costs.other) > 0 && <FormField label="What is the something else?">{(p) => <input {...p} className="rp-input" value={draft.otherName} onChange={(e) => set({ otherName: e.target.value })} />}</FormField>}
          </div>
          <p className="rp-money-note">Leave out anything already in your costs, or it counts twice.</p>
        </>}
        {amount("months", `Months you worked there in ${year}`, draft.months, (months) => set({ months }), simple ? undefined : "The costs above are for the whole year.")}
        {asked && problem ? <p className="rp-sr-save" data-tone="error" role="alert">{problem}</p>
          : claim && <p className="rp-ex-answer" role="status"><b>{money(claim.claim)}</b> to claim: {claim.words}. It can’t turn the year into a loss.</p>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
