// The page tops and small pictures for Bookings' setup pages (services, packs, team, hours, shifts, pay), in the same
// board look as every other admin page (riso/board.tsx, 23 December 2026). Reads only; every change stays in Bookings.tsx.
import { TileArt, type TileArtName } from "./riso/tileArt";
import type { ReactNode } from "react";
import { FileSpreadsheet, Plus } from "lucide-react";
import { Bars, Board, BoardTile, InitialsStack, longWord, PartBar, Photo, RankBars, type BoardTone } from "./riso/board";
import { CardMark } from "./riso/cardMark";
import { SecondaryButton, StatusBadge } from "./riso/components";
import { dayText, moneyText, packState, specialHoursLine, WEEKDAYS, type PayLine } from "./bookingsView";
import type { PackRow } from "./bookingsApi";
import { groupServices, processingStretch, type BookingService, type BookingSettings, type HoursWindow } from "../../shared/bookingTimes";
import { hoursText } from "../../shared/timeClock";
import { SHOP_CURRENCY } from "./moneySign";

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const minutesAt = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** Minutes a day is open, over all its stretches. */
export const openMinutes = (windows: readonly HoursWindow[] = []) => windows.reduce((n, w) => n + Math.max(0, minutesAt(w.end) - minutesAt(w.start)), 0);
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A setup tile's title with its picture; the picture is picked by the words (riso/cardMark.tsx). */
export function TileTitle({ title, id, beta }: { title: string; id?: string; beta?: boolean }) {
  return <h2 id={id} className="bkg-tile-title bkg-marked"><CardMark title={title} /><span>{title}{beta ? <> <StatusBadge tone="info" glyph={false}>Beta</StatusBadge></> : null}</span></h2>;
}

