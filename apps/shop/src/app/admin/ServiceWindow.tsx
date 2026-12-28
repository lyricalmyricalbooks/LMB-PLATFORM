// Admin › Bookings and Classes: the window for one service or class (24 December 2026; moved out of Bookings.tsx). Every
// setting is on the one page, in parts the list at the right jumps to, with the service's card on the booking page drawn
// beside it as it is typed. Saved through the server (bookingsApi.ts), which checks it all again.
import { useId, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { serviceAmountMinor } from "./bookingAmount";
import { bookingsAdmin } from "./bookingsApi";
import { moneyText, WEEKDAYS } from "./bookingsView";
import { classTimesText } from "./classesView";
import { SHOP_CURRENCY, US_SHOP } from "./moneySign";
import { PhotoField } from "./PhotoField";
import { Dialog, PrimaryButton, SecondaryButton, SelectField, StatusBadge, TextArea, TextField, Toggle } from "./riso/components";
import { MakeCols, MakeFoot, SeenCard, StillToAdd } from "./riso/makeWindow";
import { Pan } from "./riso/popup";
import {
  addDays, APPROVAL_HOURS, approvalAllowed, cleanAreas, DECIDE_HOURS, depositOf, lengthName, MAX_CLASS_TIMES, MAX_COURSE_DATES, MAX_EXTRA_MINUTES, MAX_EXTRAS, MAX_FREE_LATE_FEE, MAX_GROUP_LENGTH,
  MAX_LENGTHS, MAX_PACK_DAYS, MAX_PACK_VISITS, MAX_PLACES, MAX_QUESTIONS, MAX_RUN_VISITS, runsOnline, type BookingRoom, type BookingService,
} from "../../shared/bookingTimes";
import { paysOnSquare } from "../../lib/shopProfile";
import "./bookings.css";
import { dialogMark } from "./riso/dialogMark";

/** Monday first. */
export const ORDERED_DAYS = [1, 2, 3, 4, 5, 6, 0];

/** The next date of a course being typed: a week after the last one filled in, at the same time. */
export function nextCourseDate(dates: readonly string[]): string {
  const last = [...dates].reverse().find((d) => /^\d{4}-\d{2}-\d{2}T/.test(d));
  if (!last) return `T${dates[dates.length - 1]?.split("T")[1] || "18:00"}`;
  return `${addDays(last.slice(0, 10), 7)}T${last.slice(11, 16) || "18:00"}`;
}

/** Time before choices (bookings plan 4, step 1.6), up to MAX_GAP_BEFORE. */
const GAP_BEFORE_CHOICES = [0, 5, 10, 15, 30, 45, 60, 90, 120];
const minutesWords = (m: number) => m < 60 || m % 60 ? `${m} minutes` : `${m / 60} hour${m === 60 ? "" : "s"}`;

export const EMPTY_SERVICE: BookingService = { id: "", name: "", description: "", minutes: 60, gapAfter: 0, priceMinor: 0, payment: "free", depositMinor: 0, depositPercent: 0, location: "", active: true, order: 0, questions: [], places: 1, classTimes: [], holdCard: false, lateFeeMinor: 0, meet: false, packVisits: 0, packPriceMinor: 0, packDays: 0, chargeTax: false, roomId: "", rebookWeeks: 0, repeats: false, extras: [] };

/** A new service's form from one the shop has: the same settings, a course's times without its old dates, its extras, lengths and questions with ids of their own. */
export function copyService(s: BookingService, order: number): BookingService {
  const fresh = (kind: string, i: number) => `${kind}${Date.now().toString(36)}${i}`;
  return {
    ...s, id: "", name: `${s.name} copy`.slice(0, 120), order,
    questions: (s.questions || []).map((q, i) => ({ ...q, id: fresh("q", i) })),
    extras: (s.extras || []).map((x, i) => ({ ...x, id: fresh("x", i) })),
    ...(s.courseDates?.length ? { courseDates: s.courseDates.map((d) => `T${d.slice(11, 16) || "18:00"}`) } : {}),
    ...(s.lengths ? { lengths: s.lengths.map((l, i) => ({ ...l, id: fresh("l", i) })) } : {}),
  };
}

const PACK_DAY_CHOICES = [0, 30, 60, 90, 180, 365, MAX_PACK_DAYS];
// Rebook reminder choices, in weeks (0 = off).
const REBOOK_CHOICES = [0, 2, 3, 4, 5, 6, 8, 10, 12, 16, 26, 52];
/** When a class with a minimum is decided, in hours before it starts. */
const DECIDE_CHOICES = [2, 6, 12, 24, 48, 72, 168];
const decideText = (h: number) => (h === 168 ? "a week" : h % 24 === 0 ? (h === 24 ? "a day" : `${h / 24} days`) : `${h} hours`);
export const rebookSpan = (w: number): string => (w === 52 ? "a year" : w === 26 ? "6 months" : `${w} week${w === 1 ? "" : "s"}`);
const rebookText = (w: number): string => (!w ? "Don't send a reminder" : `After ${rebookSpan(w)}`);
const packDaysText = (d: number): string => (!d ? "No end date" : d % 365 === 0 ? `${d / 365} year${d === 365 ? "" : "s"}` : d % 30 === 0 && d < 365 ? `${d / 30} month${d === 30 ? "" : "s"}` : `${d} days`);

/** What a pack saves on single visits ("5 visits for $180.00, saves $45.00"), or what's missing. */
function packHint(price: string, count: string, packPrice: string): string {
  const one = Math.round(Number(price || 0) * 100);
  const visits = Number(count) || 0;
  const pack = Math.round(Number(packPrice || 0) * 100);
  if (!pack) return `Say what the pack costs. ${visits} single visits come to ${moneyText(one * visits, SHOP_CURRENCY)}.`;
  const saves = one * visits - pack;
  return saves > 0 ? `${visits} visits for ${moneyText(pack, SHOP_CURRENCY)}, a saving of ${moneyText(saves, SHOP_CURRENCY)} on single visits.` : `${visits} visits for ${moneyText(pack, SHOP_CURRENCY)}. That's no cheaper than ${visits} single visits.`;
}

/** Under the deposit box: what the customer pays now and what is left for the visit. */
function depositHint(price: string, deposit: string, unit: "amount" | "percent"): string {
  const priceMinor = Math.round(Number(price || 0) * 100);
  const now = depositOf({ payment: "deposit", priceMinor, depositMinor: unit === "amount" ? Math.round(Number(deposit || 0) * 100) : 0, depositPercent: unit === "percent" ? Math.round(Number(deposit || 0)) : 0 });
  if (!now || now >= priceMinor) return "Less than the price.";
  return `${moneyText(now, SHOP_CURRENCY)} when they book, ${moneyText(priceMinor - now, SHOP_CURRENCY)} at the visit.`;
}

/** Choices for when processing starts and how long it lasts, in minutes. */
const PROCESS_STARTS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180];
const PROCESS_LENGTHS = [10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];

