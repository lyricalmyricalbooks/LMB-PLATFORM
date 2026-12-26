// Block time (bookings plan 4, step 1.3; rebuilt 24 December 2026): lunch, a day off, a holiday. Clients can't book it,
// the owner still can. The day sits beside the form, so a clash shows before saving; an existing block opens here too.
import { useEffect, useMemo, useRef, useState } from "react";
import { Ban } from "lucide-react";
import toast from "react-hot-toast";
import { DestructiveButton, Dialog, PrimaryButton, SecondaryButton, TextField } from "./riso/components";
import { Initials } from "./riso/board";
import { Chips, DayStrip, FootSum, Heads, ManyChips, Pan, TwoCols, type DayNote } from "./riso/popup";
import { clockOf, clockPlus, lengthText, MoveBookingDialog, shortDate } from "./BookingWindows";
import { firstName } from "./PersonFinder";
import { bookingsAdmin, readBookingsBetween, type Booking } from "./bookingsApi";
import { blockHours, blockWhen, dayText, hourLabel, timeText, WEEKDAYS } from "./bookingsView";
import { shopTimeZone } from "../../shared/shopTimeZone";
import { addDays, blockOn, dayOf, hoursOnDay, personHoursOn, visitName, weekdayOf, zonedTime, type BookingService, type BookingSettings, type TimeBlock } from "../../shared/bookingTimes";

const ZONE = shopTimeZone();
const today = () => dayOf(Date.now(), ZONE);
const minutesOf = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };
const REASONS = ["Lunch", "Break", "Appointment", "Holiday"];
const LENGTHS = [30, 60, 120];
type Repeat = "once" | "open" | "days";
/** Monday first, as the shop reads a week. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
/** How far ahead a repeating block looks for bookings it would cover. */
const LOOK_AHEAD_DAYS = 56;

/** The bookings a block would cover: everyone's for the whole shop, one person's for theirs. */
export function blockClashes(block: TimeBlock, bookings: readonly Booking[], zone: string): Booking[] {
  return bookings.filter((b) => {
    if (b.status === "cancelled" || (block.staffId && b.staffId && b.staffId !== block.staffId)) return false;
    const day = dayOf(Date.parse(b.start), zone);
    if (!blockOn(block, day)) return false;
    const from = zonedTime(day, block.start, zone), to = block.end === "24:00" ? zonedTime(addDays(day, 1), "00:00", zone) : zonedTime(day, block.end, zone);
    return Date.parse(b.start) < to && Date.parse(b.end) > from;
  }).sort((a, b) => a.start.localeCompare(b.start));
}

