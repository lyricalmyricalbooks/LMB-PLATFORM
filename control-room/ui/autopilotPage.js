// Behind the scenes › Autopilot (control-room/autopilot.js): the jobs Colophon does by itself, each with its switch, what
// waits for a yes, what it couldn't settle, and everything it did. A job opens in the side panel. Pure DOM through the
// `el` the page passes in.
import { board, facts, rows } from "./rows.js";
import { figureTile, noteTile } from "./tiles.js";
import { offerSwitch } from "./offerUi.js";
import { agoWords } from "./runUi.js";

const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export const GROUP_WORDS = Object.freeze([
  ["platform", "Keeps Colophon working", "Repairs, stopped jobs and errors."],
  ["people", "Looks after people", "Shop owners, shoppers and the waiting list."],
  ["money", "Money", "Payments, plans and banks."],
  ["updates", "Updates", "What reaches real shops."],
]);
/** "every 15 minutes", "every 2 hours", "once a day". */
export const everyWords = (minutes) => (minutes >= 1440 ? "once a day" : minutes >= 60 ? (minutes === 60 ? "every hour" : `every ${minutes / 60} hours`) : `every ${minutes} minutes`);
const firstSentence = (words) => /^.*?[.!?](?=\s|$)/.exec(words)?.[0] ?? words;
/** How a job stands: [level, words]. */
export function stands(job, paused = false) {
  if (job.stopped) return ["bad", "Stopped"];
  if (job.lookError) return ["warn", "Couldn’t look"];
  if (!job.on) return ["none", "Off"];
  if (paused) return ["warn", "Paused"];
  return ["good", job.week ? `${job.week.toLocaleString()} this week` : "On"];
}
/** Why a stopped job stopped, for a person. */
export const stopWords = (stopped) => (stopped.why === "many"
  ? `It found ${stopped.count.toLocaleString()} at once, far more than usual, so it did none of them. Something bigger may be wrong.`
  : `It failed ${stopped.count} times in a row, so it stopped.${stopped.last ? ` The last time: ${stopped.last}` : ""}`);
const TROUBLE = { unsure: ["warn", "Not sure it went out"], "gave-up": ["bad", "Couldn’t do it"], "no-help": ["warn", "Didn’t help"] };