/** A named part of a long setup page, its tiles packed in two columns. */
export function SetupPart({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return <section className="bkg-part" aria-label={title}><h2 className="bkg-part-title">{title}</h2><div className={wide ? "bkg-part-wide" : "bkg-part-tiles"}>{children}</div></section>;
}

export function ServicesTop({ services, onAdd, onImport }: { services: BookingService[]; onAdd: () => void; onImport: () => void }) {
  const shown = services.filter((s) => s.active);
  const prices = shown.flatMap((s) => [s.priceMinor, ...(s.lengths || []).map((l) => l.priceMinor)]).filter((p) => p > 0);
  const low = Math.min(...prices), high = Math.max(...prices);
  const classes = shown.filter((s) => s.places > 1);
  const photos = shown.filter((s) => s.photo).slice(0, 2);
  const groups = groupServices(shown).filter((g) => g.group).length;
  return (
    <Board label="Your services">
      <BoardTile title="On your booking page" chart="sky" tone="mint" media={photos.length ? photos.map((s) => <Photo key={s.id} src={s.photo} name={s.name} />) : undefined}>
        <p className="rp-btile-big">{shown.length}</p>
        <p className="rp-btile-note">{shown.length === 1 ? "service" : "services"} people can book{groups ? `, in ${count(groups, "group")}` : ""}{services.length > shown.length ? `. ${services.length - shown.length} hidden` : ""}</p>
        <div className="rp-btile-foot">
          <SecondaryButton size="sm" icon={<Plus size={16} aria-hidden />} onClick={onAdd}>Add a service</SecondaryButton>
          <SecondaryButton size="sm" icon={<FileSpreadsheet size={16} aria-hidden />} onClick={onImport}>From a spreadsheet</SecondaryButton>
        </div>
      </BoardTile>
      <BoardTile title="Prices" chart="apricot">
        {prices.length ? <><p className="rp-btile-big" data-size="money">{moneyText(low, SHOP_CURRENCY)}</p><p className="rp-btile-note">{high > low ? `up to ${moneyText(high, SHOP_CURRENCY)}` : prices.length < shown.length ? "for each paid service" : "for every service"}</p><div className="bkg-hours-bars"><Bars label="What each service costs" bars={shown.filter((x) => x.priceMinor > 0).sort((a, b) => a.priceMinor - b.priceMinor).slice(-8).map((x) => ({ key: x.id, value: x.priceMinor, tip: `${x.name}: ${moneyText(x.priceMinor, SHOP_CURRENCY)}` }))} /></div></>
          : <p className="rp-btile-big" data-size="words">Everything is free to book</p>}
      </BoardTile>
      <BoardTile title="Classes" art="people" tone="sky">
        <p className="rp-btile-big">{classes.length}</p>
        <p className="rp-btile-note">{classes.length ? `with room for ${count(classes.reduce((n, s) => n + s.places, 0), "person", "people")}` : "Give a service more than one place to make it a class."}</p>
      </BoardTile>
    </Board>
  );
}

const kindOf = (s: BookingService): [BoardTone, TileArtName] =>
  s.places > 1 ? ["sky", "people"] : s.meet ? ["lilac", "chat"] : s.atClient ? ["apricot", "store"] : ["mint", "clock"];
/** The top of a service's card: its photo, or its kind as a coloured picture. */
export function ServiceArt({ service: s, tone: own }: { service: BookingService; /** Its place in a list of the same kind, so neighbours differ. */ tone?: BoardTone }) {
  const [tone, art] = kindOf(s);
  return s.photo ? <img className="bkg-service-art" src={s.photo} alt="" loading="lazy" />
    : <span className="bkg-service-art" data-tone={own || tone} aria-hidden="true"><TileArt name={art} /></span>;
}
/** The time a booking takes out of the day: getting ready, the visit, the rest after. */
export function ServiceTime({ service: s }: { service: BookingService }) {
  const free = processingStretch(s, 0) ? s.processMinutes || 0 : 0;
  return <PartBar parts={[
    { key: "before", name: "Minutes before", value: s.gapBefore || 0, look: "soft" },
    { key: "visit", name: "Minutes with the client", value: Math.max(1, s.minutes - free), look: "ink" },
    { key: "free", name: "Minutes processing", value: free, look: "accent" },
    { key: "after", name: "Minutes of rest", value: s.gapAfter || 0, look: "soft" },
  ]} />;
}

export function PacksTop({ rows, today }: { rows: PackRow[]; today: string }) {
  const open = rows.filter((p) => packState(p, today).tone !== "neutral");
  const left = open.reduce((n, p) => n + Math.max(0, p.left), 0);
  const sold = open.reduce((n, p) => n + p.visits, 0);
  const soon = open.filter((p) => packState(p, today).tone === "warning");
  return (
    <Board label="Packs at a glance">
      <BoardTile title="Visits still to book" tone="mint" aside={sold ? `${sold - left} of ${sold} used` : undefined}>
        <p className="rp-btile-big">{left}</p>
        <p className="rp-btile-note">already paid for, in {count(open.length, "open pack")}</p>
        <div className="rp-btile-foot bkg-foot-bar"><PartBar tall parts={[{ key: "used", name: "Used", value: sold - left, look: "ink" }, { key: "left", name: "Still to book", value: left, look: "accent" }]} /></div>
      </BoardTile>
      <BoardTile title="People with a pack" tone="lilac">
        <p className="rp-btile-big">{new Set(open.map((p) => p.email)).size}</p>
        {open.length > 0 && <div className="rp-btile-foot"><InitialsStack names={open.map((p) => p.name || p.email)} /></div>}
      </BoardTile>
      <BoardTile title="Ends soon" art="clock" tone={soon.length ? "apricot" : undefined} phone>
        {soon.length === 1 ? <p className="rp-btile-big" data-size="name" data-long={longWord(soon[0].name || soon[0].email)}>{soon[0].name || soon[0].email}</p> : <p className="rp-btile-big">{soon.length}</p>}
        <p className="rp-btile-note">{soon.length === 1 ? `${count(soon[0].left, "visit")} to book by ${dayText(soon[0].expiresOn || today, "long")}` : soon.length ? "packs end in the next 14 days" : "No pack ends in the next 14 days."}</p>
      </BoardTile>
    </Board>
  );
}

export function TeamTop({ settings, onAdd, shown }: { settings: BookingSettings; onAdd?: () => void; shown?: ReactNode }) {
  const taking = settings.staff.filter((p) => p.active);
  const places = settings.rooms.reduce((n, r) => n + (r.units || 1), 0);
  return (
    <Board label="Your team and rooms">
      <BoardTile title="People clients can book" tone="lilac">
        {settings.staff.length ? <p className="rp-btile-big">{taking.length}</p> : <p className="rp-btile-big" data-size="words">Just you, on one calendar</p>}
        <p className="rp-btile-note">{settings.staff.length ? `taking bookings${settings.staff.length > taking.length ? `, ${settings.staff.length - taking.length} not right now` : ""}` : "Add the people who see clients. Each booking goes to someone who does that service and is free."}</p>
        <div className="rp-btile-foot">
          {taking.length > 0 && <InitialsStack names={taking.map((p) => p.name)} />}
          {onAdd && <SecondaryButton size="sm" icon={<Plus size={16} aria-hidden />} onClick={onAdd}>Add a person</SecondaryButton>}
        </div>
      </BoardTile>
      <BoardTile title="Rooms and equipment" art="chair" tone="sky">
        <p className="rp-btile-big">{settings.rooms.length}</p>
        <p className="rp-btile-note">{settings.rooms.length ? `${count(places, "booking")} at once` : "None listed yet"}</p>
      </BoardTile>
      <BoardTile title="On your booking page" chart="sky" art="calendar" phone>{shown || <p className="rp-btile-big" data-size="words">Clients pick a time, not a person</p>}</BoardTile>
    </Board>
  );
}

/** Which days someone works, as seven letters. */
export function WeekDots({ hours, label }: { hours: HoursWindow[][]; label: string }) {
  return <span className="bkg-weekdots" role="img" aria-label={`${label}: ${WEEK.filter((d) => openMinutes(hours[d])).map((d) => WEEKDAYS[d]).join(", ") || "no days"}`}>
    {WEEK.map((d) => <i key={d} data-on={openMinutes(hours[d]) > 0 || undefined}>{WEEKDAYS[d][0]}</i>)}</span>;
}

/** Where a day's open hours fall between 6 in the morning and 10 at night. */
export function DayBar({ windows }: { windows: readonly HoursWindow[] }) {
  const from = 6 * 60, span = 16 * 60;
  const at = (hhmm: string) => Math.min(100, Math.max(0, ((minutesAt(hhmm) - from) / span) * 100));
  return <span className="bkg-daybar" aria-hidden="true">{windows.map((w, i) => (at(w.end) > at(w.start) ? <i key={i} style={{ left: `${at(w.start)}%`, width: `${at(w.end) - at(w.start)}%` }} /> : null))}</span>;
}

const ahead = (hours: number) => (!hours ? "Up to the last minute" : hours < 24 ? `${count(hours, "hour")} ahead` : `${count(hours / 24, "day")} ahead`);
const upTo = (days: number) => (days < 30 ? count(days / 7, "week") : days === 365 ? "a year" : count(Math.round(days / 30), "month"));
export function HoursTop({ form, today }: { form: BookingSettings; today: string }) {
  const week = WEEK.map((d) => ({ d, minutes: openMinutes(form.hours[d]) }));
  const total = week.reduce((n, x) => n + x.minutes, 0);
  const days = week.filter((x) => x.minutes).length;
  const off = [...form.daysOff].filter((d) => d >= today).sort()[0];
  const special = [...(form.specialHours || [])].filter((s) => s.to >= today).sort((a, b) => a.from.localeCompare(b.from))[0];
  const nextOff = off && (!special || off <= special.from) ? off : "";
  return (
    <Board label="Your hours at a glance">
      <BoardTile title="Open each week" tone="mint" aside={`${count(days, "day")} a week`}>
        <p className="rp-btile-big">{hoursText(total)}</p>
        <div className="bkg-hours-bars"><Bars tone="ink" label="Hours open each day" bars={week.map((x) => ({ key: String(x.d), value: x.minutes, axis: WEEKDAYS[x.d].slice(0, 3), tip: `${WEEKDAYS[x.d]}: ${x.minutes ? hoursText(x.minutes) : "closed"}` }))} /></div>
      </BoardTile>
      <BoardTile title="How far ahead people book" chart="sky" art="calendar">
        <p className="rp-btile-big" data-size="words">{ahead(form.minNoticeHours)}</p>
        <p className="rp-btile-note">at the least, and up to {upTo(form.maxDaysAhead)} ahead</p>
      </BoardTile>
      <BoardTile title="Next change to your week" art="calendar" tone={nextOff || special ? "sky" : undefined}>
        <p className="rp-btile-big" data-size="words">{nextOff ? dayText(nextOff, "long") : special ? "Holiday hours" : "Nothing planned"}</p>
        <p className="rp-btile-note">{nextOff ? "Day off" : special ? specialHoursLine(special) : "Days off and holiday hours show here."}</p>
      </BoardTile>
    </Board>
  );
}

export function PayTop({ pay, month, actions }: { pay: { people: PayLine[]; takenMinor: number; commissionMinor: number; tipsMinor: number; wagesMinor: number; costMinor: number; minutes: number }; month: string; actions?: ReactNode }) {
  const money = (minor: number) => moneyText(minor, SHOP_CURRENCY);
  const due = (l: PayLine) => l.commissionMinor + l.tipsMinor + l.wagesMinor;
  const people = pay.people.filter((l) => l.id);
  const owed = people.reduce((n, l) => n + due(l), 0);
  return (
    <Board label={`Team pay for ${month}`}>
      <BoardTile title="To pay your team" tone="mint" aside={month}>
        <p className="rp-btile-big">{money(owed)}</p>
        <div className="bkg-pay-ranks"><RankBars label="What each person is due" rows={[...people].sort((a, b) => due(b) - due(a)).slice(0, 4).map((l) => ({ key: l.id, name: l.name, value: due(l), text: money(due(l)), tone: "sky" as const }))} /></div>
        {actions && <div className="rp-btile-foot">{actions}</div>}
      </BoardTile>
      <BoardTile title="Taken before tax" chart="mint" art="coins">
        <p className="rp-btile-big" data-size="money">{money(pay.takenMinor)}</p>
        <p className="rp-btile-note">after refunds{pay.costMinor > 0 ? `, with ${money(pay.costMinor)} of product used` : ""}</p>
      </BoardTile>
      <BoardTile title="What it's made of" tone="lilac">
        <dl className="bkg-pay-parts">
          <div><dt>Commission</dt><dd>{money(pay.commissionMinor)}</dd></div>
          <div><dt>Tips</dt><dd>{money(pay.tipsMinor)}</dd></div>
          <div><dt>{pay.minutes ? hoursText(pay.minutes) : "Hours"}</dt><dd>{money(pay.wagesMinor)}</dd></div>
        </dl>
      </BoardTile>
    </Board>
  );
}

export function RotaTop({ days, minutes, waiting, off }: { days: Array<{ day: string; minutes: number }>; minutes: number; waiting: string[]; off: string[] }) {
  return (
    <Board label="The week at a glance">
      <BoardTile title="Planned this week" tone="mint">
        <p className="rp-btile-big">{minutes ? hoursText(minutes) : "0h"}</p>
        <div className="bkg-hours-bars"><Bars tone="ink" label="Hours planned each day" bars={days.map((x) => ({ key: x.day, value: x.minutes, axis: dayText(x.day, "short").replace(/[^A-Za-zÀ-ÿ]/g, "").slice(0, 3), tip: `${dayText(x.day, "long")}: ${x.minutes ? hoursText(x.minutes) : "nobody"}` }))} /></div>
      </BoardTile>
      <BoardTile title="Time off to answer" tone={waiting.length ? "apricot" : undefined} phone>
        <p className="rp-btile-big">{waiting.length}</p>
        {waiting.length ? <div className="rp-btile-foot"><InitialsStack names={waiting} /></div> : <p className="rp-btile-note">New asks come by email too.</p>}
      </BoardTile>
      <BoardTile title="Off this week" art="calendar" tone={off.length ? "lilac" : undefined}>
        <p className="rp-btile-big" data-size={off.length === 1 ? "name" : undefined}>{off.length === 1 ? off[0] : off.length}</p>
        <p className="rp-btile-note">{off.length === 1 ? "has approved time off" : off.length ? "people have approved time off" : "Everyone is around."}</p>
      </BoardTile>
    </Board>
  );
}