/**
 * Processing time (bookings plan 4, step 1.5): a stretch inside the service when the owner is free for someone else
 * (colour setting, a glaze drying). Off by default; turning it on picks a stretch that fits.
 */
function ProcessingFields({ minutes, after, length, onChange }: { minutes: number; after: number; length: number; onChange: (after: number, length: number) => void }) {
  const on = length > 0;
  const fits = after + length < minutes;
  const turnOn = (v: boolean) => {
    if (!v) return onChange(0, 0);
    // A third of the way in, for about a third of the time, never past the end.
    const start = PROCESS_STARTS.filter((m) => m < minutes - 15).reduce((best, m) => (Math.abs(m - minutes / 3) < Math.abs(best - minutes / 3) ? m : best), 5);
    const room = minutes - start - 5;
    const long = PROCESS_LENGTHS.filter((m) => m <= room).reduce((best, m) => (Math.abs(m - minutes / 3) < Math.abs(best - minutes / 3) ? m : best), 10);
    onChange(start, Math.min(long, Math.max(10, room)));
  };
  const withOwn = (list: number[], v: number) => (v && !list.includes(v) ? [...list, v].sort((x, y) => x - y) : list);
  return (
    <fieldset className="bkg-questions">
      <legend>Processing time <StatusBadge tone="info" glyph={false}>Beta</StatusBadge></legend>
      <Toggle label="You're free for part of it" checked={on} onChange={turnOn} />
      <p className="bkg-questions-hint">{on
        ? fits
          ? `From ${after} to ${after + length} minutes in, another short booking can go in your calendar. The room stays in use.`
          : "Processing has to end before the service does. Make it shorter or start it earlier."
        : "Like colour setting or a glaze drying: while it runs, clients can book a short service with you."}</p>
      {on && (
        <div className="bkg-two">
          <SelectField label="Starts after" value={String(after)} onChange={(e) => onChange(Number(e.target.value), length)}>
            {withOwn(PROCESS_STARTS, after).filter((m) => m < minutes || m === after).map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </SelectField>
          <SelectField label="Lasts" value={String(length)} onChange={(e) => onChange(after, Number(e.target.value))}>
            {withOwn(PROCESS_LENGTHS, length).filter((m) => m < minutes || m === length).map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </SelectField>
        </div>
      )}
    </fieldset>
  );
}

export function ServiceDialog({ service, rooms, groups = [], onClose, onSaved }: { service: BookingService; rooms: BookingRoom[]; /** The groups other services use, offered as the owner types. */ groups?: string[]; onClose: () => void; onSaved: () => void }) {
  // Opened from Classes (a group with places), the form names itself a class, not a service.
  const asClass = (service.places || 1) > 1;
  const [form, setForm] = useState({
    ...service, price: service.priceMinor ? (service.priceMinor / 100).toFixed(2) : "",
    // When they pay (only asked once there is a price), and the deposit as the owner types it: an amount or a percent.
    pay: (service.payment === "deposit" || service.payment === "atShop" ? service.payment : "full") as "full" | "deposit" | "atShop",
    depositUnit: (service.depositPercent ? "percent" : "amount") as "amount" | "percent",
    deposit: service.depositPercent ? String(service.depositPercent) : service.depositMinor ? (service.depositMinor / 100).toFixed(2) : "",
    lateFee: service.lateFeeMinor ? (service.lateFeeMinor / 100).toFixed(2) : "",
    // Product used per visit (plan 4, 4.5), as typed.
    cost: service.costMinor ? (service.costMinor / 100).toFixed(2) : "",
    // A pack of visits: on with the number of visits, its price and how long it lasts (0 = no end).
    pack: (service.packVisits || 0) >= 2,
    packCount: String(service.packVisits || 5),
    packPrice: service.packPriceMinor ? (service.packPriceMinor / 100).toFixed(2) : "",
    packLasts: String(service.packDays || 0),
    // A first-visit price for someone new to the shop, as typed ("" for none).
    intro: service.introPriceMinor ? (service.introPriceMinor / 100).toFixed(2) : "",
    // Add-ons and options as the owner types them: minutes and price as text until saved.
    extraRows: (service.extras || []).map((e) => ({ id: e.id, name: e.name, minutes: e.minutes ? String(e.minutes) : "", price: e.priceMinor ? (e.priceMinor / 100).toFixed(2) : "" })),
    // Lengths and prices clients choose from (two or more), as typed: the first is the service's own.
    lengthRows: (service.lengths || []).map((l) => ({ id: l.id, name: l.name, minutes: String(l.minutes), price: l.priceMinor ? (l.priceMinor / 100).toFixed(2) : "" })),
    // The postal code starts a visit at the client's place travels to, as typed ("V6B, V5K").
    areasText: (service.areas || []).join(", "),
  });
  // How the price shows (booking menu plan, part 2): "Price varies" only when the card isn't charged the whole price.
  const shownAs = form.priceShown === "varies" && form.pay === "full" ? undefined : form.priceShown;
  const priceWords = Number(form.price) > 0 ? moneyText(Math.round(Number(form.price) * 100), SHOP_CURRENCY) : "";
  // Card on file: only where something is left to charge (not paid in full), and only on Stripe.
  const paidInFull = Number(form.price) > 0 && form.pay === "full";
  const square = paysOnSquare();
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const questions = form.questions || [];
  const classTimes = form.classTimes || [];
  // A course: its own dates ("YYYY-MM-DDTHH:MM" on the shop's clock), sold as one sign-up for all of them.
  const courseDates = form.courseDates || [];
  const course = courseDates.length > 0;
  const setCourseDate = (i: number, day: string, time: string) => set("courseDates", courseDates.map((d, j) => (j === i ? `${day}T${time}` : d)));
  const group = form.places > 1;
  const setClassTime = (i: number, change: Partial<(typeof classTimes)[number]>) => set("classTimes", classTimes.map((t, j) => (j === i ? { ...t, ...change } : t)));
  const setQuestion = (i: number, change: Partial<(typeof questions)[number]>) => set("questions", questions.map((q, j) => (j === i ? { ...q, ...change } : q)));
  const extraRows = form.extraRows;
  const setExtra = (i: number, change: Partial<(typeof extraRows)[number]>) => set("extraRows", extraRows.map((x, j) => (j === i ? { ...x, ...change } : x)));
  const lengthRows = form.lengthRows;
  // The first length is the service's own time and price, so every rule below (paying, deposits, packs) follows it.
  const setLength = (i: number, change: Partial<(typeof lengthRows)[number]>) => setForm((f) => {
    const rows = f.lengthRows.map((x, j) => (j === i ? { ...x, ...change } : x));
    return { ...f, lengthRows: rows, ...(rows[0] ? { price: rows[0].price, minutes: Number(rows[0].minutes) || f.minutes } : {}) };
  });
  const save = async () => {
    setSaving(true); setProblem("");
    try {
      const { pay, depositUnit, deposit, lateFee, cost, costMinor: _cost, price: _price, pack, packCount, packPrice, packLasts, intro, extraRows: rows, lengthRows: sizes, areasText, ...rest } = form;
      // Lengths only for one-to-one services; the rows that have minutes, with the first one's time and price as the service's.
      const lengths = rest.places > 1 || (rest.courseDates || []).length ? [] : sizes.filter((x) => Number(x.minutes) > 0).map((x) => ({
        id: x.id, name: x.name.trim(), minutes: Math.round(Number(x.minutes)), priceMinor: serviceAmountMinor(x.price, "Option price"),
      }));
      const sized = lengths.length >= 2;
      if (sized && lengths.some((l) => l.priceMinor > 0) && lengths.some((l) => l.priceMinor < 50)) throw new Error("Give every length a price of at least 0.50, or leave them all blank for free.");
      const priceMinor = sized ? lengths[0].priceMinor : serviceAmountMinor(form.price, "Price");
      if (sized) rest.minutes = lengths[0].minutes;
      const sellPack = pack && priceMinor > 0;
      const holdCard = form.holdCard && !paidInFull && !square;
      const share = pay === "deposit" && priceMinor > 0;
      if (share && depositUnit === "percent" && !/^\d+$/.test(deposit)) throw new Error("Enter a whole percentage for the deposit.");
      await bookingsAdmin("saveService", { service: {
        ...rest, priceMinor, payment: priceMinor > 0 ? pay : "free",
        depositMinor: share && depositUnit === "amount" ? serviceAmountMinor(deposit, "Deposit") : 0,
        depositPercent: share && depositUnit === "percent" ? Math.round(Number(deposit || 0)) : 0,
        holdCard, lateFeeMinor: holdCard ? serviceAmountMinor(lateFee, "Late fee") : 0,
        meet: !!rest.meet && rest.places <= 1,
        // A visit at the client's place: one-to-one only, with the postal code starts it travels to.
        atClient: !!rest.atClient && rest.places <= 1 && !(rest.courseDates || []).length,
        areas: rest.atClient && rest.places <= 1 && !(rest.courseDates || []).length ? cleanAreas(areasText) : [],
        repeats: !!rest.repeats && rest.places <= 1 && !(rest.courseDates || []).length && !(rest.approval && approvalAllowed({ ...rest, payment: priceMinor > 0 ? pay : "free", holdCard })),
        approval: !!rest.approval && approvalAllowed({ ...rest, payment: priceMinor > 0 ? pay : "free", holdCard }),
        allowGroup: !!rest.allowGroup && rest.places <= 1 && !(rest.courseDates || []).length,
        maxGroup: rest.allowGroup && rest.places <= 1 && !(rest.courseDates || []).length ? (rest.maxGroup || 4) : undefined,
        // Processing time is one person's: a class or course never sends it.
        ...(rest.places <= 1 && !(rest.courseDates || []).length && (rest.processMinutes || 0) > 0
          ? { processAfter: rest.processAfter || 0, processMinutes: rest.processMinutes || 0 } : { processAfter: 0, processMinutes: 0 }),
        // Time before is one person's set-up or travel: a class or course never sends it.
        gapBefore: rest.places <= 1 && !(rest.courseDates || []).length ? rest.gapBefore || 0 : 0,
        chargeTax: priceMinor > 0 && !!rest.chargeTax,
        costMinor: priceMinor > 0 ? serviceAmountMinor(cost, "Cost") : 0,
        packVisits: sellPack ? Number(packCount) || 0 : 0,
        packPriceMinor: sellPack ? serviceAmountMinor(packPrice, "Pack price") : 0,
        packDays: sellPack ? Number(packLasts) || 0 : 0,
        packAnyClass: sellPack && !!rest.packAnyClass,
        introPriceMinor: priceMinor > 0 ? serviceAmountMinor(intro, "Introductory price") : 0,
        priceShown: priceMinor > 0 && (rest.priceShown === "from" || (rest.priceShown === "varies" && pay !== "full")) ? rest.priceShown : undefined,
        lengthAtLeast: !!rest.lengthAtLeast,
        lengths: sized ? lengths : [],
        extras: rest.places > 1 || (rest.courseDates || []).length ? [] : rows.filter((x) => x.name.trim()).map((x) => ({
          id: x.id, name: x.name.trim(), minutes: Math.round(Number(x.minutes || 0)), priceMinor: priceMinor > 0 ? serviceAmountMinor(x.price, "Option price") : 0,
        })),
      } });
      toast.success(asClass ? (service.id ? "Class saved" : "Class added") : service.id ? "Service saved" : "Service added");
      onSaved();
    } catch (e: any) { setProblem(e.message); } finally { setSaving(false); }
  };
  const noun = asClass ? "class" : "service";
  const minutes = lengthRows.length ? lengthRows.map((x) => Number(x.minutes) || 0).filter(Boolean) : [form.minutes];
  const prices = (lengthRows.length ? lengthRows.map((x) => Number(x.price) || 0) : [Number(form.price) || 0]);
  const least = Math.min(...prices);
  const priceSeen = !Math.max(...prices) ? "Free" : shownAs === "varies" ? "Price varies" : `${shownAs === "from" || prices.length > 1 ? "From " : ""}${moneyText(Math.round(least * 100), SHOP_CURRENCY)}`;
  const lengthSeen = `${minutes.map((m) => lengthName({ name: "", minutes: m })).join(", ")}${form.lengthAtLeast ? "+" : ""}`;
  const timesSeen = !group ? "" : course ? `${courseDates.length} dates, one sign-up` : classTimes.length ? classTimesText({ ...service, places: form.places, classTimes, courseDates: [] }) : "Any free time in your hours";
  const payPart = Number(form.price) > 0 && form.pay === "deposit" ? depositHint(form.price, form.deposit, form.depositUnit) : Number(form.price) > 0 && form.pay === "atShop" ? "Paid at the visit" : "";
  const root = useId();
  const part = (id: string) => `${root}-${id}`;
  const parts: { id: string; label: string }[] = [
    { id: "about", label: asClass ? "The class" : "The service" }, { id: "time", label: "Time" }, { id: "price", label: "Price" }, { id: "who", label: "Who can book" },
    { id: "where", label: "Where" }, { id: "rules", label: "Booking it" }, { id: "asks", label: "Add-ons and questions" },
  ];
  const whoPart = (
    <div id={part("who")} className="rp-pop">
        <fieldset className="bkg-questions">
          <legend>Who can book a time</legend>
          <div className="bkg-seg" role="radiogroup" aria-label="Who can book a time">
            <button type="button" role="radio" aria-checked={!group} onClick={() => set("places", 1)}>One customer</button>
            <button type="button" role="radio" aria-checked={group} onClick={() => { if (!group) set("places", 8); }}>A group class</button>
          </div>
          {group && (
            <>
              <TextField label="Places at each time" inputMode="numeric" value={String(form.places)} hint="Each booking takes one place."
                onChange={(e) => set("places", Math.min(MAX_PLACES, Math.max(2, Number(e.target.value.replace(/\D/g, "")) || 2)))} />
              <div className="bkg-seg" role="radiogroup" aria-label="When it runs">
                <button type="button" role="radio" aria-checked={!course} onClick={() => set("courseDates", [])}>Every week</button>
                <button type="button" role="radio" aria-checked={course} onClick={() => { if (!course) set("courseDates", ["T18:00", "T18:00"]); }}>A course with set dates</button>
              </div>
              {course && (
                <>
                  <p className="bkg-questions-hint">People sign up once, pay one price and get a place on every date. {form.lateJoin ? "Once it starts, people can still join while 2 or more dates are left, paying only for those." : "Sign-ups close when the first date starts."}</p>
                  <Toggle label="Let people join after it starts, paying for the dates left" checked={!!form.lateJoin} onChange={(v) => set("lateJoin", v)} />
                  {courseDates.map((d, i) => (
                    <div key={i} className="bkg-classtime">
                      <TextField label={`Date ${i + 1}`} type="date" value={d.split("T")[0]} onChange={(e) => setCourseDate(i, e.target.value, d.split("T")[1] || "18:00")} />
                      <TextField label="Starts" type="time" value={d.split("T")[1] || ""} onChange={(e) => setCourseDate(i, d.split("T")[0], e.target.value)} />
                      <button type="button" className="bkg-question-remove" aria-label={`Remove date ${i + 1}`} disabled={courseDates.length <= 2} onClick={() => set("courseDates", courseDates.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden /></button>
                    </div>
                  ))}
                  {courseDates.length < MAX_COURSE_DATES && (
                    <SecondaryButton icon={<Plus size={16} aria-hidden />} onClick={() => set("courseDates", [...courseDates, nextCourseDate(courseDates)])}>Add a date</SecondaryButton>
                  )}
                </>
              )}
              {!course && <p className="bkg-questions-hint">{classTimes.length ? "The class runs at these times each week." : "Add the times the class runs each week, or leave this empty to offer every free time in your hours."}</p>}
              {!course && classTimes.map((t, i) => (
                <div key={i} className="bkg-classtime">
                  <SelectField label="Day" value={String(t.weekday)} onChange={(e) => setClassTime(i, { weekday: Number(e.target.value) })}>
                    {ORDERED_DAYS.map((d) => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}
                  </SelectField>
                  <TextField label="Starts" type="time" value={t.time} onChange={(e) => setClassTime(i, { time: e.target.value })} />
                  <button type="button" className="bkg-question-remove" aria-label={`Remove ${WEEKDAYS[t.weekday]} ${t.time}`} onClick={() => set("classTimes", classTimes.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden /></button>
                </div>
              ))}
              {!course && classTimes.length < MAX_CLASS_TIMES && (
                <SecondaryButton icon={<Plus size={16} aria-hidden />} onClick={() => set("classTimes", [...classTimes, { weekday: classTimes[classTimes.length - 1]?.weekday ?? 6, time: classTimes[classTimes.length - 1]?.time ?? "14:00" }])}>Add a class time</SecondaryButton>
              )}
              {(course || classTimes.length > 0) && (
                <div className="bkg-meet">
                  <SelectField label="Minimum to run" value={String(form.minPlaces || 0)}
                    onChange={(e) => { const n = Number(e.target.value); setForm((f) => ({ ...f, minPlaces: n || undefined, decideHours: n ? f.decideHours || DECIDE_HOURS : undefined })); }}>
                    <option value="0">It always runs</option>
                    {Array.from({ length: Math.max(0, form.places - 1) }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n} people</option>)}
                  </SelectField>
                  {!!form.minPlaces && (
                    <SelectField label="Decide" value={String(form.decideHours || DECIDE_HOURS)} onChange={(e) => set("decideHours", Number(e.target.value))}>
                      {DECIDE_CHOICES.concat(DECIDE_CHOICES.includes(form.decideHours || DECIDE_HOURS) ? [] : [form.decideHours || DECIDE_HOURS])
                        .map((h) => <option key={h} value={h}>{decideText(h)} before it starts</option>)}
                    </SelectField>
                  )}
                  <p className="bkg-questions-hint">{form.minPlaces
                    ? `If fewer than ${form.minPlaces} have signed up ${decideText(form.decideHours || DECIDE_HOURS)} before ${course ? "the first date" : "a class"}, it's cancelled: everyone is refunded in full and emailed, and you get an email too.`
                    : `Pick a number to cancel ${course ? "the course" : "a class"} automatically when too few sign up.`}</p>
                </div>
              )}
            </>
          )}
        </fieldset>
    </div>
  );
  const side = <>
    <nav className="rp-mk-parts" aria-label={`Parts of this ${noun}`}>
      {parts.map((p) => <button key={p.id} type="button" onClick={() => document.getElementById(part(p.id))?.scrollIntoView({ behavior: "smooth", block: "start" })}>{p.label}</button>)}
    </nav>
    <SeenCard photo={form.photo || undefined} tag={form.active ? undefined : "Hidden"} title={form.name} blank={`Your ${noun}'s name`}
      lines={[[lengthSeen, group ? `${form.places} places` : ""].filter(Boolean).join(" · "), timesSeen, form.atClient && !group ? "At your place" : form.location, payPart]} about={form.description} price={priceSeen} button={asClass ? "Sign up" : "Choose"} />
    <StillToAdd items={[
      { done: !!form.name.trim(), text: "Its name", field: "Name" },
      { done: !!form.description.trim(), text: "A few words about it", field: "About it (optional)" },
    ]} />
    <Pan title="Shown or hidden">
      <Toggle label="Customers can book it" checked={form.active} onChange={(v) => set("active", v)} />
    </Pan>
  </>;
  return (
    <Dialog open onClose={onClose} title={service.id ? `Edit ${service.name}` : asClass ? "Add a class" : "Add a service"} size="wide" mark={dialogMark(asClass ? "class" : "service")}
      footerStart={<MakeFoot problem={problem} title={form.name.trim() || `A new ${noun}`}>{`${lengthSeen}, ${priceSeen === "Free" ? "free" : priceSeen}`}</MakeFoot>}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={() => void save()} busy={saving}>Save</PrimaryButton></>}>
      <MakeCols side={side}>
        <div id={part("about")} className="rp-pop">
        <Pan title={asClass ? "The class" : "The service"}>
        <TextField label="Name" placeholder={asClass ? "Life drawing" : "Studio visit"} value={form.name} onChange={(e) => set("name", e.target.value)} />
        <TextArea label="About it (optional)" rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} />
          <PhotoField photo={form.photo || ""} onChange={(photo) => set("photo", photo)} folder="services" shape="square" hint="Shown on its card when clients book. A square picture works best." />
          <TextField label="Group (optional)" placeholder="Cuts, Colour, Treatments" maxLength={MAX_GROUP_LENGTH} list="bkg-group-names" value={form.group || ""} onChange={(e) => set("group", e.target.value)}
            hint="Services in the same group sit together under its name on your booking page." />
          <datalist id="bkg-group-names">{groups.filter((g) => g !== service.group).map((g) => <option key={g} value={g} />)}</datalist>
        </Pan>
        </div>
        {asClass && whoPart}
        <div id={part("time")} className="rp-pop">
        <Pan title="Time">
        <div className="bkg-two">
          {!lengthRows.length && <SelectField label="How long" value={String(form.minutes)} onChange={(e) => set("minutes", Number(e.target.value))}>
            {[15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240].concat(form.minutes && ![15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240].includes(form.minutes) ? [form.minutes] : [])
              .map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m === 60 ? "" : "s"}`}</option>)}
          </SelectField>}
          <SelectField label="Rest after" hint="Keeps you from being booked back to back." value={String(form.gapAfter)} onChange={(e) => set("gapAfter", Number(e.target.value))}>
            {[0, 5, 10, 15, 30, 45, 60].map((m) => <option key={m} value={m}>{m ? `${m} minutes` : "None"}</option>)}
          </SelectField>
        </div>
        <Toggle label={`It can take longer (shows ${lengthName({ name: "", minutes: Number(lengthRows.length ? lengthRows[lengthRows.length - 1].minutes || form.minutes : form.minutes) || form.minutes })}+)`} checked={!!form.lengthAtLeast} onChange={(v) => set("lengthAtLeast", v)} />
        {!group && !course && (
          <SelectField label="Time before" hint="Set-up or travel time, kept free before each booking." value={String(form.gapBefore || 0)} onChange={(e) => set("gapBefore", Number(e.target.value))}>
            {GAP_BEFORE_CHOICES.concat(form.gapBefore && !GAP_BEFORE_CHOICES.includes(form.gapBefore) ? [form.gapBefore] : [])
              .map((m) => <option key={m} value={m}>{m ? minutesWords(m) : "None"}</option>)}
          </SelectField>
        )}
        </Pan>
        {!group && !course && (
          <fieldset className="bkg-questions">
            <legend>Lengths and prices <StatusBadge tone="info" glyph={false}>Beta</StatusBadge></legend>
            <p className="bkg-questions-hint">{lengthRows.length
              ? "Clients choose one when they book. Leave the prices blank for free. Remove them all to go back to one length and price."
              : "One service in several lengths, like a 30, 60 or 90 minute massage. Clients choose one when they book."}</p>
            {lengthRows.map((x, i) => (
              <div key={x.id} className="bkg-question bkg-extra">
                <div className="bkg-question-row">
                  <TextField label={`Length ${i + 1} (minutes)`} type="number" inputMode="numeric" min={5} max={480} step={5} placeholder="60" value={x.minutes} onChange={(e) => setLength(i, { minutes: e.target.value })} />
                  <TextField label={`Price (${SHOP_CURRENCY})`} inputMode="decimal" placeholder="0.00" value={x.price} onChange={(e) => setLength(i, { price: e.target.value.replaceAll(",", ".") })} />
                  <button type="button" className="bkg-question-remove" aria-label={`Remove length ${i + 1}`} onClick={() => setForm((f) => { const rows = f.lengthRows.filter((_, j) => j !== i); return { ...f, lengthRows: rows, ...(rows[0] ? { price: rows[0].price, minutes: Number(rows[0].minutes) || f.minutes } : {}) }; })}><Trash2 size={16} aria-hidden /></button>
                </div>
                <TextField label="Name (optional)" placeholder={Number(x.minutes) > 0 ? lengthName({ name: "", minutes: Number(x.minutes) }) : "Full session"} value={x.name} maxLength={40} onChange={(e) => setLength(i, { name: e.target.value })} />
              </div>
            ))}
            {lengthRows.length === 1 && <p className="bkg-questions-hint">Add one more: a service needs two or more lengths to offer a choice.</p>}
            {lengthRows.length < MAX_LENGTHS
              ? <SecondaryButton icon={<Plus size={16} aria-hidden />} onClick={() => set("lengthRows", lengthRows.length
                ? [...lengthRows, { id: `l${Date.now().toString(36)}`, name: "", minutes: "", price: "" }]
                : [{ id: `l${Date.now().toString(36)}a`, name: "", minutes: String(form.minutes), price: form.price }, { id: `l${Date.now().toString(36)}b`, name: "", minutes: "", price: "" }])}>{lengthRows.length ? "Add a length" : "Offer several lengths"}</SecondaryButton>
              : <p className="bkg-questions-hint">That's the most lengths a service can have ({MAX_LENGTHS}).</p>}
          </fieldset>
        )}
        {!group && !course && <ProcessingFields minutes={form.minutes} after={form.processAfter || 0} length={form.processMinutes || 0}
          onChange={(after, length) => setForm((f) => ({ ...f, processAfter: after, processMinutes: length }))} />}
        </div>
        <div id={part("price")} className="rp-pop">
        <Pan title="Price">
        {!lengthRows.length && <TextField label={`Price (${SHOP_CURRENCY})`} hint="Leave blank for free." inputMode="decimal" placeholder="0.00" value={form.price} onChange={(e) => set("price", e.target.value.replaceAll(",", "."))} />}
        {Number(form.price) > 0 && (
          <TextField label={`First-visit price (${SHOP_CURRENCY}, optional)`} inputMode="decimal" placeholder="0.00" value={form.intro}
            hint={Number(form.intro) > 0 ? `People who have never booked with you pay this the first time, then ${moneyText(Math.round(Number(form.price) * 100), SHOP_CURRENCY)}.` : "An intro offer for people who have never booked with you."}
            onChange={(e) => set("intro", e.target.value.replaceAll(",", "."))} />
        )}
        {Number(form.price) > 0 && (
          <div className="bkg-meet">
            <Toggle label="Charge sales tax" checked={!!form.chargeTax} onChange={(v) => set("chargeTax", v)} />
            <p className="bkg-questions-hint">{form.chargeTax
              ? "Your shop's sales tax rate is added on top of the price. Customers see it before they pay, and it shows in the Tax centre."
              : "The price is all they pay. Turn this on to add your sales tax on top."}</p>
          </div>
        )}
        {Number(form.price) > 0 && (
          <TextField label={`Product used per visit (${SHOP_CURRENCY}, optional)`} inputMode="decimal" placeholder="0.00" value={form.cost}
            hint="Like colour or wax. Team pay takes it off before working out commission. Clients never see it."
            error={Number(form.cost) > Number(form.price) ? "It can't cost more than the price." : undefined}
            onChange={(e) => set("cost", e.target.value.replaceAll(",", "."))} />
        )}
        </Pan>
        {Number(form.price) > 0 && (
          <fieldset className="bkg-questions">
            <legend>When they pay</legend>
            <div className="bkg-seg bkg-seg-3" role="radiogroup" aria-label="When they pay">
              <button type="button" role="radio" aria-checked={form.pay === "full"} onClick={() => set("pay", "full")}>When they book</button>
              <button type="button" role="radio" aria-checked={form.pay === "deposit"} onClick={() => set("pay", "deposit")}>A deposit now</button>
              <button type="button" role="radio" aria-checked={form.pay === "atShop"} onClick={() => set("pay", "atShop")}>At the visit</button>
            </div>
            <p className="bkg-questions-hint">{form.pay === "full" ? "The whole price is paid by card when they book." : form.pay === "deposit" ? "A deposit is paid by card when they book. The rest is paid at the visit." : "Nothing is paid online. You take payment at the visit and mark it paid."}</p>
            {form.pay === "deposit" && (
              <div className="bkg-two">
                <TextField label={form.depositUnit === "percent" ? "Deposit (% of the price)" : `Deposit (${SHOP_CURRENCY})`} inputMode="decimal" max={form.depositUnit === "percent" ? 100 : undefined} placeholder={form.depositUnit === "percent" ? "25" : "0.00"} value={form.deposit}
                  hint={depositHint(form.price, form.deposit, form.depositUnit)}
                  onChange={(e) => set("deposit", form.depositUnit === "percent" ? e.target.value : e.target.value.replaceAll(",", "."))} />
                <SelectField label="Deposit is" value={form.depositUnit} onChange={(e) => { set("depositUnit", e.target.value as "amount" | "percent"); set("deposit", ""); }}>
                  <option value="amount">An amount</option>
                  <option value="percent">A share of the price</option>
                </SelectField>
              </div>
            )}
          </fieldset>
        )}
        {Number(form.price) > 0 && (
          <fieldset className="bkg-questions">
            <legend>How the price shows</legend>
            <div className="bkg-seg bkg-seg-3" role="radiogroup" aria-label="How the price shows">
              <button type="button" role="radio" aria-checked={!shownAs} onClick={() => set("priceShown", undefined)}>{priceWords}</button>
              <button type="button" role="radio" aria-checked={shownAs === "from"} onClick={() => set("priceShown", "from")}>From {priceWords}</button>
              <button type="button" role="radio" aria-checked={shownAs === "varies"} disabled={form.pay === "full"} onClick={() => set("priceShown", "varies")}>Price varies</button>
            </div>
            <p className="bkg-questions-hint">{shownAs === "from"
              ? "Clients see this as the lowest price. The final price can be higher."
              : shownAs === "varies"
                ? form.pay === "deposit" ? "Clients see Price varies and pay only the deposit when they book. You take the rest at the visit." : "Clients see Price varies and pay nothing online. You take payment at the visit."
                : form.pay === "full" ? "Clients see the exact price. To show Price varies, take a deposit or payment at the visit." : "Clients see the exact price."}</p>
          </fieldset>
        )}
        {Number(form.price) > 0 && (
          <fieldset className="bkg-questions">
            <legend>Pack of visits</legend>
            <Toggle label="Sell a pack of visits" checked={form.pack} onChange={(v) => set("pack", v)} />
            <p className="bkg-questions-hint">{form.pack
              ? packHint(form.price, form.packCount, form.packPrice)
              : "Customers pay once for several visits, get a code by email and book each visit with it."}</p>
            {form.pack && group && !course && (
              <Toggle label="A class pass: use it for any weekly class" checked={!!form.packAnyClass} onChange={(v) => set("packAnyClass", v)} />
            )}
            {form.pack && (
              <div className="bkg-three">
                <SelectField label="Visits" value={form.packCount} onChange={(e) => set("packCount", e.target.value)}>
                  {Array.from({ length: MAX_PACK_VISITS - 1 }, (_, i) => i + 2).filter((n) => n <= 12 || n % 5 === 0 || String(n) === form.packCount)
                    .map((n) => <option key={n} value={n}>{n} visits</option>)}
                </SelectField>
                <TextField label={`Pack price (${SHOP_CURRENCY})`} inputMode="decimal" placeholder="0.00" value={form.packPrice}
                  onChange={(e) => set("packPrice", e.target.value.replaceAll(",", "."))} />
                <SelectField label="Use within" value={form.packLasts} onChange={(e) => set("packLasts", e.target.value)}>
                  {[0, 30, 60, 90, 180, 365, MAX_PACK_DAYS].concat(PACK_DAY_CHOICES.includes(Number(form.packLasts)) ? [] : [Number(form.packLasts)])
                    .map((d) => <option key={d} value={d}>{packDaysText(d)}</option>)}
                </SelectField>
              </div>
            )}
          </fieldset>
        )}
        {!paidInFull && (
          <fieldset className="bkg-questions">
            <legend>Missed bookings</legend>
            {square ? (
              <p className="bkg-questions-hint">Keeping a card on file for a missed-booking fee needs Stripe. Your shop takes cards through Square.</p>
            ) : (
              <>
                <Toggle label="Keep a card on file" checked={!!form.holdCard} onChange={(v) => set("holdCard", v)} />
                <p className="bkg-questions-hint">{form.holdCard
                  ? "Customers save a card when they book. Nothing is taken unless they don't turn up, or you cancel for them late. Then you can charge the fee once, from the booking."
                  : "Customers book without a card. Turn this on to charge a fee when someone doesn't turn up."}</p>
                {form.holdCard && (
                  <TextField label={`Fee for a missed booking (${SHOP_CURRENCY})`} inputMode="decimal" placeholder="0.00" value={form.lateFee}
                    hint={Number(form.price) > 0 ? `Up to the price, ${moneyText(Math.round(Number(form.price) * 100), SHOP_CURRENCY)}. Customers see it before they book.` : `Up to ${moneyText(MAX_FREE_LATE_FEE, SHOP_CURRENCY)}. Customers see it before they book.`}
                    onChange={(e) => set("lateFee", e.target.value.replaceAll(",", "."))} />
                )}
              </>
            )}
          </fieldset>
        )}
        </div>
        {!asClass && whoPart}
        <div id={part("where")} className="rp-pop">
        <Pan title="Where">
        {!form.atClient && <TextField label="Where (optional)" placeholder="The studio, 12 Ink Lane" value={form.location} onChange={(e) => set("location", e.target.value)} />}
        {(rooms.length > 0 || form.roomId) && (
          <SelectField label="Room or chair" hint="Only one booking can use it at a time, whoever does it." value={form.roomId} onChange={(e) => set("roomId", e.target.value)}>
            <option value="">No room needed</option>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            {form.roomId && !rooms.some((r) => r.id === form.roomId) && <option value={form.roomId}>A room you removed</option>}
          </SelectField>
        )}
        {!group && (
          <div className="bkg-meet">
            <Toggle label="Video call with Google Meet" checked={!!form.meet} onChange={(v) => set("meet", v)} />
            <p className="bkg-questions-hint">{form.meet
              ? "Each booking gets its own Meet link, in the customer's emails and on their booking page. It needs Google Calendar turned on under Hours & rules."
              : "For times held online: each booking gets its own Google Meet link."}</p>
          </div>
        )}
        {!group && !course && (
          <div className="bkg-meet">
            <div className="flex items-center gap-2"><Toggle label="Visit them at their place" checked={!!form.atClient} onChange={(v) => set("atClient", v)} /><StatusBadge tone="info" glyph={false}>Beta</StatusBadge></div>
            <p className="bkg-questions-hint">{form.atClient
              ? "Clients give their address when they book. Set Time before to your travel time, so you get there."
              : "For mobile work: you go to the client instead of them coming to you."}</p>
            {form.atClient && (
              <TextField label="Postal codes you travel to (optional)" hint={`The start of each code, with commas: ${US_SHOP ? "972, 973" : "V6B, V5K"}. Leave blank to go anywhere.`}
                value={form.areasText} onChange={(e) => set("areasText", e.target.value)} />
            )}
          </div>
        )}
        </Pan>
        </div>
        <div id={part("rules")} className="rp-pop">
        <Pan title="Booking it">
        <div className="bkg-meet">
          <SelectField label="Remind them to come back" value={String(form.rebookWeeks || 0)} onChange={(e) => set("rebookWeeks", Number(e.target.value))}>
            {REBOOK_CHOICES.concat(REBOOK_CHOICES.includes(form.rebookWeeks || 0) ? [] : [form.rebookWeeks || 0])
              .map((w) => <option key={w} value={w}>{rebookText(w)}</option>)}
          </SelectField>
          <p className="bkg-questions-hint">{form.rebookWeeks
            ? `${rebookSpan(form.rebookWeeks).replace(/^a/, "A")} after a visit, customers get one email with a button to book again, unless they've already booked. It has an unsubscribe link.`
            : "Send customers one email to book again a set time after their visit."}</p>
        </div>
        {(() => {
          // Ask me first (plan 4, 2.5): only where nothing is charged online when they book.
          const askable = approvalAllowed({ places: form.places, courseDates, payment: Number(form.price) > 0 ? form.pay : "free", holdCard: form.holdCard && !paidInFull && !square });
          return (
            <div className="bkg-meet">
              <Toggle label="Ask me before confirming (Beta)" checked={!!form.approval && askable} disabled={!askable} onChange={(v) => set("approval", v)} />
              <p className="bkg-questions-hint">{!askable
                ? "Works for one-to-one services that are free or paid at the visit, with no card on file."
                : form.approval
                  ? `Clients send a request. You have ${APPROVAL_HOURS} hours to accept or decline it; if you don't, it's declined for you and they get an email.`
                  : "Clients send a request instead of booking straight away. The time is kept for them while you decide."}</p>
            </div>
          );
        })()}
        {!group && !(form.approval) && (
          <div className="bkg-meet">
            <Toggle label="Allow group appointments (2–6 people)" checked={!!form.allowGroup} onChange={(v) => set("allowGroup", v)} />
            {form.allowGroup && (
              <SelectField label="Max party size" value={String(form.maxGroup || 4)} onChange={(e) => set("maxGroup", Number(e.target.value))}>
                {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} people</option>)}
              </SelectField>
            )}
          </div>
        )}
        {!group && !(form.approval) && (
          <div className="bkg-meet">
            <Toggle label="Clients can book a standing appointment" checked={!!form.repeats} onChange={(v) => set("repeats", v)} />
            <p className="bkg-questions-hint">{!form.repeats
              ? `Clients book the same time every few weeks, up to ${MAX_RUN_VISITS} visits, in one go. You can always set one up yourself from New booking.`
              : runsOnline({ payment: Number(form.price) > 0 ? form.pay : "free", places: 1, holdCard: form.holdCard && !paidInFull && !square, repeats: true })
                ? "Clients choose how often and how many visits when they book. Each visit gets its own reminder and can be moved on its own."
                : "Clients can only book a run when it's free or paid at the visit, with no card on file. You can still set one up from New booking."}</p>
          </div>
        )}
        </Pan>
        </div>
        <div id={part("asks")} className="rp-pop">
        {!group && !course && (
          <fieldset className="bkg-questions">
            <legend>Add-ons and options <StatusBadge tone="info" glyph={false}>Beta</StatusBadge></legend>
            <p className="bkg-questions-hint">{Number(form.price) > 0
              ? "Extras clients can tick when they book, like a deep conditioning or long hair. Each adds its time and price, and the calendar keeps the longer time."
              : "Extras clients can tick when they book. Each adds its time, and the calendar keeps the longer time. Add a price above to charge for them."}</p>
            {extraRows.map((x, i) => (
              <div key={x.id} className="bkg-question bkg-extra">
                <TextField label={`Extra ${i + 1}`} placeholder="Deep conditioning" value={x.name} maxLength={80} onChange={(e) => setExtra(i, { name: e.target.value })} />
                <div className="bkg-question-row">
                  <TextField label="Adds minutes" type="number" inputMode="numeric" min={0} max={MAX_EXTRA_MINUTES} step={5} placeholder="0" value={x.minutes} onChange={(e) => setExtra(i, { minutes: e.target.value })} />
                  {Number(form.price) > 0 && <TextField label="Adds to the price" inputMode="decimal" placeholder="0.00" value={x.price} onChange={(e) => setExtra(i, { price: e.target.value.replaceAll(",", ".") })} />}
                  <button type="button" className="bkg-question-remove" aria-label={`Remove extra ${i + 1}`} onClick={() => set("extraRows", extraRows.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden /></button>
                </div>
              </div>
            ))}
            {extraRows.length < MAX_EXTRAS
              ? <SecondaryButton icon={<Plus size={16} aria-hidden />} onClick={() => set("extraRows", [...extraRows, { id: `x${Date.now().toString(36)}`, name: "", minutes: "", price: "" }])}>Add an extra</SecondaryButton>
              : <p className="bkg-questions-hint">That's the most extras a service can have ({MAX_EXTRAS}).</p>}
          </fieldset>
        )}
        <fieldset className="bkg-questions">
          <legend>Questions to ask</legend>
          <p className="bkg-questions-hint">Customers answer these when they book, after their name and email.</p>
          {questions.map((q, i) => (
            <div key={q.id} className="bkg-question">
              <TextField label={`Question ${i + 1}`} placeholder="What would you like to work on?" value={q.label} maxLength={140}
                onChange={(e) => setQuestion(i, { label: e.target.value })} />
              <div className="bkg-question-row">
                <Toggle label="Must answer" checked={q.required} onChange={(v) => setQuestion(i, { required: v })} />
                <Toggle label="Long answer" checked={q.long} onChange={(v) => setQuestion(i, { long: v })} />
                <button type="button" className="bkg-question-remove" aria-label={`Remove question ${i + 1}`} onClick={() => set("questions", questions.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden /></button>
              </div>
            </div>
          ))}
          {questions.length < MAX_QUESTIONS
            ? <SecondaryButton icon={<Plus size={16} aria-hidden />} onClick={() => set("questions", [...questions, { id: `q${Date.now().toString(36)}`, label: "", long: false, required: false }])}>Add a question</SecondaryButton>
            : <p className="bkg-questions-hint">That's the most a service can ask ({MAX_QUESTIONS}).</p>}
        </fieldset>
        <details className="bkg-questions bkg-google" open={!!(service.searchTitle || service.searchDescription)}>
          <summary>What Google shows <span>{form.searchTitle || form.searchDescription ? "In its own words" : "Written from its name, price and description"}</span></summary>
          <TextField label="Google title (optional)" placeholder={form.name || "Wheel lesson in Halifax"} value={form.searchTitle || ""} maxLength={120} onChange={(e) => set("searchTitle", e.target.value)}
            hint="Google shows about 60 characters. Say what it is and where." />
          <TextArea label="Google description (optional)" rows={2} placeholder={form.description || ""} value={form.searchDescription || ""} maxLength={320} onChange={(e) => set("searchDescription", e.target.value)}
            hint="Google shows about 160 characters. Leave both empty and we use its name, price and what you wrote about it." />
        </details>
        </div>
      </MakeCols>
    </Dialog>
  );
}

