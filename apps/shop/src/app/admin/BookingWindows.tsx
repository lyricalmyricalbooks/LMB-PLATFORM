// The windows that book someone in: New booking, Book again, Move, book from the waitlist, and Add a person to a class
// (24 December 2026). Finding the customer, picking a day with free times and what happens after saving live here once.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check as CheckMark, Copy, CreditCard, Plus, RotateCcw } from "lucide-react";
import toast from "react-hot-toast";
import { Dialog, GhostButton, LoadingState, PrimaryButton, SearchField, SecondaryButton, SelectField, StatusBadge, TextField, Toggle } from "./riso/components";
import { Initials } from "./riso/board";
import { Chips, DayStrip, FootSum, Heads, ManyChips, NextSteps, Pan, SavedTicket, TwoCols, type Chip, type DayNote, type NextStep } from "./riso/popup";
import { firstName, looksLikeEmail, NOBODY_YET, PersonFinder, whoReady, type Who } from "./PersonFinder";
import { forgetPeople, type LastVisit } from "./peopleStore";
import { bookingsAdmin, readBookingSetup, type Booking } from "./bookingsApi";
import { serviceFromText } from "./bookFromMessage";
import { dayText, moneyText, timeText } from "./bookingsView";
import { copyText } from "./clipboard";
import { SHOP_CURRENCY } from "./moneySign";
import { shopTimeZone } from "../../shared/shopTimeZone";
import { addDays, booksByPerson, dayOf, forPerson, lengthName, MAX_RUN_DAYS, MAX_RUN_VISITS, MAX_RUN_WEEKS, staffFor, withExtras, withLength, zonedTime, type BookingExtra, type BookingService, type BookingSettings } from "../../shared/bookingTimes";
import "./bookings.css";

const ZONE = shopTimeZone();
const today = () => dayOf(Date.now(), ZONE);
const plusMinutes = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString();
const isGroup = (s: BookingService) => s.places > 1 || !!(s.courseDates || []).length;
/** "Thu, Dec 24". */
export const shortDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
/** "1:30 to 2:00 PM": the first AM or PM is left out when both are the same. */
export const spanText = (start: string, minutes: number) => {
  const a = timeText(start, ZONE), b = timeText(plusMinutes(start, minutes), ZONE), half = / ?[AP]M$/i;
  return `${a.match(half)?.[0] === b.match(half)?.[0] ? a.replace(half, "") : a} to ${b}`;
};
export const lengthText = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} hour${m === 60 ? "" : "s"}`);

/** The shop's clock time of a moment ("09:30"), for the time boxes. */
export const clockOf = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const clockPlus = (hhmm: string, minutes: number) => {
  const [h, m] = hhmm.split(":").map(Number);
  const total = Math.min(24 * 60, h * 60 + m + minutes);
  return total === 24 * 60 ? "24:00" : `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/** The warning before booking over a taken time (plan 4, 1.4): plain, and the choice stays the owner's. */
export function OverWarning({ what }: { what: string }) {
  return (
    <div className="bkg-over" role="alert">
      <strong>{what}</strong>
      <span>You can still book over it. Both bookings stay on your calendar, so make sure someone can see both clients.</span>
    </div>
  );
}


export type Picked = { day: string; /** The start, "" until one is picked. */ start: string; /** Booked over a taken time, after the warning. */ over: boolean };

/**
 * The day and time: a week of days with how many times are free on each, the first free time in one tap, and the free
 * times grouped by part of the day. A picked time stays picked when the service, person or day changes, if it is still free.
 */
