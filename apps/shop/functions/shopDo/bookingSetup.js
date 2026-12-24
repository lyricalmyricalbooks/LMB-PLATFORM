// The helper and how bookings work (step 5 of "the Helper does everything", 23 December 2026): time kept free, holiday
// hours, the team and the booking rules. All of it is one value in the Bookings page's own settings, so all of it is
// shown old beside new and can be undone.
"use strict";
const { cleanBookingSettings, cleanBlocks, blockOn, addDays, MAX_BLOCKS } = require("../shared/bookingTimes");
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, same, listed, count, day, yes, several, idFrom, dayWords, lineAt } = require("./common");
const { settings, services, windows, hourWords, weekdays, DAYS, SETTINGS } = require("./bookings");
const { lower, emailOf, onlyOne } = require("./people");

const entries = (data, key) => (Array.isArray(data[key]) ? data[key] : []);
function memberIn(data, said) {
  const team = entries(data, "staff"), want = lower(said);
  const whole = team.filter((p) => p.id === said || lower(p.name) === want);
  return onlyOne(whole.length ? whole : team.filter((p) => lower(p.name).split(" ")[0] === want), { none: "There's nobody on your team with that name." });
}
const stretch = (value) => { const [w, more] = windows(value); if (!w || more) refuse("Give the time like 13:00 to 14:00."); return w; };

/** "1 to 2" as people say it is after lunch. "01:00", "1 am" and "9 to 10" are left alone. */
const afternoon = (value) => String(value ?? "").replace(/(^|[^\d:])([1-7])(:\d{2})?(?=\s*(?:-|–|to|until|$))/gi, (_all, before, hour, minutes = "") => `${before}${Number(hour) + 12}${minutes}`);
/** Lunch every day: one weekly time for each day of the week the shop, or the person, works. */
async function blockWeek(ctx, request, said) {
  const data = await settings(ctx), who = given(request.with) ? memberIn(data, request.with) : null, { start, end } = stretch(afternoon(request.hours)), today = shopDate(ctx.now);
  const works = who?.ownHours ? who.hours : data.hours, days = weekdays(said).filter((n) => works?.[n]?.length), until = day(request.until), title = text(request.what, 60);
  if (!days.length) refuse("Nobody can be booked on those days anyway.");
  if (entries(data, "blocks").length + days.length > MAX_BLOCKS) refuse(`You can keep up to ${MAX_BLOCKS} times free. Take some away first.`);
  const made = days.map((n) => { let on = today; while (new Date(`${on}T12:00:00Z`).getUTCDay() !== n) on = addDays(on, 1); return { id: idFrom("block", on, start, end, who?.id || "", true), title, staffId: who?.id || "", day: on, start, end, weekly: true, until }; });
  if (cleanBlocks(made).length !== made.length) refuse("Give the time like 13:00 to 14:00.");
  return { when: listed(days.map((n) => `${DAYS[n]}s`)), lines: made.map((b, i) => lineAt(SETTINGS, data, ["blocks", `#${b.id}`], b, { on: who ? text(who.name, 60) : "Everyone", label: `Every ${DAYS[days[i]]}`, show: { from: "Can be booked", to: [title, `${start} to ${end}${until ? ` until ${dayWords(until)}` : ""}`].filter(Boolean).join(": ") } })) };
}
async function block(ctx, request) {
  const each = given(request.every) ? request.every : given(request.day) && !/\d/.test(String(request.day)) ? request.day : "";
  if (each) return blockWeek(ctx, request, each);
  const data = await settings(ctx), on = day(request.day) || refuse("Say which day.");
  if (on < shopDate(ctx.now)) refuse("That day has passed.");
  const who = given(request.with) ? memberIn(data, request.with) : null, { start, end } = stretch(afternoon(request.hours));
  const weekly = given(request.weekly) && yes(request.weekly), until = weekly ? day(request.until) : "";
  if (entries(data, "blocks").length >= MAX_BLOCKS) refuse(`You can keep up to ${MAX_BLOCKS} times free. Take one away first.`);
  const made = { id: idFrom("block", on, start, end, who?.id || "", weekly), title: text(request.what, 60), staffId: who?.id || "", day: on, start, end, weekly, until };
  if (!cleanBlocks([made]).length) refuse("Give the time like 13:00 to 14:00.");
  const words = `${start} to ${end}${weekly ? `, every ${DAYS[new Date(`${on}T12:00:00Z`).getUTCDay()]}${until ? ` until ${dayWords(until)}` : ""}` : ""}`;
  return { when: dayWords(on), lines: [lineAt(SETTINGS, data, ["blocks", `#${made.id}`], made, { on: who ? text(who.name, 60) : "Everyone", label: `Kept free from ${dayWords(on)}`, show: { from: "Can be booked", to: [made.title, words].filter(Boolean).join(": ") } })] };
}
async function unblock(ctx, request) {
  const data = await settings(ctx), on = day(request.day) || refuse("Say which day.");
  const weekday = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
  let rows = entries(data, "blocks").filter((b) => blockOn(b, on));
  if (given(request.start)) rows = rows.filter((b) => b.start === text(request.start, 5).padStart(5, "0"));
  if (given(request.with)) { const who = memberIn(data, request.with); rows = rows.filter((b) => b.staffId === who.id); }
  const b = onlyOne(rows, { none: "Nothing is kept free then.", many: "More than one time is kept free that day.", when: (x) => `${x.start} to ${x.end}` });
  return { when: dayWords(on), lines: [lineAt(SETTINGS, data, ["blocks", `#${b.id}`], null, { on: b.title || "Kept free", label: b.weekly ? `Every ${listed((b.days?.length ? b.days : [weekday(b.day)]).map((d) => DAYS[d]))}` : b.to ? `${dayWords(b.day)} to ${dayWords(b.to)}` : dayWords(b.day), show: { from: `${b.start} to ${b.end}`, to: "Can be booked" } })] };
}

