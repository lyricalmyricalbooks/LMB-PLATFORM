// Today › Coming up (control-room/ahead.js): what the next three months hold, as a list by week beside a calendar whose
// days carry a dot for each thing. Pressing a day shows only that day. Your own dates are added, changed, done and taken
// off in the side panel. Pure DOM through the `el` the page passes in.
import { shopPicture } from "../shopPicture.js";
import { board, picks, rows } from "./rows.js";
import { icon } from "./todayUi.js";

const DAY = 86_400_000;
const pad = (n) => String(n).padStart(2, "0");
export const keyOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dateOf = (key) => new Date(`${key}T12:00:00`);
const plusDays = (key, n) => { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); };
/** The day an item falls on, on this computer's calendar. Late things of your own count as today. */
export const dayOfItem = (item, today) => { const key = item.on ?? keyOf(new Date(item.at)); return key < today ? today : key; };
const longDay = (key) => dateOf(key).toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" });

/** kind: [icon, tint, the words of its key]. */
export const KINDS = Object.freeze({
  own: ["flag", "ink", "Your own dates"], trial: ["clock", "apricot", "Trials ending"], leaving: ["shop", "apricot", "Shops closing"], address: ["globe", "apricot", "Web addresses"],
  privacy: ["people", "apricot", "Privacy requests"], renewal: ["card", "mint", "Renewals"], work: ["clock", "sky", "Planned work"], bank: ["card", "apricot", "Banks waiting"], back: ["shop", "mint", "Back from a break"], bill: ["card", "mint", "Bills going out"], letter: ["mail", "sky", "Your emails"],
  reminder: ["bell", "lilac", "Reminders"], reach: ["people", "lilac", "People to reach"], delete: ["bin", "paper", "Closed shops"],
});

/** Bills of one day are one line: they go out by themselves. */
export function gather(items, today) {
  const out = [];
  const bills = new Map();
  for (const item of items) {
    const day = dayOfItem(item, today);
    const late = Boolean(item.on && item.on < today);
    if (item.kind !== "bill") { out.push({ ...item, day, late }); continue; }
    if (!bills.has(day)) { const one = { ...item, day, names: [] }; bills.set(day, one); out.push(one); }
    bills.get(day).names.push(item.name);
  }
  for (const one of bills.values()) if (one.names.length > 1) {
    const [a, b, ...more] = one.names;
    Object.assign(one, { shopId: null, website: null, title: `${one.names.length} shops’ bills`, words: `${a}, ${b}${more.length ? ` and ${more.length} more` : ""}. They go out by themselves.` });
  }
  return out;
}

/** This week, next week, then by month. Weeks start on Monday. */
export function chapters(items, today) {
  const monday = plusDays(today, -((dateOf(today).getDay() + 6) % 7));
  const [next, after] = [plusDays(monday, 7), plusDays(monday, 14)];
  const list = [];
  for (const item of items) {
    const month = dateOf(item.day).toLocaleDateString("en", { month: "long" });
    const words = item.day === today ? "Today" : item.day < next ? "Later this week" : item.day < after ? "Next week" : item.day.slice(0, 7) === after.slice(0, 7) ? `Later in ${month}` : month;
    if (list.at(-1)?.words !== words) list.push({ words, items: [] });
    list.at(-1).items.push(item);
  }
  return list;
}