export function WhenPick({ service, value, onChange, wanted = "", except = "", staffId = "", extras = [], length = "", allowOver = false }: {
  service: BookingService; value: Picked; onChange: (p: Picked) => void;
  /** A start asked for (a tap on the calendar): picked as soon as the times load, if it is free. */ wanted?: string;
  /** The booking being moved: its own time counts as free. */ except?: string;
  /** Only this person's free times ("" = anyone on the team, or the shop's one calendar). */ staffId?: string;
  /** The add-ons and length chosen: the free times fit the longer booking. */ extras?: string[]; length?: string;
  /** A taken time may be booked on purpose, after a warning (one-to-one only). */ allowOver?: boolean;
}) {
  const { day, start, over } = value;
  const set = useRef(onChange); set.current = onChange;
  const [from, setFrom] = useState(() => (day < addDays(today(), 7) && day >= today() ? today() : day));
  const [times, setTimes] = useState<string[] | null>(null);
  const [notes, setNotes] = useState<Record<string, DayNote>>({});
  const [problem, setProblem] = useState("");
  const [finding, setFinding] = useState(false);
  const [other, setOther] = useState<string | null>(null);
  // What to pick once the times are in. `asked`: the owner named this time, so say so when it isn't free.
  const aim = useRef({ start: wanted, asked: !!wanted && !except });
  const [missed, setMissed] = useState("");
  const group = isGroup(service);
  const ask = { serviceId: service.id, except, staffId, ...(extras.length ? { extras } : {}), ...(length ? { length } : {}) };
  const what = JSON.stringify(ask);

  useEffect(() => {
    let live = true;
    setTimes(null); setProblem(""); setMissed("");
    set.current({ day, start: "", over: false });
    bookingsAdmin<{ times: string[] }>("times", { ...ask, day }).then((r) => {
      if (!live) return;
      setTimes(r.times);
      const want = aim.current.start && dayOf(Date.parse(aim.current.start), ZONE) === day ? aim.current : null;
      const hit = want && r.times.find((t) => Date.parse(t) === Date.parse(want.start));
      if (hit) set.current({ day, start: hit, over: false });
      else if (want?.asked) setMissed(want.start);
    }).catch((e) => { if (live) { setTimes([]); setProblem(e?.message || "The free times couldn't be read. Try again."); } });
    return () => { live = false; };
  }, [day, what]);
  useEffect(() => {
    let live = true;
    setNotes({});
    bookingsAdmin<{ days?: { day: string; free: number }[] }>("freeDays", { ...ask, from, days: 7 })
      .then((r) => { if (live) setNotes(Object.fromEntries((r.days || []).map((d) => [d.day, { note: d.free ? `${d.free} free` : "None", quiet: !d.free }]))); })
      // The counts are a help, never a gate: without them any day can still be opened.
      .catch(() => {});
    return () => { live = false; };
  }, [from, what]);

  const toDay = (d: string) => {
    if (d === day) return;
    // The same time of day carries over to the new day, quietly.
    const was = start || aim.current.start;
    aim.current = { start: was ? new Date(zonedTime(d, clockOf(was), ZONE)).toISOString() : "", asked: false };
    setOther(null);
    onChange({ day: d, start: "", over: false });
  };
  const pick = (t: string, isOver = false) => { aim.current = { start: t, asked: false }; if (!isOver) setMissed(""); onChange({ day, start: t, over: isOver }); };
  const firstFree = async () => {
    setFinding(true); setProblem("");
    try {
      const r = await bookingsAdmin<{ first?: string }>("freeDays", { ...ask, from: today(), days: 1, first: true });
      if (!r.first) { setProblem("Nothing is free in the next two months."); return; }
      const d = dayOf(Date.parse(r.first), ZONE);
      if (d === day) pick(r.first);
      else {
        aim.current = { start: r.first, asked: false };
        if (d < from || d > addDays(from, 6)) setFrom(d);
        onChange({ day: d, start: "", over: false });
      }
    } catch (e: any) { setProblem(e?.message || "The free times couldn't be read. Try again."); } finally { setFinding(false); }
  };
  const typed = other && /^\d\d:\d\d$/.test(other) ? new Date(zonedTime(day, other, ZONE)).toISOString() : "";
  const takeTyped = () => {
    if (!typed) return;
    const free = times?.find((t) => Date.parse(t) === Date.parse(typed));
    // Outside the hours, or between two offered times: the server still refuses it if it clashes.
    pick(free || typed); setOther(null);
  };
  const parts = [["Morning", 0, 12], ["Afternoon", 12, 17], ["Evening", 17, 24]] as const;
  const own = start && !over && times && !times.includes(start) ? start : "";
  return (
    <>
      <DayStrip from={from} value={day} min={today() < day ? today() : day} notes={notes} onPick={toDay} onFrom={setFrom}
        action={!except && !group ? <SecondaryButton size="sm" onClick={() => void firstFree()} busy={finding}>First free time</SecondaryButton> : undefined} />
      {missed && !(start && !over) && (over ? <OverWarning what={`${timeText(missed, ZONE)} isn't free for ${service.name}.`} /> : (
        <Heads title={`${timeText(missed, ZONE)} isn't free for ${service.name}`} action={allowOver ? <SecondaryButton size="sm" onClick={() => pick(missed, true)}>Book it anyway</SecondaryButton> : undefined}>
          Pick another time{allowOver ? ", or book over it." : "."}
        </Heads>
      ))}
      {times === null ? <LoadingState label="Finding free times…" /> : (
        <>
          {times.length === 0 && !problem && <p className="rp-hint">No free time {day === today() ? "left today" : `on ${dayText(day, "long")}`}.</p>}
          {parts.map(([name, a, b]) => {
            const here = times.filter((t) => { const h = Number(clockOf(t).slice(0, 2)); return h >= a && h < b; });
            return here.length ? <Chips key={name} label={name} options={here.map((t): Chip<string> => ({ value: t, label: timeText(t, ZONE) }))} value={start} onChange={(t) => pick(t)} /> : null;
          })}
          {own && <Chips label="Your own time" options={[{ value: own, label: timeText(own, ZONE) }]} value={own} onChange={() => {}} />}
          {!group && (other === null ? <GhostButton size="sm" className="rp-pop-more" onClick={() => setOther(start ? clockOf(start) : "")}>Another time</GhostButton> : (
            <div className="bkg-owntime">
              <TextField label="Another time" type="time" step={300} value={other} data-not-typed onChange={(e) => setOther(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") takeTyped(); }} />
              <SecondaryButton onClick={takeTyped} disabled={!typed || Date.parse(typed) < Date.now()}>Use it</SecondaryButton>
            </div>
          ))}
        </>
      )}
      {problem && <p className="bkg-error" role="alert">{problem}</p>}
    </>
  );
}

/** Saves, keeps the words of what went wrong, and offers to book over a time that turned out to be taken. */
function useSave(run: (over: boolean) => Promise<void>, mayOver: boolean) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<{ words: string; taken: boolean } | null>(null);
  const save = async (over = false) => {
    setSaving(true); setProblem(null);
    try { await run(over); } catch (e: any) { setProblem({ words: e?.message || "That didn't save. Please try again.", taken: e?.code === "taken" && mayOver }); } finally { setSaving(false); }
  };
  const node = problem && (
    <div role="alert"><Heads title={problem.words} action={problem.taken ? <SecondaryButton size="sm" onClick={() => void save(true)} disabled={saving}>Book over it</SecondaryButton> : undefined} /></div>
  );
  return { saving, save, node, clear: () => setProblem(null) };
}

/** Picks a day and one of its free times for a booking that exists or is waiting. `onPick` throws to keep the window open. */
export function TimeDialog({ title, description, service, initialDay, wanted = "", except = "", staffId = "", confirmLabel, was, onClose, onPick, children, after, allowOver = false }: {
  title: string; description?: string; service: BookingService; initialDay: string; wanted?: string; except?: string; staffId?: string; confirmLabel: string;
  /** Where it is now, for a move. */ was?: string; onClose: () => void; onPick: (startIso: string, over: boolean) => Promise<void>; children?: ReactNode; /** Under the times. */ after?: ReactNode; allowOver?: boolean;
}) {
  const [when, setWhen] = useState<Picked>({ day: initialDay, start: "", over: false });
  const same = !!was && !!when.start && Date.parse(was) === Date.parse(when.start);
  const { saving, save, node, clear } = useSave((over) => onPick(when.start, over || when.over), allowOver);
  return (
    <Dialog open onClose={onClose} title={title} description={description}
      footerStart={when.start ? <FootSum title={`${shortDate(when.day)}, ${timeText(when.start, ZONE)}`}>{was ? (same ? "Where it is now" : `Was ${shortDate(dayOf(Date.parse(was), ZONE))}, ${timeText(was, ZONE)}`) : service.name}</FootSum> : undefined}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={() => void save()} disabled={!when.start} busy={saving}>{confirmLabel}</PrimaryButton></>}>
      <div className="rp-pop">
        <Pan>
          {children}
          <WhenPick service={service} value={when} onChange={(p) => { clear(); setWhen(p); }} wanted={wanted} except={except} staffId={staffId} allowOver={allowOver} />
        </Pan>
        {after}
        {node}
      </div>
    </Dialog>
  );
}

