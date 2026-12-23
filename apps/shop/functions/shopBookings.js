// Bookings as the shop helper sees them ("Ask for something", 23 December 2026: answers only). What is booked, which
// times are free, how busy each day is and how visits went, worked out here so the AI only has to read it. Nothing about
// who booked: no name, contact detail, note or answer a client typed ever reaches it.
//
//   bookingsForAsk(db, now) -> { ...facts } for buildAsk, or null when the shop takes no bookings
//   BOOKING_RULES           -> how to answer from them, sent only with them
"use strict";
const { cleanService, cleanBookingSettings, freeTimes, addDays, dayOf, hoursOnDay, personHoursOn, booksByPerson, visitName, isClass, moneyKept, balanceDue } = require("./shared/bookingTimes");
const { shopTimeZone } = require("./shared/shopTimeZone");
const { engineOn, busyFrom } = require("./bookings");

const DAYS_AHEAD = 14;   // days shown with their free times
const LAST_DAY = 60;     // how far ahead bookings are listed
const BACK = 56;         // eight whole weeks, so every weekday is counted equally
const MAX_LISTED = 200;
const MAX_READ = 2000;
const MAX_SERVICES = 20;
const DAY_MS = 86400000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const BOOKING_RULES = `Bookings (this shop takes them; times are the shop's own):
- "days" is each of the next ${DAYS_AHEAD} days: bookings (how many), hoursBooked, hoursOpen (all the team's hours together), and free, when each service can still start. "9:00 am to 11:30 am" means any start between the two. No free entry for a service means no time is left for it that day. A closed day is marked closed.
- "booked" is every booking from today, soonest first, with how many people booked it when it is more than one. teamMember is who on the owner's team gives the visit, never who booked it. status "waiting for your yes" still needs the owner's answer, and "being paid" is held while the client pays.
- "past" is the last 8 weeks: visits by weekday and by service, takings (money kept from them), no-shows and cancellations. Use it for "usually".
- "quietestFirst" is the open days already put in order, quietest first, for this week (today to Sunday) and for the next 14 days. The first is the quietest and the last is the busiest: name that day and its hours. Days with the same share booked are equally quiet, so name them all.
- When asked what is booked, give each one's day, time and service. If there are none, say nothing is booked. "This week" is today to Sunday. In say, write days in words, like Wednesday 23 December, never 2026-12-23, and money with its sign, like $60.
- "week" is today to Sunday added up: bookings, hoursBooked, stillToPay (what clients still owe for them) and byTeamMember. Take a week's totals from it, never add up yourself.
- You are not shown who booked. Asked who is coming, say what is booked then and that the client's name is in the Calendar. Never give a teamMember as the client.
- You cannot book, move, cancel or block a time yourself: open the calendar for the owner with "do" and "booking.calendar". Services, opening hours and days off you can change with "do".`;

const num = (value) => Math.round(value * 100) / 100;
const weekday = (day) => WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()];
const minutesIn = (windows) => windows.reduce((sum, w) => { const at = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)); return sum + Math.max(0, at(w.end) - at(w.start)); }, 0);
const startsOf = (b) => (Array.isArray(b.course?.starts) && b.course.starts.length ? b.course.starts : [b.start]).map((iso) => Date.parse(iso)).filter(Number.isFinite);

/** Start times as words, with an unbroken run said as "from to". */
function ranges(times, step, clock) {
  const out = [];
  for (let i = 0; i < times.length; i += 1) {
    const from = i;
    while (i + 1 < times.length && times[i + 1] - times[i] === step * 60000) i += 1;
    out.push(i - from > 1 ? `${clock(times[from])} to ${clock(times[i])}` : times.slice(from, i + 1).map(clock).join(", "));
  }
  return out.join(", ");
}

/** Open minutes on a day: the shop's, or everyone's together when it books by person. */
function openMinutes(settings, day) {
  if (settings.daysOff.includes(day)) return 0;
  if (!booksByPerson(settings)) return minutesIn(hoursOnDay(settings, day));
  return settings.staff.filter((p) => p.active && !p.daysOff.includes(day)).reduce((sum, p) => sum + minutesIn(personHoursOn(settings, p, day)), 0);
}