export function createAheadPage({ el, api, host, addButton, askYes, openDrawer, closeDrawer, unread, say, waiting, openShop, changed = () => {} }) {
  let view = null;
  let picked = null;
  let month = null;
  let turn = 0;
  const today = () => keyOf(new Date());
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); b.addEventListener("click", () => onPress(b)); return b; };

  async function open(id = null) {
    if (!view) host.replaceChildren(waiting());
    const mine = (turn += 1);
    try {
      const found = await api("GET", "/control/ahead");
      if (mine !== turn) return;
      view = found;
      draw();
      const own = id && view.dates.find((d) => d.id === id);
      if (own) dateForm(own);
      if (id === "new") dateForm(null, "");
    } catch (failure) {
      if (mine === turn) unread(host, "What’s coming up couldn’t be read", failure, () => open(id));
    }
  }

  async function act(path, body, words) {
    await api("POST", `/control/ahead/${path}`, body);
    say(words);
    changed();
    await open();
  }

  /** What has no day: it stands on Today's list until it's done. */
  function anytime() {
    const some = view.dates.filter((d) => !d.on);
    return some.length ? board({ el }, { title: "Any time", lead: "These stay on your to-do list until they’re done." }, rows({ el }, some.map((d) => ({
      mark: "flag", tint: "lilac", title: d.title, open: () => dateForm(d), sub: d.note || null,
      action: press("Done", "secondary", async (b) => { b.disabled = true; try { await act("done", { id: d.id }, `Done. ${d.title} is off the list.`); } catch (failure) { say(failure.message); b.disabled = false; } }, { ariaLabel: `Done: ${d.title}` }),
    })), { label: "Any time" })) : null;
  }

  function line(item) {
    const [mark, tint] = KINDS[item.kind];
    const date = view.dates.find((d) => d.id === item.own);
    const go = item.shopId ? () => openShop(item.shopId) : date ? () => dateForm(date) : item.go ? () => { location.hash = item.go; } : null;
    const title = go ? el("button", { type: "button", className: "cr-row-open", textContent: item.title }) : el("span", { textContent: item.title });
    if (go) title.addEventListener("click", go);
    const done = date && item.day <= today() ? press("Done", "secondary", async (b) => {
      b.disabled = true;
      try { await act("done", { id: date.id }, date.every ? `Done. ${date.title} comes back next time.` : `Done. ${date.title} is off the list.`); } catch (failure) { say(failure.message); b.disabled = false; }
    }, { ariaLabel: `Done: ${date.title}` }) : null;
    return el("li", { className: "cr-ahead-line", dataset: { kind: item.kind } },
      item.website ? shopPicture({ name: item.name, website: item.website }) : el("span", { className: "cr-mark", dataset: { tint } }, icon(mark, 20)),
      el("div", { className: "cr-ahead-words" }, el("h4", {}, title), item.words || item.late ? el("p", { textContent: [item.late ? `Since ${dateOf(item.on).toLocaleDateString("en", { month: "long", day: "numeric" })}.` : "", item.words].filter(Boolean).join(" ") }) : null), done);
  }

  function list(items) {
    const now = today();
    const days = (some) => [...new Set(some.map((i) => i.day))].map((day) => {
      const d = dateOf(day);
      return el("li", { className: "cr-ahead-day", dataset: day === now ? { today: "" } : {} },
        el("time", { dateTime: day, ariaLabel: longDay(day) }, el("span", { textContent: d.toLocaleDateString("en", { weekday: "short" }) }), el("b", { textContent: String(d.getDate()) })),
        el("ul", {}, ...some.filter((i) => i.day === day).map(line)));
    });
    if (picked) return el("section", { className: "cr-tile cr-ahead-list" }, el("div", { className: "cr-board-head" }, el("h2", { textContent: longDay(picked) }), press("Show every day", "secondary", () => { picked = null; draw(); })),
      items.some((i) => i.day === picked) ? el("ol", { className: "cr-ahead-days" }, ...days(items.filter((i) => i.day === picked))) : el("p", { className: "cr-board-lead", textContent: "Nothing on this day." }),
      el("div", { className: "cr-card-actions" }, press("Add a date here", "secondary", () => dateForm(null, picked))));
    if (!items.length) return el("section", { className: "cr-tile cr-ahead-list" }, el("h2", { textContent: "Nothing coming up" }), el("p", { className: "cr-board-lead", textContent: "Trials ending, bills, web addresses running out and your own dates show here, three months ahead." }));
    return el("section", { className: "cr-tile cr-ahead-list", ariaLabel: "What’s coming up" }, ...chapters(items, now).map((part) => el("div", { className: "cr-ahead-part" }, el("h3", { textContent: part.words }), el("ol", { className: "cr-ahead-days" }, ...days(part.items)))));
  }

  function calendar(items) {
    const now = today();
    month ??= (picked ?? now).slice(0, 7);
    const [y, m] = month.split("-").map(Number);
    const first = new Date(y, m - 1, 1, 12);
    const lead = (first.getDay() + 6) % 7;
    const inMonth = new Date(y, m, 0).getDate();
    const last = keyOf(new Date(Date.now() + 92 * DAY)).slice(0, 7);
    const move = (n) => { const to = new Date(y, m - 1 + n, 1, 12); month = keyOf(to).slice(0, 7); draw(`[data-move="${n}"]`); };
    const arrow = (n, words, ok) => { const b = el("button", { type: "button", className: "cr-cal-move", ariaLabel: words, disabled: !ok, dataset: { move: String(n) } }, icon("back", 20)); b.addEventListener("click", () => move(n)); return b; };
    // This month opens on this week: the weeks behind you have nothing to show.
    const skip = month === now.slice(0, 7) ? Math.max(0, Math.floor((lead + dateOf(now).getDate() - 1) / 7) * 7 - lead) : 0;
    // Late in the month it runs on into the next one, so there are always four weeks or more to look at.
    const count = month === now.slice(0, 7) ? Math.max(inMonth, skip + 28 - (skip ? 0 : lead)) : inMonth;
    const cells = Array.from({ length: count - skip }, (_, n) => {
      const i = n + skip;
      const day = keyOf(new Date(y, m - 1, i + 1, 12));
      const next = i >= inMonth;
      const here = items.filter((item) => item.day === day);
      const b = el("button", { type: "button", className: "cr-cal-day", ariaPressed: String(picked === day), disabled: day < now, ariaLabel: `${longDay(day)}${here.length ? `, ${here.length} ${here.length === 1 ? "thing" : "things"}` : ""}`, dataset: { day, ...(day === now ? { today: "" } : {}), ...(next ? { next: "" } : {}) } },
        el("b", { textContent: String(next ? i + 1 - inMonth : i + 1) }), el("span", { ariaHidden: "true" }, ...[...new Set(here.map((item) => KINDS[item.kind][1]))].slice(0, 3).map((tint) => el("i", { dataset: { tint } }))));
      if (n === 0) b.style.gridColumnStart = String(((lead + skip) % 7) + 1);
      b.addEventListener("click", () => { picked = picked === day ? null : day; draw(`[data-day="${day}"]`); });
      return b;
    });
    return el("section", { className: "cr-tile cr-cal", ariaLabel: "Calendar" },
      el("div", { className: "cr-cal-head" }, el("h2", { textContent: count > inMonth ? `${first.toLocaleDateString("en", { month: "long" })} and ${new Date(y, m, 1, 12).toLocaleDateString("en", { month: "long" })}` : first.toLocaleDateString("en", { month: "long", year: "numeric" }) }), el("div", {}, arrow(-1, "Month before", month > now.slice(0, 7)), arrow(1, "Month after", month < last))),
      el("div", { className: "cr-cal-week", ariaHidden: "true" }, ...["M", "T", "W", "T", "F", "S", "S"].map((d) => el("span", { textContent: d }))),
      el("div", { className: "cr-cal-grid" }, ...cells),
      el("ul", { className: "cr-cal-key" }, ...[["ink", "Yours"], ["apricot", "Ends or runs out"], ["mint", "Money and reopenings"], ["sky", "Emails and planned work"], ["lilac", "Reminders"]].map(([tint, words]) => el("li", {}, el("i", { dataset: { tint } }), words))));
  }

  function draw(focus = null) {
    const items = gather(view.items, today());
    host.replaceChildren(el("div", { className: "cr-ahead" }, el("div", { className: "cr-ahead-side" }, calendar(items)), el("div", { className: "cr-boards-stack" }, anytime(), list(items))),
      ...(view.missing.length ? [el("p", { className: "cr-foot-note", textContent: `Couldn’t read ${view.missing.join(" and ")} just now, so they’re not shown.` })] : []));
    if (focus) host.querySelector(focus)?.focus({ preventScroll: true });
  }

  /** Add or change one of your own dates. */
  function dateForm(date = null, on = null) {
    const title = el("input", { className: "rp-input", maxLength: 90, value: date?.title ?? "", placeholder: "For example: file the sales tax return" });
    const day = el("input", { className: "rp-input", type: "date", value: date?.on || on || plusDays(today(), 7) });
    let dated = date ? Boolean(date.on) : on !== "";
    const note = el("input", { className: "rp-input", maxLength: 200, value: date?.note ?? "" });
    let every = date?.every ?? "";
    const again = picks({ el }, [["", "Once"], ["month", "Monthly"], ["quarter", "Every 3 months"], ["year", "Yearly"]].map(([id, words]) => ({ id, words })), every, (to) => { every = to; }, "How often");
    const field = (words, control) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control);
    const said = el("p", { className: "cr-fix-said", role: "alert" });
    const save = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: date ? "Save" : "Add it" });
    const whenBox = el("div", { className: "cr-write-part" }, field("Which day", day), el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "How often" }), again));
    const hint = el("p", { className: "rp-hint" });
    const show = () => { whenBox.hidden = !dated; hint.textContent = dated ? "It comes to your to-do list that day." : "It’s on your to-do list until you press Done."; };
    const kind = picks({ el }, [{ id: "day", words: "On a day" }, { id: "any", words: "Any time" }], dated ? "day" : "any", (to) => { dated = to === "day"; show(); }, "When");
    show();
    const off = date ? press("Take it off", "ghost", async (b) => {
      if (date.every && !(await askYes(`Take off ${date.title} for good? It won’t come back next time.`, { yes: "Take it off", danger: true }))) return;
      b.disabled = true;
      try { await act("remove", { id: date.id }, `${date.title} is off the list.`); closeDrawer(); } catch (failure) { said.textContent = failure.message; b.disabled = false; }
    }) : null;
    const form = el("form", { className: "cr-write", noValidate: true }, field("What to do", title),
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "When" }), kind), whenBox, field("A note to yourself, if you like", note),
      hint, said, el("div", { className: "cr-write-foot" }, off, save));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      save.disabled = true; said.textContent = "";
      try {
        await act("save", { ...(date ? { id: date.id } : {}), title: title.value, on: dated ? day.value : "", note: note.value, every: dated ? every : "" }, dated ? `${title.value.trim()} is on your calendar for ${longDay(day.value)}.` : `${title.value.trim()} is on your to-do list.`);
        closeDrawer();
      } catch (failure) { said.textContent = failure.message; save.disabled = false; }
    });
    openDrawer(date ? "Yours" : "Add something to do", null, [form]).classList.add("cr-fix");
    title.focus({ preventScroll: true });
  }

  addButton.addEventListener("click", () => dateForm(null, picked));
  return { open };
}