/** Moves a booking: from its own window, or from a clash while blocking time. */
export function MoveBookingDialog({ booking: b, service, settings, onClose, onMoved }: { booking: Booking; service: BookingService; settings: BookingSettings; onClose: () => void; onMoved?: () => void }) {
  const [staffId, setStaffId] = useState(b.staffId || "");
  const [tell, setTell] = useState(looksLikeEmail(b.customer.email || ""));
  const first = firstName(b.customer.name) || "them";
  return (
    <TimeDialog title="Move booking" description={`${b.customer.name} · ${b.serviceName}${b.parts?.length ? ". The whole visit moves together." : ""}`} service={{ ...service, minutes: b.minutes }}
      initialDay={dayOf(Math.max(Date.now(), Date.parse(b.start)), ZONE)} wanted={b.start} except={b.id} was={b.start} confirmLabel="Move here" staffId={staffId} allowOver={!isGroup(service)} onClose={onClose}
      after={b.customer.email ? <Toggle label={`Email ${first} the new time`} checked={tell} onChange={setTell} /> : <p className="rp-hint">No email on this booking, so tell {first} yourself.</p>}
      onPick={async (start, over) => {
        await bookingsAdmin("move", { id: b.id, start, ...(staffId !== (b.staffId || "") ? { staffId } : {}), notify: tell, ...(over ? { over: true } : {}) });
        toast.success(tell ? `Moved. ${first} has an email with the new time.` : "Booking moved");
        onMoved?.(); onClose();
      }}>
      {!b.parts?.length && <PersonPick settings={settings} serviceId={b.serviceId} value={staffId} onChange={setStaffId} />}
    </TimeDialog>
  );
}