async function holiday(ctx, request) {
  const data = await settings(ctx), from = day(request.from) || refuse("Say which day."), to = day(request.to) || from;
  if (to < shopDate(ctx.now)) refuse("Those days have passed.");
  if (to < from || to > addDays(from, 60)) refuse("Give a first and a last day, up to two months apart.");
  const had = entries(data, "specialHours").find((h) => h.from === from && h.to === to), when = from === to ? dayWords(from) : `${dayWords(from)} to ${dayWords(to)}`;
  const usual = lower(request.hours) === "usual";
  if (usual && !had) refuse("Those days have your usual hours already.");
  const id = had?.id || idFrom("hours", from, to).slice(0, 12);
  const next = usual ? null : { ...had, id, label: given(request.name) ? text(request.name, 60) : had?.label || "", from, to, hours: windows(request.hours) };
  return { when, lines: [lineAt(SETTINGS, data, ["specialHours", `#${id}`], next, { on: "Hours for these days", label: when, show: { from: had ? hourWords(had.hours) : "Your usual hours", to: next ? hourWords(next.hours) : "Your usual hours" } })] };
}

async function team(ctx, request) {
  const data = await settings(ctx), all = await services(ctx), adding = given(request.add) && yes(request.add);
  const pick = () => several(request.services).map((said) => (all.find((s) => s.id === said || lower(s.name) === lower(said)) || refuse(`There's no service called ${text(said, 80)}.`)).id);
  const names = (ids) => (ids?.length ? listed(ids.map((id) => text(all.find((s) => s.id === id)?.name, 80)).filter(Boolean)) : "Every service");
  if (adding) {
    const name = text(request.person, 60) || refuse("Say their name.");
    if (entries(data, "staff").some((p) => lower(p.name) === lower(name))) refuse(`${name} is on your team already.`);
    if (given(request.days) !== given(request.hours)) refuse("Say the days and the hours.");
    const own = given(request.days) ? weekdays(request.days) : [], week = own.length ? DAYS.map((_, n) => (own.includes(n) ? windows(request.hours) : [])) : null;
    const made = { id: idFrom("person", lower(name)).slice(0, 12), name, active: true, serviceIds: given(request.services) ? pick() : [], ownHours: !!week, hours: week || data.hours, daysOff: [], email: emailOf(request.email), rates: [] };
    const cleaned = cleanBookingSettings({ ...data, staff: [...entries(data, "staff"), made] }).staff.find((p) => p.id === made.id) || refuse("Your team is full. Switch someone off first.");
    return { name, adding, lines: [lineAt(SETTINGS, data, ["staff", `#${made.id}`], cleaned, { on: name, label: "On your booking team", show: { from: "Not there", to: `${names(cleaned.serviceIds)}, ${week ? own.map((n) => `${DAYS[n]} ${hourWords(cleaned.hours[n])}`).join("; ") : "in your opening hours"}` } })] };
  }
  const p = memberIn(data, request.person), at = (key) => ["staff", `#${p.id}`, key], on = text(p.name, 60), lines = [];
  const put = (key, to, label, words) => { if (!same(p[key] ?? null, to)) lines.push(lineAt(SETTINGS, data, at(key), to, { on, label, show: { from: words(p[key]), to: words(to) } })); };
  if (given(request.shown)) put("active", yes(request.shown), "Takes bookings", (v) => (v === false ? "No" : "Yes"));
  if (given(request.services)) put("serviceIds", lower(request.services) === "all" ? [] : pick(), "Does", names);
  if (given(request.days) !== given(request.hours)) refuse("Say the days and the hours.");
  if (given(request.days)) {
    const hours = (p.ownHours ? p.hours : data.hours).map((d) => d), to = windows(request.hours), touched = weekdays(request.days);
    const next = hours.map((had, n) => (touched.includes(n) ? to : had)), words = (list) => touched.map((n) => `${DAYS[n]} ${hourWords(list?.[n]).toLowerCase()}`).join("; ");
    if (!p.ownHours) lines.push(lineAt(SETTINGS, data, at("ownHours"), true, { on, label: "Hours", show: { from: "The shop's opening hours", to: "Their own" } }));
    if (!same(next, p.hours)) lines.push(lineAt(SETTINGS, data, at("hours"), next, { on, label: "Works", show: { from: words(hours), to: words(next) } }));
  }
  if (given(request.off_from)) {
    const from = day(request.off_from), to = day(request.off_to) || from, back = given(request.back) && yes(request.back), span = [];
    if (to < from || to > addDays(from, 60)) refuse("Give a first and a last day, up to two months apart.");
    for (let d = from; d <= to; d = addDays(d, 1)) span.push(d);
    const had = p.daysOff || [], next = (back ? had.filter((d) => !span.includes(d)) : [...new Set([...had, ...span])]).sort(), when = from === to ? dayWords(from) : `${dayWords(from)} to ${dayWords(to)}`;
    if (!same(had, next)) lines.push(lineAt(SETTINGS, data, at("daysOff"), next, { on, label: when, show: { from: back ? "Off" : "Working", to: back ? "Working" : "Off. Bookings already made stay." } }));
  }
  return { name: on, lines };
}

