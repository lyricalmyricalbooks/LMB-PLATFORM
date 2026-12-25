// Analytics › Notes (an extra feature, shared/extraFeatures.ts): what happened on a day, pinned to the sales chart, and
// what the shop took from then on. The working out is dayNotes.ts; approved design 24 December 2026.
import { useEffect, useMemo, useState, type PointerEvent } from "react";
import toast from "react-hot-toast";
import { DoorClosed, Flag, Mail, Megaphone, Store, Tag, type LucideIcon } from "lucide-react";
import { shopDayKey } from "../../lib/shopDay";
import { plainError } from "../plainError";
import { daysOf } from "../analytics/analyticsModel";
import type { Order } from "../overview/overviewInsights";
import { moneyFigure as money } from "../overview/OverviewParts";
import { resolveRange, type Preset } from "../overview/overviewRange";
import { ActionMenu, Dialog, LoadingState, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { Chips } from "../riso/popup";
import { dayTakings, effectWords, NOTE_KINDS, noteDates, noteEffect, pinsFor, type NoteEffect, type DayNote, type NoteKind } from "./dayNotes";
import { reportsStore } from "./reportsStore";
import { orderFigures, ordersBetween } from "../analytics/storyFigures";
import { OrderParts } from "../analytics/FigureStory";
import { Facts } from "../riso/story";
import "./reports.css";

const LOOK: Record<NoteKind, [LucideIcon, "mint" | "sky" | "apricot"]> = { newsletter: [Mail, "mint"], offer: [Tag, "apricot"], post: [Megaphone, "mint"], event: [Store, "apricot"], closed: [DoorClosed, "sky"], other: [Flag, "sky"] };
const SPANS: Array<{ id: Preset; label: string }> = [{ id: "30d", label: "Last 30 days" }, { id: "90d", label: "Last 90 days" }, { id: "365d", label: "Last 12 months" }];
const dayWords = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
const SHOWN = 6;

export function NotesTab({ orders }: { orders: Order[] | null }) {
  const [notes, setNotes] = useState<DayNote[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [span, setSpan] = useState<Preset>("30d");
  const [editing, setEditing] = useState<DayNote | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () => { setFailed(false); reportsStore.loadNotes().then(setNotes, () => setFailed(true)); };
  useEffect(load, []);

  const today = shopDayKey(Date.now());
  const takings = useMemo(() => dayTakings(orders || []), [orders]);
  const keep = async (change: (was: DayNote[]) => DayNote[], done: string) => {
    setBusy(true);
    try { setNotes(await reportsStore.changeNotes(change)); toast.success(done); setEditing(null); }
    catch (err) { toast.error(plainError(err, "That didn't save. Your note is still on screen")); }
    finally { setBusy(false); }
  };
  if (!orders) return <LoadingState label="Reading your orders…" />;
  const newest = [...(notes || [])].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  return (
    <><div className="rr-notes rp-board">
      <Chart takings={takings} notes={notes || []} span={span} onSpan={setSpan} onOpen={setEditing}
        onAdd={notes ? () => setEditing({ id: "", kind: "newsletter", title: "Newsletter went out", day: today }) : undefined} />
      {failed ? <section className="rr-empty" data-phone=""><p>Your notes couldn't be read.</p><SecondaryButton onClick={load}>Try again</SecondaryButton></section>
        : !notes ? <LoadingState label="Opening your notes…" />
          : !newest.length ? <section className="rr-empty" data-phone=""><Flag size={26} aria-hidden /><h2>Remember why a day was busy</h2><p>Add a newsletter, an offer or a storm. You'll see what you took before and after it.</p></section>
            : (all ? newest : newest.slice(0, SHOWN)).map((n) => <Note key={n.id} note={n} takings={takings} today={today} onOpen={() => setEditing(n)} />)}
      {newest.length > SHOWN && <SecondaryButton className="rr-more" data-phone="" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${newest.length} notes`}</SecondaryButton>}
      </div>
      {editing && <NoteWindow key={editing.id || "new"} note={editing} orders={orders} effect={editing.id ? noteEffect(editing, takings, today) : null} busy={busy} onClose={() => setEditing(null)}
        onDelete={() => void keep((was) => was.filter((n) => n.id !== editing.id), "Note deleted")}
        onSave={(note) => void keep((was) => (note.id ? was.map((n) => (n.id === note.id ? note : n)) : [{ ...note, id: `n${Date.now().toString(36)}` }, ...was]), note.id ? "Note saved" : "Note added")} />}
    </>
  );
}

function Note({ note, takings, today, onOpen }: { note: DayNote; takings: Map<string, number>; today: string; onOpen: () => void }) {
  const [Icon, tone] = LOOK[note.kind];
  const effect = noteEffect(note, takings, today);
  return (
    <section className="rr-note" data-phone="" data-tone={tone}>
      <header><i aria-hidden="true"><Icon size={22} /></i><div><h3><button type="button" onClick={onOpen} aria-label={`Change ${note.title}`}>{note.title}</button></h3><p>{noteDates(note, today)}</p></div></header>
      {effect ? <><strong>{money(effect.took)}</strong><p>{effectWords(note, effect, money)}</p></> : <><strong data-words="">Coming up</strong><p>What you take shows here from that day.</p></>}
    </section>
  );
}

const TOP = 18, FLOOR = 92; // Percent of the chart's height the line may use, leaving room for a pin above the highest day.
function Chart({ takings, notes, span, onSpan, onOpen, onAdd }: { takings: Map<string, number>; notes: DayNote[]; span: Preset; onSpan: (id: Preset) => void; onOpen: (n: DayNote) => void; onAdd?: () => void }) {
  const days = useMemo(() => daysOf(resolveRange(span)), [span]);
  const values = days.map((d) => takings.get(d) || 0), top = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const x = (i: number) => 2 + (i / (days.length - 1)) * 96, y = (v: number) => FLOOR - (v / top) * (FLOOR - TOP - 14);
  const line = values.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(" L");
  const [at, setAt] = useState<number | null>(null);
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(days.length - 1, Math.round((((e.clientX - box.left) / box.width) * 100 - 2) / 96 * (days.length - 1)))));
  };
  const marks = [0, 1, 2, 3, 4].map((n) => days[Math.round((n / 4) * (days.length - 1))]);
  const label = SPANS.find((s) => s.id === span)?.label ?? "";
  // A pin stands above the busiest day near it, not just its own, so its name never covers the line.
  const near = Math.ceil(days.length * .07), peak = (i: number) => Math.max(...values.slice(Math.max(0, i - near), i + near + 1));
  return (
    <section className="rr-chart" aria-label={`Sales, ${label.toLowerCase()}: ${money(total)}`}>
      <header><div><span>Sales</span><h2>{money(total)}</h2></div>
        <div className="rr-acts"><ActionMenu label="Days shown" text={label} actions={SPANS.map((s) => ({ label: s.label, checked: s.id === span, onSelect: () => onSpan(s.id) }))} />
          <PrimaryButton disabled={!onAdd} onClick={onAdd}><Flag size={17} aria-hidden /> Add a note</PrimaryButton></div></header>
      <div className="rr-plot" onPointerMove={point} onPointerLeave={() => setAt(null)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={`M${line} L98,100 L2,100Z`} className="rr-area" /><path d={`M${line}`} className="rr-line" /></svg>
        {at !== null && <div className="rr-at" style={{ left: `${x(at)}%`, top: `${y(values[at])}%` }} data-side={at < days.length * .12 ? "start" : at > days.length * .88 ? "end" : undefined} aria-hidden="true"><span>{dayWords(days[at])}<b>{money(values[at])}</b></span></div>}
        {pinsFor(notes, days).map(({ note, at: i, up, named }) => {
          const [Icon, tone] = LOOK[note.kind];
          return <button key={note.id} type="button" className="rr-pin" data-tone={tone} data-named={named || undefined} data-side={i < days.length * .1 ? "start" : i > days.length * .9 ? "end" : undefined}
            style={{ left: `${x(i)}%`, top: `calc(${y(peak(i))}% - ${up * 40}px)` }} aria-label={`${note.title}, ${dayWords(note.day)}`} onClick={() => onOpen(note)}><em>{note.title}</em><i><Icon size={19} aria-hidden /></i></button>;
        })}
      </div>
      <footer aria-hidden="true">{marks.map((d) => <span key={d}>{dayWords(d)}</span>)}</footer>
    </section>
  );
}

function NoteWindow({ note, orders, effect, busy, onClose, onSave, onDelete }: { note: DayNote; orders: Order[]; effect: NoteEffect | null; busy: boolean; onClose: () => void; onSave: (n: DayNote) => void; onDelete: () => void }) {
  const [draft, setDraft] = useState(note);
  const [long, setLong] = useState(!!note.until);
  const wrong = long && !!draft.until && draft.until < draft.day;
  const ready = !!draft.title.trim() && /^\d{4}-\d{2}-\d{2}$/.test(draft.day) && !wrong;
  // A ready-written name follows the kind until the owner writes their own.
  const pick = (kind: NoteKind) => setDraft((was) => ({ ...was, kind, title: !was.title || NOTE_KINDS.some((k) => k.title === was.title) ? NOTE_KINDS.find((k) => k.id === kind)?.title ?? "" : was.title }));
  const save = () => { if (ready) onSave({ id: draft.id, kind: draft.kind, title: draft.title.trim(), day: draft.day, ...(long && draft.until && draft.until > draft.day ? { until: draft.until } : {}) }); };
  const [Icon, tone] = LOOK[draft.kind];
  const figures = useMemo(() => (effect ? orderFigures(ordersBetween(orders, note.day, effect.days), orders) : null), [effect, orders, note.day]);
  return (
    <Dialog open size="md" onClose={onClose} unsaved={draft.kind !== note.kind} title={note.id ? "Change this note" : "Add a note"} mark={{ icon: <Icon size={22} aria-hidden />, tone }}
      footerStart={note.id ? <SecondaryButton disabled={busy} onClick={onDelete}>Delete</SecondaryButton> : undefined}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy || !ready} onClick={save}>{busy ? "Saving…" : "Save"}</PrimaryButton></>}>
      <form className="rr-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Chips label="What happened?" options={NOTE_KINDS.map((k) => ({ value: k.id, label: k.label }))} value={draft.kind} onChange={pick} />
        <TextField label="Name it" placeholder={draft.kind === "offer" ? "Gift boxes 10% off" : draft.kind === "event" ? "Winter market" : "A few words"} maxLength={80} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <Chips label="How long?" options={[{ value: "day", label: "One day" }, { value: "days", label: "A few days" }]} value={long ? "days" : "day"} onChange={(v) => setLong(v === "days")} />
        <div className="rr-dates">
          <TextField type="date" label={long ? "First day" : "Day"} value={draft.day} onChange={(e) => setDraft({ ...draft, day: e.target.value })} />
          {long && <TextField type="date" label="Last day" min={draft.day} value={draft.until || ""} error={wrong ? "This is before the first day" : undefined} onChange={(e) => setDraft({ ...draft, until: e.target.value })} />}
        </div>
      </form>
      {effect && figures && <div className="rp-story rr-did">
        <h3>What it did</h3>
        <Facts facts={[{ label: effect.days === 1 ? "That day" : `Those ${effect.days} days`, value: money(effect.took), note: `${figures.orders.length} ${figures.orders.length === 1 ? "order" : "orders"}` }, { label: effect.days === 1 ? "The day before" : `The ${effect.days} days before`, value: money(effect.before) }]} />
        <OrderParts figures={figures} none="Nobody bought in that time." />
      </div>}
    </Dialog>
  );
}
