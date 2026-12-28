// Admin › Classes (beta, ways to sell; tasks/todo/2026-11-17-classes-timetable-admin.md). The week's timetable of every
// group class, who is in each one, and the classes themselves. A class is a Bookings service with more than one place,
// so this page reads what Bookings reads and changes things only through the same server calls (bookingsApi.ts): the
// places, payments, waiting list and reminders are the booking engine's. Shown only while Classes is on for the shop
// (Dashboard.tsx hides it otherwise). Colophon bento look: bookings.css tiles and classes.css, tokens only.
import { ServiceArt } from "./BookingSetupTops";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Link2, Plus, Send, UserPlus, Users } from "lucide-react";
import toast from "react-hot-toast";
import { Dialog, EmptyState, ErrorState, GhostButton, IconButton, LoadingState, PageActions, PrimaryButton, SecondaryButton, StatusBadge, PageBadge } from "./riso/components";
import { dialogMark } from "./riso/dialogMark";
import { Bars, Board, BoardTile, Donut, InitialsStack, Meter } from "./riso/board";
import { TileArt } from "./riso/tileArt";
import { bookingsAdmin, checkInBooking, followBookings, followCourseRows, readBookingSetup, type Booking } from "./bookingsApi";
import { classCount, dayText, moneyText, paymentText, timeText, weekDays, WEEKDAYS, weekStartOf, weekText } from "./bookingsView";
import { classFigures, classFill, classTimesText, classWeek, personTag, sessionPlace, type ClassSession } from "./classesView";
import { copyService, EMPTY_SERVICE, ServiceDialog } from "./ServiceWindow";
import { StartWindow } from "./riso/makeWindow";
import { AddToClassDialog } from "./BookingWindows";
import { WritePeople } from "./WritePeople.tsx";
import { peopleWithEmail, visitIdeas } from "./writePeople";
import { useWriteOn } from "./featuresApi";
import { copyText } from "./clipboard";
import { MoreMenu } from "./riso/calm";
import { Palette } from "lucide-react";
import { openInDesigner } from "./studioBridge";
import { WebsiteVisibilityBar } from "./WebsiteVisibilityBar";
import { addDays, dayOf, isClass, zonedTime, type BookingService, type BookingSettings } from "../../shared/bookingTimes";
import { shopTimeZone } from "../../shared/shopTimeZone";
import { SHOP_CURRENCY } from "./moneySign";
import "./bookings.css";
import "./classes.css";

const ZONE = shopTimeZone();
const today = () => dayOf(Date.now(), ZONE);
const startOf = (day: string) => new Date(zonedTime(day, "00:00", ZONE)).toISOString();
/** A new class starts as a group of eight on Saturday afternoons; the owner changes whatever doesn't fit. */
const NEW_CLASS: BookingService = { ...EMPTY_SERVICE, places: 8, minutes: 90, classTimes: [{ weekday: 6, time: "14:00" }] };