const yesNo = (v) => (v === true ? "On" : "Off"), hrs = (none) => (v) => (Number(v) ? `${v} ${Number(v) === 1 ? "hour" : "hours"} before` : none);
// What the owner may call each rule, the setting behind it, its name on the card and how its value reads.
const RULES = {
  notice_hours: ["minNoticeHours", "Can be booked until", hrs("The last minute")],
  days_ahead: ["maxDaysAhead", "Can be booked", (v) => `${v} days ahead`],
  cancel_hours: ["cancelHours", "Clients can cancel or move until", hrs("The last minute")],
  every_minutes: ["step", "Times are offered", (v) => `Every ${v} minutes`],
  reminder_hours: ["reminderHours", "Reminder email", hrs("Off")],
  second_reminder_hours: ["secondReminderHours", "Second reminder", hrs("Off")],
  most_a_day: ["dailyCap", "Most bookings a day", (v) => (v ? String(v) : "No limit")],
  miss_you_weeks: ["missYouWeeks", "“We miss you” email", (v) => (v ? `After ${v} weeks away` : "Off")],
  tips: ["tips", "Tips by card", yesNo], thank_you: ["thankYou", "Thank-you email", yesNo], reviews: ["siteReviews", "Asks for a review", yesNo],
  ask_to_confirm: ["askToConfirm", "Asks clients to confirm", yesNo], daily_summary: ["dailySummary", "The day's bookings by email", yesNo],
  welcome: ["welcomeEmail", "Welcome email", yesNo], birthday: ["birthdayEmail", "Birthday email", yesNo],
};
async function rules(ctx, request) {
  const data = await settings(ctx), lines = [];
  for (const [name, [field, label, words]] of Object.entries(RULES)) {
    if (!given(request[name])) continue;
    const to = words === yesNo ? yes(request[name]) : count(request[name], `Give a number for “${label}”.`);
    const cleaned = cleanBookingSettings({ ...data, [field]: to })[field];
    if ((cleaned ?? (to === 0 || to === false ? to : null)) !== to) refuse(`“${label}” can't be ${to}. Look at Bookings, Settings for what it can be.`);
    if ((data[field] ?? (words === yesNo ? false : 0)) !== to) lines.push(lineAt(SETTINGS, data, [field], to, { on: "Booking rules", label, show: { from: words(data[field]), to: words(to) } }));
  }
  if (!lines.length && !Object.keys(RULES).some((name) => given(request[name]))) refuse("Say which rule to change.");
  return { lines };
}

const booking = (action) => ({ kind: "booking", needs: "bookings", log: "settings", ...action });
module.exports = {
  actions: {
    "booking.block": booking({ together: true, ai: "day, hours (copied exactly as the owner said them, like \"1 to 2\" or \"3 pm to 4 pm\"), with? (a team member; everyone when not said), what? (why, like lunch), every? (instead of day: \"every day\", \"weekdays\" or days with commas), weekly? (yes: that day every week), until?: keep part of a day free of bookings", plan: block, summary: (p) => `Keep time free on ${p.when}` }),
    "booking.unblock": booking({ ai: "day, start?, with?: let people book a time that was kept free", plan: unblock, summary: (p) => `Open the time kept free on ${p.when}` }),
    "booking.holiday_hours": booking({ ai: "from, to?, hours (like \"10:00 to 14:00\", \"closed\", or \"usual\" to go back), name?: different hours on certain dates", plan: holiday, summary: (p) => `Change your hours for ${p.when}` }),
    "booking.team": booking({ inside: true, together: true, ai: "person, add? (yes for someone new), email?, services? (ids with commas, or all), shown? (no: takes no bookings), days? and hours? (their own week), off_from?, off_to?, back? (yes: working again): who takes bookings, what they do and when", plan: team, summary: (p) => (p.adding ? `Add ${p.name} to your booking team` : `Change ${p.name}'s bookings`) }),
    "booking.rules": booking({ ai: `any of ${Object.entries(RULES).map(([name, [, label, words]]) => `${name}${words === yesNo ? " (yes or no)" : ""}: ${label.toLowerCase()}`).join("; ")}: how booking works; 0 is off`, plan: rules, summary: () => "Change how booking works" }),
  },
  opens: {},
};