/** Books someone into a class start that still has room: someone who rang, or signed up at the counter. */
export function AddToClassDialog({ service, start, left, onClose }: { service: BookingService; start: string; left: number; onClose: () => void }) {
  const [who, setWho] = useState<Who>(NOBODY_YET);
  const [note, setNote] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [again, setAgain] = useState(false);
  const [room, setRoom] = useState(left);
  const [round, setRound] = useState(0);
  const first = firstName(who.name);
  const { saving, save, node } = useSave(async () => {
    await bookingsAdmin("create", { serviceId: service.id, start, ...who, note, sendEmail });
    forgetPeople();
    toast.success(`${who.name.trim()} is in ${service.name}`);
    if (!again || room <= 1) { onClose(); return; }
    setRoom(room - 1); setWho(NOBODY_YET); setNote(""); setRound(round + 1);
  }, false);
  return (
    <Dialog open onClose={onClose} title={`Add a person · ${service.name}`} unsaved={whoReady(who)}
      description={`${dayText(dayOf(Date.parse(start), ZONE), "long")}, ${timeText(start, ZONE)}. ${room === 1 ? "1 place" : `${room} places`} left.`}
      footer={<><SecondaryButton onClick={onClose}>{round ? "Done" : "Cancel"}</SecondaryButton><PrimaryButton onClick={() => void save()} disabled={!whoReady(who)} busy={saving}>{first ? `Add ${first}` : "Add to class"}</PrimaryButton></>}>
      <div className="rp-pop">
        <Pan title="Who it's for"><PersonFinder key={round} value={who} onChange={setWho} autoFocus /></Pan>
        <Pan>
          <TextField label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          {who.email.trim() && <Toggle label={`Email ${first || "them"} the details`} checked={sendEmail} onChange={setSendEmail} />}
          {room > 1 && <Toggle label="Add someone else after this" checked={again} onChange={setAgain} />}
        </Pan>
        {node}
      </div>
    </Dialog>
  );
}