export function BlockDialog({ settings, services, start, staffId = "", block, onClose, onSaved }: {
  settings: BookingSettings; services: BookingService[]; start?: string; staffId?: string; /** The block clicked on the calendar: change it or take it away. */ block?: TimeBlock;
  onClose: () => void; onSaved: (blocks: TimeBlock[]) => void;
}) {
  const from0 = block ? (block.start === "00:00" && block.end === "24:00" ? "12:00" : block.start) : start ? clockOf(start) : "12:00";
  const lastMinute = (t: string) => (t === "24:00" ? "23:59" : t);
  const known = block && REASONS.includes(block.title) ? block.title : "";
  const [reason, setReason] = useState(block ? known || "other" : start ? "" : "Lunch");
  const [own, setOwn] = useState(block && !known ? block.title : "");
  const [who, setWho] = useState(block ? block.staffId : staffId);
  // Opened from the button after noon: today's lunch has been, so tomorrow.
  const [day, setDay] = useState(block?.day || (start ? dayOf(Date.parse(start), ZONE) : clockOf(new Date().toISOString()) >= from0 ? addDays(today(), 1) : today()));
  const [strip, setStrip] = useState(day >= today() && day < addDays(today(), 7) ? today() : day);
  const [allDay, setAllDay] = useState(!!block && block.start === "00:00" && block.end === "24:00");
  const [from, setFrom] = useState(from0);
  const [to, setTo] = useState(block && block.end !== "24:00" ? block.end : lastMinute(clockPlus(from0, 60)));
  const [lastDay, setLastDay] = useState(block?.to || "");
  const [repeat, setRepeat] = useState<Repeat>(block?.weekly ? "days" : "once");
  const [days, setDays] = useState<number[]>(block?.weekly ? (block.days?.length ? block.days : [weekdayOf(block.day)]) : [weekdayOf(day)]);
  const [until, setUntil] = useState(block?.until || "");
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState<"" | "save" | "remove">("");
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [moving, setMoving] = useState<Booking | null>(null);
  const [read, setRead] = useState(0);

  const people = settings.staff.filter((p) => p.active || p.id === who);
  const person = settings.staff.find((p) => p.id === who);
  const hoursOn = (d: string) => (settings.daysOff.includes(d) || person?.daysOff.includes(d) ? [] : person ? personHoursOn(settings, person, d) : hoursOnDay(settings, d));
  const openDays = WEEK.filter((n) => (person?.ownHours ? person.hours : settings.hours)[n]?.length);
  const several = !!lastDay;
  const title = reason === "other" ? own.trim() : reason;
  const on = repeat === "open" ? openDays : days;
  const weekly = !several && repeat !== "once";
  const made: TimeBlock = {
    id: block?.id || "new", title, staffId: who, day, start: allDay ? "00:00" : from, end: allDay ? "24:00" : to, weekly, until: weekly ? until : "",
    // One weekday that is the day itself is the older "every Thursday": saved the same way it always was.
    ...(weekly && !(on.length === 1 && on[0] === weekdayOf(day)) ? { days: [...on].sort() } : {}), ...(several && lastDay > day ? { to: lastDay } : {}),
  };
  const badTimes = !allDay && !(from && to && from < to);
  const badUntil = weekly && !!until && until < day;
  const badLast = several && lastDay < day;
  const ready = !badTimes && !badUntil && !badLast && (!weekly || on.length > 0);

  // The bookings around it: the week shown, and the weeks a repeating block would reach.
  const readTo = [addDays(strip, 7), addDays(day, weekly ? LOOK_AHEAD_DAYS : 1), lastDay ? addDays(lastDay, 1) : ""].sort().at(-1)!;
  const readFrom = strip < day ? strip : day;
  useEffect(() => {
    let live = true;
    readBookingsBetween(new Date(zonedTime(readFrom, "00:00", ZONE)).toISOString(), new Date(zonedTime(readTo, "00:00", ZONE)).toISOString())
      .then((r) => { if (live) setRows(r.filter((b) => b.status !== "cancelled")); }).catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, [readFrom, readTo, read]);
  const theirs = useMemo(() => (rows || []).filter((b) => !who || !b.staffId || b.staffId === who), [rows, who]);
  const clashes = useMemo(() => (ready ? blockClashes(made, rows || [], ZONE).filter((b) => Date.parse(b.end) > Date.now()) : []), [rows, JSON.stringify(made), ready]);
  const notes = useMemo(() => Object.fromEntries(Array.from({ length: 7 }, (_, i) => addDays(strip, i)).map((d): [string, DayNote] => {
    const n = theirs.filter((b) => dayOf(Date.parse(b.start), ZONE) === d).length;
    return [d, n ? { note: `${n} booked` } : hoursOn(d).length ? { note: "Open" } : { note: "Closed", quiet: true }];
  })), [strip, theirs, who]);

  const setReasonTo = (r: string) => { setReason(r); if (r === "Holiday" && !block && !allDay) setAllDay(true); if (r === "Lunch" && allDay && !several) setAllDay(false); };
  const length = allDay ? "" : String(minutesOf(to || "00:00") - minutesOf(from || "00:00"));
  const closes = hoursOn(day).map((h) => h.end).sort().at(-1);
  const pickLength = (v: string) => {
    if (v === "several") { setLastDay(several ? "" : addDays(day, 1)); if (!several) setAllDay(true); return; }
    if (v === "all") { setAllDay(!allDay); return; }
    setAllDay(false);
    setTo(v === "rest" ? lastMinute(closes!) : lastMinute(clockPlus(from, Number(v))));
  };
  const moveStart = (t: string) => { const keep = minutesOf(to) - minutesOf(from); setFrom(t); if (t && keep > 0) setTo(lastMinute(clockPlus(t, keep))); };
  const save = async (op: "save" | "remove") => {
    setSaving(op); setProblem("");
    try {
      const { id: _new, ...sent } = made;
      const answer = await bookingsAdmin<{ blocks: TimeBlock[] }>(op === "remove" ? "removeBlock" : block ? "updateBlock" : "addBlock", { ...(block ? { id: block.id } : {}), ...(op === "save" ? { block: sent } : {}) });
      toast.success(op === "remove" ? "Block removed" : block ? "Block changed" : weekly ? "Blocked every week" : "Time blocked");
      onSaved(answer.blocks);
    } catch (e: any) { setProblem(e?.message || "That didn't save. Please try again."); } finally { setSaving(""); }
  };
  const one = clashes.length === 1 ? clashes[0] : null;
  const service = one && services.find((s) => s.id === one.serviceId);
  const movable = one && service && one.status === "confirmed" && !one.course && Date.parse(one.start) > Date.now();
  return (
    <Dialog open onClose={onClose} size="wide" title={block ? block.title || "Blocked time" : "Block time"} mark={{ icon: <Ban size={20} />, tone: "lilac" }} description="Clients can't book it. You still can."
      footerStart={<FootSum title={badTimes || badLast ? "Pick an end after the start" : allDay ? "All day" : blockHours(made)}>{several ? `${shortDate(day)} to ${shortDate(lastDay)}` : weekly && !on.length ? "Pick the days" : blockWhen(made)}{person ? ` · ${person.name}` : ""}</FootSum>}
      footer={<>{block && <DestructiveButton onClick={() => void save("remove")} busy={saving === "remove"} disabled={!!saving}>Remove</DestructiveButton>}
        <SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={() => void save("save")} disabled={!ready || !!saving} busy={saving === "save"}>{block ? "Save" : "Block time"}</PrimaryButton></>}>
      <TwoCols left={<>
        <Pan title="What it's for">
          <Chips label="What it's for" hideLabel options={[...REASONS.map((r) => ({ value: r, label: r })), { value: "other", label: "Something else" }]} value={reason || null} onChange={setReasonTo} />
          {reason === "other" && <TextField label="In your words (optional)" placeholder="Team meeting" value={own} maxLength={60} autoFocus={!block} onChange={(e) => setOwn(e.target.value)} />}
          {people.length > 0 && <Chips label="Who" options={[{ value: "", label: "Everyone" }, ...people.map((p) => ({ value: p.id, label: <><Initials name={p.name} size={30} />{p.name}</>, says: p.name }))]} value={who} onChange={setWho} />}
        </Pan>
        <Pan title="When">
          <DayStrip from={strip} value={day} min={day < today() ? day : today()} notes={rows ? notes : undefined} onFrom={setStrip}
            onPick={(d) => { if (days.length === 1 && days[0] === weekdayOf(day)) setDays([weekdayOf(d)]); if (lastDay && lastDay <= d) setLastDay(addDays(d, 1)); setDay(d); }} />
          {several && <TextField label="Last day" type="date" value={lastDay} min={day} onChange={(e) => e.target.value && setLastDay(e.target.value)} />}
          {!allDay && (
            <div className="bkg-two">
              <TextField label="From" type="time" step={300} value={from} onChange={(e) => moveStart(e.target.value)} />
              <TextField label="To" type="time" step={300} value={to} onChange={(e) => setTo(e.target.value)} error={badTimes ? "Pick an end after the start." : undefined} />
            </div>
          )}
          <ManyChips label="Or tap how long" value={several ? ["several", ...(allDay ? ["all"] : [])] : allDay ? ["all"] : [length, ...(closes && to === closes && !LENGTHS.includes(Number(length)) ? ["rest"] : [])]} onToggle={pickLength}
            options={[...LENGTHS.map((n) => ({ value: String(n), label: lengthText(n) })), ...(closes && closes > from ? [{ value: "rest", label: "Rest of the day" }] : []), { value: "all", label: "All day" }, { value: "several", label: "Several days" }]} />
        </Pan>
      </>} right={<>
        {clashes.length > 0 && (
          <Heads title={one ? `${firstName(one.customer.name)} is booked ${dayOf(Date.parse(one.start), ZONE) === day ? "" : `${shortDate(dayOf(Date.parse(one.start), ZONE))} `}at ${timeText(one.start, ZONE)}` : `${clashes.length} bookings are in this time`}
            action={movable ? <SecondaryButton size="sm" onClick={() => setMoving(one)}>Move {firstName(one!.customer.name)}</SecondaryButton> : undefined}>
            {one ? "Blocking keeps that booking where it is." : `${clashes.slice(0, 3).map((b) => `${firstName(b.customer.name)}, ${shortDate(dayOf(Date.parse(b.start), ZONE))}`).join("; ")}${clashes.length > 3 ? ` and ${clashes.length - 3} more` : ""}. Blocking keeps them where they are.`}
          </Heads>
        )}
        <Pan title={dayText(day, "long")}>
          <DayPreview day={day} block={ready ? made : null} title={title || "Blocked"} bookings={theirs.filter((b) => dayOf(Date.parse(b.start), ZONE) === day)} hours={hoursOn(day)}
            onTap={(t) => { setAllDay(false); const keep = badTimes ? 60 : minutesOf(to) - minutesOf(from); setFrom(t); setTo(lastMinute(clockPlus(t, keep))); }} />
        </Pan>
        {!several && (
          <Pan title="Repeat">
            <Chips label="Repeat" hideLabel options={[{ value: "once", label: "Just once" }, { value: "open", label: "Every day I'm open", disabled: !openDays.length }, { value: "days", label: "Pick days" }]} value={repeat} onChange={(v) => setRepeat(v as Repeat)} />
            {repeat === "days" && <ManyChips round label="Days of the week" hideLabel options={WEEK.map((n) => ({ value: String(n), label: WEEKDAYS[n][0], says: WEEKDAYS[n] }))} value={days.map(String)}
              onToggle={(v) => setDays((d) => (d.includes(Number(v)) ? d.filter((n) => n !== Number(v)) : [...d, Number(v)]))} />}
            {weekly && <TextField label="Until (optional)" type="date" value={until} min={day} onChange={(e) => setUntil(e.target.value)} error={badUntil ? "Pick a day after it starts." : undefined} />}
          </Pan>
        )}
        {problem && <p className="bkg-error" role="alert">{problem}</p>}
      </>} />
      {moving && service && <MoveBookingDialog booking={moving} service={service} settings={settings} onClose={() => setMoving(null)} onMoved={() => setRead((n) => n + 1)} />}
    </Dialog>
  );
}

const HOUR_PX = 37;
/** The day as it is, with the new block on it. A tap on an empty hour starts the block there (the From box does the same). */
function DayPreview({ day, block, title, bookings, hours, onTap }: { day: string; block: TimeBlock | null; title: string; bookings: Booking[]; hours: { start: string; end: string }[]; onTap: (hhmm: string) => void }) {
  const grid = useRef<HTMLDivElement>(null);
  const spans = bookings.map((b) => { const a = minutesOf(clockOf(b.start)); return { b, a, z: Math.min(1440, a + Math.max(15, (Date.parse(b.end) - Date.parse(b.start)) / 60_000)) }; }).sort((x, y) => x.a - y.a);
  // Bookings at the same time stand side by side; a run of them that overlap shares the width.
  const placed: ((typeof spans)[number] & { lane: number; lanes: number })[] = [];
  let group: typeof placed = [], ends: number[] = [];
  for (const s of spans) {
    if (group.length && s.a >= Math.max(...ends)) { group = []; ends = []; }
    let lane = ends.findIndex((e) => e <= s.a);
    if (lane < 0) lane = ends.length;
    ends[lane] = s.z;
    const p = { ...s, lane, lanes: 1 };
    group.push(p); placed.push(p);
    for (const g of group) g.lanes = ends.length;
  }
  const whole = block?.start === "00:00" && block.end === "24:00";
  const marks = [...hours.flatMap((h) => [minutesOf(h.start), minutesOf(h.end)]), ...spans.flatMap((s) => [s.a, s.z]), ...(block && !whole ? [minutesOf(block.start), minutesOf(block.end)] : [])];
  const first = Math.floor(Math.min(...(marks.length ? marks : [540])) / 60), last = Math.max(first + 4, Math.ceil(Math.max(...(marks.length ? marks : [1020])) / 60));
  const top = (m: number) => ((Math.max(m, first * 60) - first * 60) / 60) * HOUR_PX;
  const box = (a: number, z: number) => ({ top: top(a), height: Math.max(18, top(Math.min(z, last * 60)) - top(a) - 3) });
  return (
    <div className="bkg-preview" ref={grid} onClick={(e) => {
      const y = e.clientY - (grid.current?.getBoundingClientRect().top || 0);
      const m = Math.max(0, Math.min(23 * 60 + 30, first * 60 + Math.floor((y / HOUR_PX) * 4) * 15));
      onTap(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
    }}>
      {Array.from({ length: last - first }, (_, i) => <div key={i} className="bkg-preview-hour"><span>{hourLabel((first + i) * 60)}</span></div>)}
      <div className="bkg-preview-body">
        {block && blockOn(block, day) && <div className="bkg-preview-block" style={whole ? { top: 0, height: (last - first) * HOUR_PX - 3 } : box(minutesOf(block.start), minutesOf(block.end))}><strong>{title}</strong></div>}
        {placed.map(({ b, a, z, lane, lanes }) => (
          <div key={b.id} className="bkg-preview-booking" data-narrow={lanes > 2 || undefined} data-short={z - a < 45 || undefined} title={b.customer.name} style={{ ...box(a, z), left: `${(lane / lanes) * 76 + 24}%`, width: `calc(${76 / lanes}% - 4px)` }}><strong>{lanes > 2 ? b.customer.name.split(" ")[0] : b.customer.name}</strong>{lanes < 3 && z - a >= 60 && <span>{visitName(b)}</span>}</div>
        ))}
      </div>
    </div>
  );
}