export function Classes({ settings }: { settings?: any } = {}) {
  const [setup, setSetup] = useState<{ services: BookingService[]; settings: BookingSettings } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [monday, setMonday] = useState(() => weekStartOf(today()));
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [courseRows, setCourseRows] = useState<Booking[]>([]);
  const [rowsError, setRowsError] = useState("");
  const [editing, setEditing] = useState<BookingService | null>(null);
  const [starting, setStarting] = useState(false);
  const [openKey, setOpenKey] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const load = () => {
    setLoadError("");
    readBookingSetup().then(({ services, settings }) => setSetup({ services, settings })).catch(() => setLoadError("Your classes couldn't be loaded just now."));
  };
  useEffect(load, []);
  useEffect(() => {
    setRows(null); setRowsError("");
    setCourseRows([]);
    // People on a course that started in an earlier week: found by the week's days.
    const stopCourses = followCourseRows(Array.from({ length: 7 }, (_, i) => addDays(monday, i)), setCourseRows, () => setRowsError("This week's course sign-ups couldn't be loaded just now."));
    const stop = followBookings(startOf(monday), startOf(addDays(monday, 7)), (list) => { setRows(list); setNowMs(Date.now()); }, () => setRowsError("This week's bookings couldn't be loaded just now."));
    return () => { stopCourses(); stop(); };
  }, [monday]);

  const classes = useMemo(() => (setup?.services || []).filter(isClass), [setup]);
  const week = useMemo(
    () => (setup ? classWeek({ services: setup.services, settings: setup.settings, rows: [...(rows || []), ...courseRows], monday, zone: ZONE, nowMs }) : []),
    [setup, rows, courseRows, monday, nowMs],
  );
  const figures = useMemo(() => classFigures(week), [week]);
  const fill = useMemo(() => classFill(week), [week]);
  const open = week.flatMap((d) => d.sessions).find((s) => s.key === openKey) || null;
  const days = weekDays(monday);
  const now = today();
  const [phoneDay, setPhoneDay] = useState(() => (days.includes(now) ? now : monday));
  useEffect(() => { setPhoneDay(days.includes(now) ? now : monday); }, [monday]);

  if (loadError) return <ErrorState description={loadError} onRetry={load} />;
  if (!setup) return <LoadingState label="Loading your classes" />;
  const startFresh = () => { setStarting(false); setEditing({ ...NEW_CLASS, order: setup.services.length }); };
  // The first class has nothing to copy, so it opens straight on the empty form.
  const startNew = () => (classes.length ? setStarting(true) : startFresh());
  const copyClass = (s: BookingService) => { setStarting(false); setEditing(copyService(s, setup.services.length)); };

  return (
    <div className="bkg-page cls-page">
      <PageActions>
        <MoreMenu actions={[
          ...(classes.length > 0 ? [{ label: "Copy sign-up link", icon: <Link2 size={16} aria-hidden />, onSelect: () => { void copyText(`${window.location.origin}${import.meta.env.BASE_URL}classes`, "Sign-up link"); } }] : []),
          { label: "Design this page", icon: <Palette size={16} aria-hidden />, onSelect: () => openInDesigner({ templateId: "classesPage", leftTab: "sections" }) },
        ]} />
        <PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={startNew}>New class</PrimaryButton>
      </PageActions>

      <PageBadge beta />

      {classes.length === 0 ? (
        <EmptyState sketch="calendar" title="No classes yet" description="Add a class with its weekly times, places and price. People sign up and pay on your website."
          action={<PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={startNew}>New class</PrimaryButton>} />
      ) : (
        <>
          <Board label="This week at a glance">
            <BoardTile title="Next class" media={<TileArt name="calendar" />} tone="mint">
              {figures.next ? (<>
                <p className="rp-btile-big" data-size="name">{figures.next.name}</p>
                <p className="rp-btile-line">{dayText(dayOf(Date.parse(figures.next.start), ZONE))}, {timeText(figures.next.start, ZONE)}{sessionPlace(figures.next) ? `, ${sessionPlace(figures.next)}` : ""}</p>
                <p className="rp-btile-note">{classCount(figures.next.people.length, figures.next.places)}</p>
                <div className="rp-btile-foot">
                  {figures.next.people.length > 0 && <InitialsStack names={figures.next.people.map((b) => b.customer.name)} />}
                  <SecondaryButton size="sm" onClick={() => setOpenKey(figures.next!.key)}>See who's coming</SecondaryButton>
                </div>
              </>) : (<>
                <p className="rp-btile-big" data-size="words">Nothing left this week</p>
                <p className="rp-btile-note">Look at next week with the arrows below.</p>
              </>)}
            </BoardTile>
            <BoardTile title="Places booked" chart="sky">
              {figures.places ? <Donut share={figures.booked / figures.places} part={`${figures.booked} booked`} rest={`${Math.max(0, figures.places - figures.booked)} free`} /> : <p className="rp-btile-empty">No classes this week.</p>}
            </BoardTile>
            <BoardTile title="People each day" chart="lilac">
              {figures.booked ? <Bars label="People booked, day by day" bars={week.map(({ day: d, sessions }) => { const n = sessions.reduce((sum, s) => sum + s.people.length, 0); const name = WEEKDAYS[new Date(`${d}T12:00:00Z`).getUTCDay()]; return { key: d, value: n, axis: name.slice(0, 1), tip: `${name}: ${n} ${n === 1 ? "person" : "people"}`, strong: d === now }; })} />
                : <p className="rp-btile-empty">Shows once someone reserves a place.</p>}
            </BoardTile>
          </Board>

          <div className="bkg-week">
            <div className="bkg-week-head">
              <h2 className="bkg-week-title">{weekText(monday)}</h2>
              <div className="bkg-week-nav">
                <IconButton label="Previous week" onClick={() => setMonday(addDays(monday, -7))}><ChevronLeft size={18} aria-hidden /></IconButton>
                <SecondaryButton size="sm" onClick={() => setMonday(weekStartOf(now))} disabled={days.includes(now)}>This week</SecondaryButton>
                <IconButton label="Next week" onClick={() => setMonday(addDays(monday, 7))}><ChevronRight size={18} aria-hidden /></IconButton>
              </div>
            </div>
            {rowsError && <p className="bkg-error" role="alert">{rowsError}</p>}
            <div className="bkg-daypills" role="tablist" aria-label="Day">
              {week.map(({ day: d, sessions }) => (
                <button key={d} type="button" role="tab" aria-selected={phoneDay === d} className="bkg-daypill" data-today={d === now || undefined} onClick={() => setPhoneDay(d)}>
                  <span>{WEEKDAYS[new Date(`${d}T12:00:00Z`).getUTCDay()].slice(0, 3)}</span>
                  <strong>{Number(d.slice(8))}</strong>
                  {sessions.length > 0 && <i aria-label={`${sessions.length} ${sessions.length === 1 ? "class" : "classes"}`} />}
                </button>
              ))}
            </div>
            <div className="bkg-grid" aria-busy={rows === null || undefined}>
              {week.map(({ day: d, closed, sessions }) => (
                <section key={d} className="bkg-day" data-phone-shown={phoneDay === d || undefined} data-today={d === now || undefined} data-past={d < now || undefined} aria-label={dayText(d, "long")}>
                  <header className="bkg-day-head">
                    <span className="bkg-day-name">{dayText(d)}</span>
                    {closed && <span className="bkg-day-hours">Day off</span>}
                  </header>
                  {rows === null ? <div className="bkg-skeleton" aria-hidden /> : sessions.length === 0 ? (
                    <p className="bkg-day-empty">{closed ? "Closed" : "No classes"}</p>
                  ) : (
                    <ul className="cls-sessions" aria-label={dayText(d, "long")}>
                      {sessions.map((s) => (
                        <li key={s.key}>
                            <button type="button" className="cls-session" data-full={s.people.length >= s.places || undefined} data-past={s.past || undefined} onClick={() => setOpenKey(s.key)}>
                              <span className="bkg-slot-time">{timeText(s.start, ZONE)}</span>
                              <span className="bkg-slot-who">{s.name}</span>
                              {sessionPlace(s) && <span className="cls-session-place">{sessionPlace(s)}</span>}
                              <span className="bkg-class-count"><Users size={13} aria-hidden /> {s.people.length >= s.places ? "Full" : classCount(s.people.length, s.places)}</span>
                              <span className="bkg-class-bar" aria-hidden><i style={{ width: `${Math.min(100, Math.round((s.people.length / s.places) * 100))}%` }} /></span>
                            </button>
                                </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          </div>

          <section className="cls-classes" aria-label="Your classes">
            <h2 className="bkg-week-title">Your classes</h2>
            <ul className="cls-list">
              {classes.map((s, i) => (
                <li key={s.id} className="bkg-tile cls-class" data-off={!s.active || undefined}>
                  <ServiceArt service={s} tone={(["sky", "lilac", "apricot"] as const)[i % 3]} />
                  <div className="cls-class-main">
                    <h3>{s.name}{!s.active && <StatusBadge tone="neutral">Hidden</StatusBadge>}</h3>
                    <p className="cls-class-when">{classTimesText(s)}</p>
                    <p className="cls-class-meta">{s.minutes} min · {s.places} places</p>
                    {rows !== null && fill.has(s.id) && (() => { const f = fill.get(s.id)!; const words = `${f.booked} of ${f.places} booked ${days.includes(now) ? "this week" : "in the week shown"}`; return <div className="cls-class-fill"><Meter value={f.booked} of={f.places} label={words} /><span>{words}</span></div>; })()}
                  </div>
                  <div className="cls-class-foot"><strong>{s.priceMinor > 0 ? moneyText(s.priceMinor, SHOP_CURRENCY) : "Free"}</strong>
                    <SecondaryButton size="sm" onClick={() => setEditing(s)}>Edit</SecondaryButton>
                    <IconButton label={`Copy ${s.name}`} onClick={() => copyClass(s)}><Copy size={16} aria-hidden /></IconButton></div>
                </li>
              ))}
            </ul>
            <p className="cls-note">Opening hours, days off, your team, rooms and reminders are on the Bookings page. They apply to classes too.</p>
          </section>
        </>
      )}

      <WebsiteVisibilityBar feature="classes" settings={settings} />

      {open && <ClassListDialog session={open} service={setup.services.find((s) => s.id === open.serviceId) || null} onClose={() => setOpenKey("")} />}
      {starting && <StartWindow title="New class" description="Start from one you already run, or from an empty page." fresh="An empty class" onClose={() => setStarting(false)} onFresh={startFresh}
        cards={classes.map((s) => ({ id: s.id, title: s.name, photo: s.photo || undefined, art: <TileArt name="calendar" />, note: `${classTimesText(s)} · ${s.places} places` }))}
        onPick={(id) => { const s = classes.find((x) => x.id === id); if (s) copyClass(s); }} />}
      {editing && <ServiceDialog key={editing.id || editing.name || "new"} service={editing} rooms={setup.settings.rooms} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

/** Who is in one class: tick people in as they arrive, or add someone by hand while places are left. */
function ClassListDialog({ session: s, service, onClose }: { session: ClassSession; service: BookingService | null; onClose: () => void }) {
  const [busy, setBusy] = useState("");
  const [adding, setAdding] = useState(false);
  const canWrite = useWriteOn();
  const [writing, setWriting] = useState(false);
  const left = s.places - s.people.length;
  const here = s.people.filter((b) => b.checkedInAt && b.status === "confirmed").length;
  const isToday = dayOf(Date.parse(s.start), ZONE) === today();
  const check = async (b: Booking, value: boolean) => {
    setBusy(b.id);
    const r = await checkInBooking({ id: b.id, value });
    setBusy("");
    if (r.ok) toast.success(value ? `${b.customer.name} is here` : `${b.customer.name} is not checked in`);
    else toast.error(r.error);
  };
  const going = s.people.filter((b) => b.status === "confirmed");
  const when = `${dayText(dayOf(Date.parse(s.start), ZONE))} at ${timeText(s.start, ZONE)}`;
  if (writing) return <WritePeople title={s.past ? "Write to everyone who was booked" : "Write to everyone coming"} names={going.map((b) => b.customer.name)} people={peopleWithEmail(going.map((b) => b.customer.email))}
    about={`${s.name}, ${when}`} ideas={visitIdeas({ name: s.name, when, over: s.past })} send={(body) => bookingsAdmin("writePeople", { ids: going.map((b) => b.id), ...body })} onClose={() => setWriting(false)} />;
  if (adding && service) return <AddToClassDialog service={service} start={s.start} left={left} onClose={() => setAdding(false)} />;
  return (
    <Dialog open onClose={onClose} title={s.name} mark={dialogMark("class")}
      description={`${dayText(dayOf(Date.parse(s.start), ZONE), "long")}, ${timeText(s.start, ZONE)}${sessionPlace(s) ? ` · ${sessionPlace(s)}` : ""}`}
      footer={<>
        {service && left > 0 && !s.past && <GhostButton icon={<UserPlus size={16} aria-hidden />} onClick={() => setAdding(true)}>Add a person</GhostButton>}
        {canWrite && peopleWithEmail(going.map((b) => b.customer.email)) > 0 ? <PrimaryButton icon={<Send size={16} aria-hidden />} onClick={() => setWriting(true)}>Write to everyone</PrimaryButton> : <SecondaryButton onClick={onClose}>Close</SecondaryButton>}
      </>}>
      <div className="cls-roster">
        <p className="cls-roster-count" role="status">
          <strong>{classCount(s.people.length, s.places)}</strong>
          {isToday && s.people.length > 0 && <span>{here} of {s.people.length} here</span>}
        </p>
        {s.people.length === 0 ? <p className="bkg-day-empty">Nobody has booked this class yet.</p> : (
          <ul className="cls-people">
            {s.people.map((b) => {
              const tag = personTag(b);
              const arrived = !!b.checkedInAt && b.status === "confirmed";
              return (
                <li key={b.id} data-here={arrived || undefined}>
                  <div className="cls-person">
                    <span className="cls-person-name">{b.customer.name}{tag && <em>{tag}</em>}</span>
                    <span className="cls-person-pay">{paymentText(b)}</span>
                  </div>
                  {isToday && b.status === "confirmed" && !b.noShow && (
                    arrived
                      ? <GhostButton size="sm" busy={busy === b.id} onClick={() => void check(b, false)}>Undo</GhostButton>
                      : <SecondaryButton size="sm" busy={busy === b.id} onClick={() => void check(b, true)}>Check in</SecondaryButton>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {!isToday && s.people.length > 0 && !s.past && <p className="cls-note">You can check people in on the day of the class.</p>}
      </div>
    </Dialog>
  );
}