/** "With": anyone free or one person who does the service. Nothing in a shop that books as one calendar. */
export function PersonPick({ settings, serviceId, value, onChange }: { settings: BookingSettings; serviceId: string; value: string; onChange: (id: string) => void }) {
  if (!booksByPerson(settings)) return null;
  const people = staffFor(settings, serviceId);
  // Someone who no longer does it (or left) stays listed for the booking they already have.
  const current = value && !people.some((p) => p.id === value) ? settings.staff.find((p) => p.id === value) : undefined;
  return (
    <SelectField label="With" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Anyone free</option>
      {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      {current && <option value={current.id} disabled>{current.name} (doesn't do this now)</option>}
    </SelectField>
  );
}

/** The dates of a standing appointment, each marked free or taken (op runCheck), under New booking's times. */
function RunDates({ serviceId, start, run, staffId, extras = [], length = "", onFree }: { serviceId: string; start: string; run: { everyWeeks: number; visits: number }; staffId: string; extras?: string[]; length?: string; onFree: (free: boolean) => void }) {
  const [visits, setVisits] = useState<{ start: string; free: boolean }[] | null>(null);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let live = true;
    setVisits(null); setProblem(""); onFree(false);
    bookingsAdmin<{ visits: { start: string; free: boolean }[] }>("runCheck", { serviceId, start, run, staffId, ...(extras.length ? { extras } : {}), ...(length ? { length } : {}) })
      .then((r) => { if (live) { setVisits(r.visits); onFree(r.visits.every((v) => v.free)); } })
      .catch((e) => live && setProblem(e?.message || "The dates couldn't be checked."));
    return () => { live = false; };
  }, [serviceId, start, run.everyWeeks, run.visits, staffId, extras.join(","), length]);
  if (problem) return <p className="bkg-error" role="alert">{problem}</p>;
  if (!visits) return <LoadingState label="Checking every date…" />;
  const taken = visits.filter((v) => !v.free).length;
  return (
    <div className="bkg-run">
      <p className="bkg-run-head">{taken ? `${taken === 1 ? "1 date is" : `${taken} dates are`} already taken. Change the time, the gap or the number of visits.` : `All ${visits.length} dates are free.`}</p>
      <ol className="bkg-run-list">
        {visits.map((v, i) => (
          <li key={v.start} className={v.free ? "" : "is-taken"}>
            <span>Visit {i + 1}</span>
            <span>{dayText(dayOf(Date.parse(v.start), ZONE), "long")}, {timeText(v.start, ZONE)}</span>
            {!v.free && <StatusBadge tone="danger">Taken</StatusBadge>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** What Book again fills in: the client and their last service and person (Customers › a client). */
export type BookAgain = {
  serviceId: string; staffId: string; name: string; email: string; phone: string;
  /** Book from a message (plan 4, 3.6): the booking's note, the window's title, and words to find the service in. */
  note?: string; title?: string; serviceHint?: string;
  /** Quick rebook (plan 5, phase 1): target day and pre-picked add-on ids. */
  day?: string; extras?: string[];
};


type Booked = { id: string; who: Who; service: BookingService; staffId: string; extras: string[]; length: string; minutes: number; priceMinor: number; start: string; emailed: boolean; run: { everyWeeks: number; visits: number } | null };

export function NewBookingDialog({ services, settings, onClose, initial: asked, onBooked, startAt: tapped, onBlockInstead }: {
  services: BookingService[]; settings: BookingSettings; onClose: () => void; initial?: Partial<BookAgain>; onBooked?: () => void;
  /** From a tap on the calendar: switch to blocking that time instead (lunch, a break). */ onBlockInstead?: () => void;
  /** The time tapped on the calendar: its day opens, and the time is picked when it is free. */ startAt?: string;
}) {
  // One window from the first booking to the next: the form, then "Ada is booked in", then maybe the form again.
  const [form, setForm] = useState<{ round: number; initial?: Partial<BookAgain>; startAt?: string }>({ round: 0, initial: asked, startAt: tapped });
  const [done, setDone] = useState<Booked | null>(null);
  if (done) {
    return <BookedDialog booked={done} onClose={onClose}
      onAgain={(initial, startAt) => { setForm({ round: form.round + 1, initial, startAt }); setDone(null); }} />;
  }
  return <BookingForm key={form.round} services={services} settings={settings} initial={form.initial} startAt={form.startAt} onClose={onClose} onBlockInstead={form.round ? undefined : onBlockInstead}
    onDone={(b) => { forgetPeople(); onBooked?.(); setDone(b); }} />;
}

/** How many services show before "See all". */
const FEW_SERVICES = 4;

function BookingForm({ services, settings, initial, startAt, onClose, onDone, onBlockInstead }: {
  services: BookingService[]; settings: BookingSettings; initial?: Partial<BookAgain>; startAt?: string; onClose: () => void; onDone: (b: Booked) => void; onBlockInstead?: () => void;
}) {
  // The service asked for, else the first one the person tapped on the calendar does, else the first.
  const [serviceId, setServiceId] = useState(() => services.find((s) => s.id === initial?.serviceId)?.id
    || (initial?.staffId ? services.find((s) => staffFor(settings, s.id).some((p) => p.id === initial.staffId))?.id : "")
    || services[0]?.id || "");
  // The same person again, if they still take this service.
  const [staffId, setStaffId] = useState(() => (initial?.staffId && staffFor(settings, serviceId).some((p) => p.id === initial.staffId) ? initial.staffId : ""));
  const [who, setWho] = useState<Who>({ name: initial?.name || "", email: initial?.email || "", phone: initial?.phone || "" });
  const [last, setLast] = useState<LastVisit | null>(null);
  const [note, setNote] = useState<string | null>(initial?.note || null);
  const [sendEmail, setSendEmail] = useState(true);
  const [when, setWhen] = useState<Picked>({ day: startAt ? dayOf(Date.parse(startAt), ZONE) : initial?.day && initial.day > today() ? initial.day : today(), start: "", over: false });
  const [allServices, setAllServices] = useState(false);
  const [find, setFind] = useState("");
  const service = services.find((s) => s.id === serviceId) || services[0];
  // Repeat: a standing appointment, the same time every few weeks (one-to-one services only).
  const [everyWeeks, setEveryWeeks] = useState(0);
  const [visits, setVisits] = useState(6);
  const run = !isGroup(service) && everyWeeks ? { everyWeeks, visits } : null;
  const [runFree, setRunFree] = useState(false);
  // Add-ons ticked for this booking (ids of the service's extras).
  const [picked, setPicked] = useState<string[]>(() => initial?.extras || []);
  const extras = (service.extras || []).filter((e) => picked.includes(e.id)).map((e) => e.id);
  // A service sold in several lengths: the one chosen (none = the first).
  const [lengthId, setLengthId] = useState("");
  const lengths = service.lengths || [];
  const lengthPick = lengths.some((l) => l.id === lengthId) ? lengthId : "";
  const sized = withLength(service, lengthPick);
  // The picked person's own length and price for it, with the add-ons on top.
  const asBooked = withExtras(forPerson("problem" in sized ? service : sized.service, settings, staffId), extras);
  const minutes = "problem" in asBooked ? service.minutes : asBooked.service.minutes;
  const priceMinor = "problem" in asBooked ? service.priceMinor : asBooked.service.priceMinor;
  const people = booksByPerson(settings) ? staffFor(settings, service.id) : [];
  const first = firstName(who.name);

  const toService = (id: string, more: Partial<LastVisit> = {}) => {
    setServiceId(id); setPicked(more.extras || []); setLengthId(more.lengthId || "");
    const keep = more.staffId ?? staffId;
    setStaffId(staffFor(settings, id).some((p) => p.id === keep) ? keep : "");
  };
  // "Same as last time?" while it would change something the shop still offers.
  const lastService = last && services.find((s) => s.id === last.serviceId && s.active);
  const lastStaff = last?.staffId && lastService && staffFor(settings, last.serviceId).some((p) => p.id === last.staffId) ? last.staffId : "";
  const wouldChange = !!lastService && (last!.serviceId !== service.id || lastStaff !== staffId || last!.lengthId !== lengthPick || last!.extras.some((x) => !extras.includes(x)));

  const { saving, save, node, clear } = useSave(async (over) => {
    const booksOver = over || when.over;
    const r = await bookingsAdmin<{ id: string }>("create", { serviceId: service.id, start: when.start, ...who, note: note || "", sendEmail, ...(staffId ? { staffId } : {}), ...(run ? { run } : {}), ...(extras.length ? { extras } : {}), ...(lengthPick ? { length: lengthPick } : {}), ...(booksOver ? { over: true } : {}) });
    onDone({ id: r.id, who, service, staffId, extras, length: lengthPick, minutes, priceMinor, start: when.start, emailed: sendEmail && looksLikeEmail(who.email), run });
  }, !run && !isGroup(service));

  const wanted = find.trim().toLowerCase();
  const listed = allServices ? services.filter((s) => !wanted || s.name.toLowerCase().includes(wanted)) : [...new Set([service, ...services])].slice(0, FEW_SERVICES).sort((a, b) => services.indexOf(a) - services.indexOf(b));
  const missing = !whoReady(who) ? (who.name.trim() ? `Add an email or phone for ${first}` : "Pick who it's for") : !when.start ? "Pick a time" : "";
  return (
    <Dialog open onClose={onClose} size="wide" title={initial?.title || (initial?.name ? "Book again" : "New booking")} unsaved={!initial?.name && whoReady(who)}
      footerStart={<FootSum title={when.start ? `${shortDate(when.day)}, ${spanText(when.start, minutes)}` : missing}>
        {[when.start && missing ? missing : who.name.trim(), service.name, priceMinor ? moneyText(priceMinor, SHOP_CURRENCY) : "Free"].filter(Boolean).join(" · ")}</FootSum>}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
        <PrimaryButton onClick={() => void save()} disabled={!!missing || (!!run && !runFree) || "problem" in asBooked} busy={saving}>{run ? `Book ${visits} visits` : first ? `Book ${first} in` : "Book"}</PrimaryButton></>}>
      <TwoCols left={<>
        <Pan title="Who it's for">
          <PersonFinder value={who} onChange={setWho} autoFocus={!initial?.name} onPerson={(p) => setLast(p?.last || null)}>
            {wouldChange && <Heads tone="mint" title="Same as last time?" action={<PrimaryButton size="sm" onClick={() => toService(last!.serviceId, { extras: last!.extras, lengthId: last!.lengthId, staffId: lastStaff })}>Use it</PrimaryButton>}>
              {last!.serviceName}{lastStaff && last!.staffName ? ` with ${last!.staffName}` : ""}, {shortDate(dayOf(Date.parse(last!.start), ZONE))}
            </Heads>}
          </PersonFinder>
        </Pan>
        <Pan title="What they want">
          {allServices && services.length > 8 && <SearchField label="Find a service" placeholder="Find a service" value={find} onChange={(e) => setFind(e.target.value)} />}
          <div className="rp-pop-opts" role="group" aria-label="Service">
            {listed.map((s) => {
              const own = forPerson(s, settings, staffId);
              return (
                <button key={s.id} type="button" className="rp-pop-opt" aria-pressed={s.id === service.id} onClick={() => { if (s.id !== service.id) toService(s.id); }}>
                  <strong>{s.name}</strong><span>{lengthText(own.minutes)}</span><b>{own.priceMinor ? moneyText(own.priceMinor, SHOP_CURRENCY) : "Free"}</b>
                </button>
              );
            })}
            {!listed.length && <p className="rp-hint">No service has that name.</p>}
          </div>
          {services.length > FEW_SERVICES && <button type="button" className="rp-link rp-pop-more" onClick={() => { setAllServices(!allServices); setFind(""); }}>{allServices ? "Show fewer" : `See all ${services.length} services`}</button>}
          {lengths.length >= 2 && <Chips label="How long" options={lengths.map((l) => ({ value: l.id, label: `${lengthName(l)}${l.priceMinor ? ` · ${moneyText(l.priceMinor, SHOP_CURRENCY)}` : ""}` }))} value={lengthPick || lengths[0].id} onChange={setLengthId} />}
          {(service.extras || []).length > 0 && <ManyChips label="Add-ons" options={(service.extras || []).map((x) => ({ value: x.id, label: extraLabel(x) }))} value={extras} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />}
          {"problem" in asBooked && <p className="bkg-error" role="alert">{asBooked.problem}</p>}
          {people.length > 0 && (people.length <= 6
            ? <Chips label="With" options={[{ value: "", label: "Anyone free" }, ...people.map((p) => ({ value: p.id, label: <><Initials name={p.name} size={30} />{p.name}</>, says: p.name }))]} value={staffId} onChange={setStaffId} />
            : <PersonPick settings={settings} serviceId={service.id} value={staffId} onChange={setStaffId} />)}
        </Pan>
      </>} right={<>
        <Pan title="When">
          <WhenPick key={isGroup(service) ? service.id : "one"} service={service} value={when} onChange={(p) => { clear(); setWhen(p); }} wanted={startAt} staffId={staffId} extras={extras} length={lengthPick} allowOver={!run && !isGroup(service)} />
        </Pan>
        {node}
        <Pan>
          <div className="rp-pop-rows">
            {!isGroup(service) && (
              <div className="rp-pop-row"><label htmlFor="bkg-new-repeat">Repeat</label>
                <select id="bkg-new-repeat" className="rp-select" value={String(everyWeeks)} onChange={(e) => { const w = Number(e.target.value); setEveryWeeks(w); if (w && (visits - 1) * w * 7 > MAX_RUN_DAYS) setVisits(Math.floor(MAX_RUN_DAYS / (w * 7)) + 1); }}>
                  <option value="0">Just once</option>
                  {Array.from({ length: MAX_RUN_WEEKS }, (_, i) => i + 1).map((w) => <option key={w} value={w}>{w === 1 ? "Every week" : `Every ${w} weeks`}</option>)}
                </select>
              </div>
            )}
            {run && (
              <div className="rp-pop-row"><label htmlFor="bkg-new-visits">How many visits</label>
                <select id="bkg-new-visits" className="rp-select" value={String(visits)} onChange={(e) => setVisits(Number(e.target.value))}>
                  {Array.from({ length: MAX_RUN_VISITS - 1 }, (_, i) => i + 2).filter((n) => (n - 1) * everyWeeks * 7 <= MAX_RUN_DAYS).map((n) => <option key={n} value={n}>{n} visits</option>)}
                </select>
              </div>
            )}
            {run && when.start && <div className="rp-pop-row" data-tall><RunDates serviceId={service.id} start={when.start} run={run} staffId={staffId} extras={extras} length={lengthPick} onFree={setRunFree} /></div>}
            {note === null
              ? <div className="rp-pop-row"><span>Note</span><GhostButton size="sm" onClick={() => setNote("")}>Add a note</GhostButton></div>
              : <div className="rp-pop-row" data-tall><TextField label="Note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></div>}
            {who.email.trim() && <div className="rp-pop-row"><span>Email {first || "them"} the details</span><Toggle label={`Email ${first || "them"} the details`} checked={sendEmail} onChange={setSendEmail} /></div>}
          </div>
        </Pan>
        {onBlockInstead && <p className="bkg-block-instead">Not a booking? <button type="button" className="rp-link" onClick={onBlockInstead}>Block this time instead</button></p>}
      </>} />
    </Dialog>
  );
}

/** What people do right after booking someone in: ask for the money, book the next visit, tell them, or book the next person. */
function BookedDialog({ booked: b, onClose, onAgain }: { booked: Booked; onClose: () => void; onAgain: (initial?: Partial<BookAgain>, startAt?: string) => void }) {
  const first = firstName(b.who.name);
  const day = dayOf(Date.parse(b.start), ZONE);
  const mail = looksLikeEmail(b.who.email);
  const [pay, setPay] = useState<"" | "busy" | "done">("");
  const [copied, setCopied] = useState(false);
  const weeks = b.service.rebookWeeks || 4;
  const nextDay = addDays(day, weeks * 7);
  const nextStart = new Date(zonedTime(nextDay, clockOf(b.start), ZONE)).toISOString();
  // Is the same time free then? Until that is known the card just says when.
  const [nextFree, setNextFree] = useState<boolean | null>(null);
  const mayRepeat = !b.run && !isGroup(b.service);
  useEffect(() => {
    if (!mayRepeat) return;
    let live = true;
    bookingsAdmin<{ times: string[] }>("times", { serviceId: b.service.id, day: nextDay, staffId: b.staffId, ...(b.extras.length ? { extras: b.extras } : {}), ...(b.length ? { length: b.length } : {}) })
      .then((r) => { if (live) setNextFree(r.times.some((t) => Date.parse(t) === Date.parse(nextStart))); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const dates = `${dayText(day, "long")}, ${spanText(b.start, b.minutes)}`;
  const money = b.priceMinor ? `${moneyText(b.priceMinor, SHOP_CURRENCY)}, paid at the visit` : "Free";
  const askPay = async () => {
    setPay("busy");
    try {
      const r = await bookingsAdmin<{ url: string }>("payLink", { id: b.id, send: mail });
      if (!mail && !(await copyText(r.url))) throw new Error("The link couldn't be copied. Open the booking to find it.");
      toast.success(mail ? `${first} has an email with a link to pay` : "Pay link copied");
      setPay("done");
    } catch (e: any) { toast.error(e?.message || "That didn't send. Please try again."); setPay(""); }
  };
  const copy = async () => {
    const ok = await copyText([b.service.name, dates, ...(b.run ? [`Then every ${b.run.everyWeeks === 1 ? "week" : `${b.run.everyWeeks} weeks`}, ${b.run.visits} visits in all`] : []), ...(b.service.location ? [b.service.location] : []), ...(b.priceMinor ? [moneyText(b.priceMinor, SHOP_CURRENCY)] : [])].join("\n"));
    if (ok) setCopied(true); else toast.error("That couldn't be copied.");
  };
  const steps: NextStep[] = [
    ...(b.priceMinor > 0 ? [{ key: "pay", icon: <CreditCard size={20} aria-hidden />, title: pay === "done" ? (mail ? "Link sent" : "Link copied") : `Ask ${first} to pay now`, note: mail ? `Email a link for ${moneyText(b.priceMinor, SHOP_CURRENCY)}` : "Copy a link to pay by card", disabled: pay !== "", onClick: () => void askPay() }] : []),
    ...(mayRepeat ? [{ key: "next", icon: <RotateCcw size={20} aria-hidden />, title: `Book ${first}'s next visit`, note: nextFree ? `Same time in ${weeks} week${weeks === 1 ? "" : "s"} is free` : `In ${weeks} week${weeks === 1 ? "" : "s"}, ${shortDate(nextDay)}`,
      onClick: () => onAgain({ serviceId: b.service.id, staffId: b.staffId, extras: b.extras, ...b.who, day: nextDay }, nextFree ? nextStart : undefined) }] : []),
    { key: "copy", icon: <Copy size={20} aria-hidden />, title: copied ? "Copied" : "Copy the details", note: "To paste in a text message", onClick: () => void copy() },
  ];
  return (
    <Dialog open onClose={onClose} title={`${first} is booked in`} size="lg" mark={{ icon: <CheckMark />, tone: "mint" }} savesItself
      description={b.emailed ? `An email with the details is on its way to ${first}.` : undefined}
      footer={<><SecondaryButton icon={<Plus size={16} aria-hidden />} onClick={() => onAgain()}>Book someone else</SecondaryButton><PrimaryButton data-autofocus onClick={onClose}>Done</PrimaryButton></>}>
      <div className="rp-pop">
        <SavedTicket day={day} title={b.service.name} lines={[dates, ...(b.run ? [`${b.run.visits} visits, every ${b.run.everyWeeks === 1 ? "week" : `${b.run.everyWeeks} weeks`}`] : []), money]} />
        <NextSteps steps={steps} />
      </div>
    </Dialog>
  );
}

/** An add-on as the owner sees it: "Deep conditioning · +15 min · +$20.00". */
export function extraLabel(x: BookingExtra): string {
  return [x.name, x.minutes ? `+${x.minutes} min` : "", x.priceMinor ? `+${moneyText(x.priceMinor, SHOP_CURRENCY)}` : ""].filter(Boolean).join(" · ");
}

/**
 * Book again (services plan, phase 5), opened from a client's card on Customers: the New booking window, filled in with
 * the client and their last service and person. Reads the services itself, so Customers stays light until it is used.
 */
export function BookAgainDialog({ initial, onClose, onBooked }: { initial: BookAgain; onClose: () => void; onBooked?: () => void }) {
  const [setup, setSetup] = useState<{ services: BookingService[]; settings: BookingSettings } | null>(null);
  // Book from a message: the service the message names, found once the services are read.
  const [picked, setPicked] = useState("");
  useEffect(() => {
    let live = true;
    readBookingSetup().then((s) => {
      if (!live) return;
      if (!s.services.length) { toast.error("Add a service in Bookings first."); onClose(); return; }
      if (!initial.serviceId && initial.serviceHint) {
        const found = serviceFromText(initial.serviceHint, s.services);
        if (found) setPicked(found);
      }
      setSetup(s);
    }).catch((e) => { if (live) { toast.error(e?.message || "Your services couldn't be loaded. Try again."); onClose(); } });
    return () => { live = false; };
  }, []);
  if (!setup) return null;
  return <NewBookingDialog services={setup.services} settings={setup.settings} initial={picked ? { ...initial, serviceId: picked } : initial} onBooked={onBooked} onClose={onClose} />;
}