async function bookingsForAsk(db, now = new Date()) {
  if (!(await engineOn(db))) return null;
  const zone = shopTimeZone(), nowMs = now.getTime(), today = dayOf(nowMs, zone);
  const clock = (ms) => new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(ms).replace(/\s/g, " ").toLowerCase();
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  const [settingsSnap, serviceSnaps, bookingSnaps, ...daySnaps] = await Promise.all([
    db.collection("bookingSettings").doc("main").get(),
    db.collection("bookingServices").limit(100).get(),
    db.collection("bookings").where("start", ">=", new Date(nowMs - BACK * DAY_MS).toISOString()).where("start", "<", new Date(nowMs + LAST_DAY * DAY_MS).toISOString()).orderBy("start").limit(MAX_READ).get(),
    ...[addDays(today, -1), ...days, addDays(today, DAYS_AHEAD)].map((day) => db.collection("bookingDays").doc(day).get()),
  ]);
  const settings = cleanBookingSettings(settingsSnap.exists ? settingsSnap.data() : null);
  const services = serviceSnaps.docs.map((d) => cleanService(d.data(), d.id)).filter((s) => !s.problem && s.active).sort((a, b) => a.order - b.order);
  const shown = services.slice(0, MAX_SERVICES);

  const booked = new Map(), perDay = {};
  const past = { visits: 0, takings: 0, noShows: 0, cancelled: 0, byWeekday: Object.fromEntries(WEEKDAYS.map((d) => [d, 0])), byService: {} };
  for (const doc of bookingSnaps.docs) {
    const b = doc.data();
    const name = visitName(b) || "A booking";
    // A hold nobody finished paying for is not a booking.
    if (b.status === "held" && b.holdUntil && Date.parse(b.holdUntil) < nowMs) continue;
    const length = Date.parse(b.end) - Date.parse(b.start);
    if (b.status === "cancelled") { if (Date.parse(b.start) < nowMs) past.cancelled += 1; continue; }
    for (const [n, start] of startsOf(b).entries()) {
      const day = dayOf(start, zone);
      if (day < today) {
        if (b.status !== "confirmed") continue;
        if (b.noShow) { if (!n) past.noShows += 1; continue; }
        past.visits += 1;
        past.byWeekday[weekday(day)] += 1;
        past.byService[name] = (past.byService[name] || 0) + 1;
        if (!n) past.takings = num(past.takings + moneyKept(b) / 100);
        continue;
      }
      const key = [start, name, b.staffId || "", b.status].join("|");
      const same = booked.get(key);
      // Several people in one class are one stretch of the day.
      if (same) { same.people += 1; same.stillToPay = num(same.stillToPay + balanceDue(b) / 100); continue; }
      const total = (perDay[day] ||= { bookings: 0, minutes: 0 });
      total.bookings += 1;
      total.minutes += length / 60000;
      booked.set(key, { start, hours: length / 3600000, day, weekday: weekday(day), time: `${clock(start)} to ${clock(start + length)}`, service: name, ...(b.staffName ? { teamMember: String(b.staffName).slice(0, 80) } : {}),
        people: 1, price: num((b.priceMinor || 0) / 100), stillToPay: num(balanceDue(b) / 100), status: b.status === "confirmed" ? "confirmed" : b.status === "requested" ? "waiting for your yes" : "being paid" });
    }
  }
  const list = [...booked.values()].sort((a, b) => a.start - b.start);
  const busy = busyFrom(daySnaps, nowMs);
  // The owner's own view: no notice asked, and any day ahead.
  const own = { ...settings, minNoticeHours: 0, maxDaysAhead: 366 };
  const byDay = days.map((day) => {
    const open = openMinutes(settings, day), got = perDay[day] || { bookings: 0, minutes: 0 };
    const free = Object.fromEntries(shown.map((service) => [service.name, ranges(freeTimes({ service, settings: own, busy, day, zone, nowMs }), settings.step, clock)]).filter(([, times]) => times));
    return { day, weekday: weekday(day), ...(open ? {} : { closed: true }), bookings: got.bookings, hoursBooked: num(got.minutes / 60), hoursOpen: num(open / 60), free };
  });
  // Ordered here: left to compare the days itself, the AI now and then picked the wrong one.
  const quietest = (list) => list.filter((d) => !d.closed).map((d) => ({ day: d.day, weekday: d.weekday, hoursBooked: d.hoursBooked, hoursOpen: d.hoursOpen, percentBooked: Math.round((d.hoursBooked / d.hoursOpen) * 100) }))
    .sort((a, b) => a.percentBooked - b.percentBooked || a.day.localeCompare(b.day));
  const sunday = byDay.findIndex((d) => d.weekday === "Sunday");
  // Today is no longer a quiet day to fill once the shop has closed.
  const hours = booksByPerson(settings) ? settings.staff.filter((p) => p.active && !p.daysOff.includes(today)).flatMap((p) => personHoursOn(settings, p, today)) : hoursOnDay(settings, today);
  const timeNow = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(nowMs);
  const toCome = hours.some((h) => h.end > timeNow) ? 0 : 1;
  const week = { bookings: 0, hoursBooked: 0, stillToPay: 0, byTeamMember: {} };
  for (const b of list.filter((x) => x.day <= days[sunday])) {
    week.bookings += 1;
    week.hoursBooked = num(week.hoursBooked + b.hours);
    week.stillToPay = num(week.stillToPay + b.stillToPay);
    if (!b.teamMember) continue;
    const who = (week.byTeamMember[b.teamMember] ||= { bookings: 0, hoursBooked: 0 });
    who.bookings += 1;
    who.hoursBooked = num(who.hoursBooked + b.hours);
  }
  return {
    services: shown.map((s) => ({ name: s.name, minutes: s.minutes, price: num((s.priceMinor || 0) / 100), ...(isClass(s) ? { places: s.places } : {}) })),
    ...(services.length > shown.length ? { note: `Free times are for the first ${MAX_SERVICES} services only.` } : {}),
    days: byDay,
    quietestFirst: { thisWeek: quietest(byDay.slice(toCome, sunday + 1)), next14Days: quietest(byDay.slice(toCome)) },
    week,
    booked: list.slice(0, MAX_LISTED).map(({ start, hours: _hours, people, ...row }) => ({ ...row, ...(people > 1 ? { people } : {}) })),
    ...(list.length > MAX_LISTED ? { more: `${list.length - MAX_LISTED} later bookings are not listed.` } : {}),
    past,
  };
}

module.exports = { bookingsForAsk, BOOKING_RULES, ranges };