export function createAutopilotPage({ el, api, host, unread, waiting, say, askYes, openDrawer, closeDrawer, openShop, changed = () => {} }) {
  let view = null;
  let panel = null;
  /** The job whose panel is open now, or undefined. */
  const opened = () => (panel?.node.isConnected ? nameOf(panel.id) : undefined);
  const press = (words, tone, onPress) => {
    const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words });
    b.addEventListener("click", async () => { b.disabled = true; try { await onPress(b); } finally { b.disabled = false; } });
    return b;
  };
  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const nameOf = (id) => view.jobs.find((job) => job.id === id);

  /** Sends one press, draws the page (and the open panel) from the answer, and says how it went. */
  async function send(path, body, words, said = null) {
    try {
      const answer = await api("POST", `/control/autopilot/${path}`, body);
      view = answer.view ?? answer;
      draw();
      if (opened()) detail(opened());
      say(typeof words === "function" ? words(answer) : words);
      changed();
      return true;
    } catch (failure) {
      // Something may have changed all the same: read the page again, and say why on it.
      try { view = await api("GET", "/control/autopilot"); draw(); if (opened()) said = detail(opened()); } catch { /* the words below still show */ }
      if (said) said.textContent = failure.message;
      say(failure.message);
      return false;
    }
  }

  async function open(at = null) {
    if (!view) host.replaceChildren(waiting());
    try {
      view = await api("GET", "/control/autopilot");
      draw();
      if (at && nameOf(at)) detail(nameOf(at));
    } catch (failure) { unread(host, "Autopilot couldn’t be read", failure, () => open(at)); }
  }

  const turn = async (job, on) => {
    const now = job.waiting.length + job.more;
    if (on && job.touches && !(await askYes(`Let Colophon do this by itself? ${job.touches}${now ? ` It starts with the ${now === 1 ? "one" : now} waiting now.` : ""}`, { yes: "Turn it on" }))) return;
    await send("turn", { id: job.id, on }, on ? "It’s on. What it finds is done by itself." : "It’s off. What it finds waits for you.");
  };
  /** Asks first when it reaches people, money or shops. */
  const doThese = async (job, items, said = null) => {
    const what = items.length === 1 ? items[0].title : `${items.length} at once`;
    if (job.touches && !(await askYes(`${job.title}: ${what}? ${job.touches}`, { yes: job.button }))) return;
    await send("do", { id: job.id, keys: items.map((item) => item.key) }, (answer) => {
      const [first] = answer.results.filter((one) => one.state === "done");
      const bad = answer.results.filter((one) => one.state !== "done" && one.state !== "busy");
      return [answer.done === 1 ? `${first.title}: ${first.words}` : `${answer.done} done.`, bad.length ? `${plural(bad.length, "other")} didn’t work: ${bad[0].words}` : ""].filter(Boolean).join(" ");
    }, said);
  };

  function top() {
    const on = view.jobs.filter((job) => job.on).length;
    const most = Math.max(1, ...view.days.map((d) => d.n));
    const days = el("div", { className: "cr-error-days cr-auto-days", role: "img", ariaLabel: `${plural(view.days.reduce((n, d) => n + d.n, 0), "thing")} done in the last two weeks` },
      ...view.days.map((d) => { const one = el("span", { title: `${d.day}: ${d.n}` }); one.style.setProperty("--h", d.n / most); if (!d.n) one.dataset.none = ""; return one; }));
    const pause = view.paused ? press("Start again", "primary", () => send("pause", { paused: false }, "Autopilot is on again."))
      : press("Pause all", "secondary", async () => { if (await askYes("Stop everything that runs by itself on this page? It still looks, and what it finds waits for you.", { yes: "Pause everything" })) await send("pause", { paused: true }, "Everything is paused."); });
    return figureTile({ el }, {
      title: view.paused ? "Everything is paused" : "Done by itself this week", figure: view.paused ? `${on} on hold` : view.week.toLocaleString(), tint: view.paused ? "apricot" : null, aside: pause, className: "cr-auto-top",
      lead: view.paused ? `Paused ${agoWords(view.paused.at)}. It still looks, and what it finds waits for you.` : `${plural(on, "job")} on, ${view.jobs.length - on} waiting for you to turn on.`,
    }, view.paused ? null : days);
  }

  /** Stopped jobs, and what it couldn't settle. */
  function look() {
    const stopped = view.jobs.filter((job) => job.on && job.stopped).map((job) => ({
      mark: "alert", tint: "alert", title: job.title, sub: stopWords(job.stopped), open: () => detail(job),
      action: press(job.stopped.why === "many" ? `Do all ${job.stopped.count}` : "Start again", "secondary", async () => {
        if (job.stopped.why === "many" && !(await askYes(`${job.title}: do all ${job.stopped.count}? ${job.touches ?? "Look at a few of them first."}`, { yes: "Do them" }))) return;
        await send("go-on", { id: job.id }, "It carries on at its next look.");
      }),
    }));
    const left = view.trouble.map((row) => {
      const job = nameOf(row.job);
      const [level, words] = TROUBLE[row.state];
      return { mark: job?.icon ?? "spark", tint: level === "bad" ? "alert" : "apricot", title: row.title, sub: [row.jobTitle, row.said].filter(Boolean).join(". "), level, words, ...(row.shopId ? { open: () => openShop(row.shopId) } : {}),
        action: press("Done with this", "secondary", () => send("seen", { action: row.id }, "Taken off the list.")) };
    });
    if (!stopped.length && !left.length) return null;
    return board({ el }, { title: "Needs a look", lead: "It won’t try these again by itself." }, rows({ el }, [...stopped, ...left], { label: "Needs a look", shown: 8 }));
  }

  const itemRow = (job, item, said) => ({ title: item.title, sub: item.words, ...(item.shopId ? { open: () => { closeDrawer(); openShop(item.shopId); } } : {}), action: press(job.button, "secondary", () => doThese(job, [item], said)) });

  /** What the switched-off ones found: the same button, for a person. */
  function yours() {
    const held = view.jobs.filter((job) => (!job.on || view.paused) && job.waiting.length);
    if (!held.length) return null;
    return board({ el }, { title: "Waiting for your yes", lead: "Found, and not done, because the job is off. Do it here, or turn the job on." },
      rows({ el }, held.map((job) => {
        const n = job.waiting.length + job.more;
        const [first, ...rest] = job.waiting;
        return { mark: job.icon, tint: "sky", title: job.title, sub: `${first.title}${rest.length + job.more ? ` and ${plural(rest.length + job.more, "more", "more")}` : `. ${first.words}`}`, open: () => detail(job), end: n > 1 ? String(n) : null,
          action: n === 1 ? press(job.button, "secondary", () => doThese(job, job.waiting)) : press("See them", "secondary", async () => { detail(job); }) };
      }), { label: "Waiting for your yes" }));
  }

  const group = ([id, title, lead]) => {
    const mine = view.jobs.filter((job) => job.group === id);
    if (!mine.length) return null;
    return board({ el }, { title, lead }, rows({ el }, mine.map((job) => {
      const [level, words] = stands(job, Boolean(view.paused));
      return { mark: job.icon, tint: job.on && !job.stopped ? "mint" : "paper", title: job.title, sub: firstSentence(job.words), open: () => detail(job), level, words: level === "none" ? null : words, action: offerSwitch({ el }, job.on, `${job.title}, by itself`, (next) => turn(job, next)), data: { job: job.id } };
    }), { label: title }));
  };

  const didRow = (row) => ({ mark: nameOf(row.job)?.icon ?? "spark", title: row.title, sub: [row.jobTitle, row.said].filter(Boolean).join(". "), end: agoWords(row.at), ...(row.by === "autopilot" ? {} : { level: "none", words: "By hand" }), ...(row.shopId ? { open: () => openShop(row.shopId) } : {}) });

  function draw() {
    host.replaceChildren(el("div", { className: "cr-boards-stack" }, ...[
      top(), look(), yours(), ...GROUP_WORDS.map(group),
      view.did.length ? board({ el }, { title: "What it did", aside: "Kept for a year in History" }, rows({ el }, view.did.map(didRow), { label: "What it did", shown: 8 }))
        : noteTile({ el }, { mark: "spark", tint: "lilac", title: "Nothing done yet", words: "Everything it does shows here: what, when, and what came of it." }),
    ].filter(Boolean)));
  }

  /** One job in the side panel. Returns the line that says what went wrong. */
  function detail(job) {
    const said = trouble();
    const [, words] = stands(job, Boolean(view.paused));
    const part = (title, ...body) => el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: title }), ...body);
    const kids = [
      el("p", { className: "cr-report-words", textContent: [job.words, job.touches].filter(Boolean).join(" ") }),
      job.stopped ? el("p", { className: "cr-fix-said", textContent: stopWords(job.stopped) }) : job.lookError ? el("p", { className: "cr-fix-said", textContent: `It couldn’t look: ${job.lookError}` }) : null,
      el("div", { className: "cr-auto-switch" }, el("span", { className: "rp-label", textContent: "By itself" }), offerSwitch({ el }, job.on, `${job.title}, by itself`, (next) => turn(job, next))),
      job.number ? numberPart(job, said) : null,
      facts({ el }, [["Now", words], ["Looks", everyWords(job.every)], ["Last looked", job.lastLook ? agoWords(job.lastLook) : "Not yet"], ["Last did something", job.lastDid ? agoWords(job.lastDid) : "Not in two weeks"], job.changedAt ? ["Switched", `${agoWords(job.changedAt)} by ${job.changedBy}`] : null]),
      job.waiting.length ? part(`Waiting (${job.waiting.length + job.more})`, rows({ el }, job.waiting.map((item) => itemRow(job, item, said)), { label: "Waiting", shown: 6 })) : null,
      said,
      el("div", { className: "cr-card-actions" },
        job.stopped ? press("Start again", "primary", () => send("go-on", { id: job.id }, "It carries on at its next look.", said)) : job.waiting.length > 1 ? press(`Do all ${job.waiting.length}`, "primary", () => doThese(job, job.waiting, said)) : null,
        press("Look now", "secondary", async (b) => { b.textContent = "Looking…"; await send("look", { id: job.id }, "Looked just now.", said); b.textContent = "Look now"; })),
      ...recent(job, part),
    ];
    const node = openDrawer(job.title, null, [el("div", { className: "cr-write" }, ...kids.filter(Boolean))]);
    node.classList.add("cr-fix");
    panel = { id: job.id, node };
    return said;
  }
  function recent(job, part) {
    const mine = view.did.filter((row) => row.job === job.id);
    return mine.length ? [part("Lately", rows({ el }, mine.map((row) => ({ title: row.title, sub: row.said, end: agoWords(row.at) })), { label: "Lately", shown: 5 }))] : [];
  }
  function numberPart(job, said) {
    const { min, max, words, now } = job.number;
    const input = el("input", { className: "rp-input", type: "number", inputMode: "numeric", min: String(min), max: String(max), value: String(now), id: `auto-${job.id}`, required: true });
    const form = el("form", { className: "cr-auto-number" }, input, el("label", { htmlFor: input.id, textContent: words }), el("button", { type: "submit", className: "rp-btn rp-btn-secondary", textContent: "Save" }));
    form.addEventListener("submit", (event) => { event.preventDefault(); void send("choose", { id: job.id, number: Number(input.value) }, `Saved: ${input.value} ${words}.`, said); });
    return form;
  }
  return { open };
}
