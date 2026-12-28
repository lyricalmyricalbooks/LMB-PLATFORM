// Behind the scenes (control-room/README.md "Redesign four", step 3): eight tiles of 30 days, whether it is us or them, the next
// update and where it is, what to do when something goes wrong, then web addresses, backups, emails, repairs, the daily jobs, the
// emergency page and the history. Pure DOM through the `el` the page passes in; every button calls back into app.js.
import { ownerOf } from "../todo.js";
import { waitsFor } from "./addressWords.js";
import { blank, board, facts, nothing, pair, picks, rows } from "./rows.js";
import { chipOf, face, figureTile, split } from "./tiles.js";
import { icon } from "./todayUi.js";
import { PROTECTION_ROWS, protectionCount } from "./protectionUi.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const DAY = 86_400_000;
/** "1.2.146": a version without the build letters behind it. */
export const shortVersion = (version) => /^\d+(\.\d+)+/.exec(String(version ?? ""))?.[0] ?? String(version ?? "");
const dayWords = (iso) => new Date(iso).toLocaleDateString("en", { day: "numeric", month: "long" });
const clock = (iso) => new Date(iso).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
/** "2 minutes ago", "3 hours ago", "yesterday", "December 6". */
export function agoWords(iso, now = Date.now()) {
  if (!iso) return "";
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${plural(minutes, "minute")} ago`;
  if (minutes < 24 * 60) return `${plural(Math.floor(minutes / 60), "hour")} ago`;
  return minutes < 48 * 60 ? "yesterday" : dayWords(iso);
}
const press = (b, run) => { b.addEventListener("click", async () => { b.disabled = true; try { await run(); } finally { b.disabled = false; } }); return b; };
const outline = ({ el }, words, run, className = "") => press(el("button", { type: "button", className: `rp-btn cr-outline${className ? ` ${className}` : ""}`, textContent: words }), run);
const rowBtn = (tools, words, run, label) => { const b = outline(tools, words, run, "cr-row-btn"); if (label) b.setAttribute("aria-label", label); return b; };
const linkBtn = ({ el }, words, run) => press(el("button", { type: "button", className: "cr-link-btn", textContent: words }), run);
const away = ({ el }, href, words, className = "rp-btn cr-outline") => el("a", { className, href, target: "_blank", rel: "noopener", textContent: words });
/** A link to GitHub's own button. What was asked for here is taken back as it opens, so it never starts twice. */
const byHand = (tools, href, takeBack) => { const link = away(tools, href, "Start it on GitHub instead"); link.addEventListener("click", takeBack); return link; };
const para = ({ el }, words, className = "cr-run-words") => el("p", { className, textContent: words });

// ── Right now ──
const TILE_ICONS = { websites: "globe", checkout: "cart", emails: "mail", backups: "box", jobs: "clock", addresses: "link", errors: "chat", making: "spark" };
const TONES = { good: "Fine", warn: "Worth a look", bad: "Needs a look", none: "Not known" };
/** The eight tiles: a dot, thirty days as little bars, a name and how it is now. Each opens where it is looked after. */
export function renderRunBoard({ el, view }) {
  const title = (d) => `${dayWords(`${d.day}T12:00:00Z`)}: ${d.state === "bad" ? d.who ?? "trouble" : d.state === "good" ? "all fine" : "not looked at"}`;
  return el("ul", { className: "cr-run-board", ariaLabel: "How everything is running" }, ...view.strips.map((tile) => {
    const bad = tile.days.filter((d) => d.state === "bad");
    return el("li", { className: "cr-tile", dataset: { level: tile.level } },
      el("div", { className: "cr-run-top" }, icon(TILE_ICONS[tile.id] ?? "run", 24), el("span", { className: "cr-dot", dataset: { tone: tile.level }, ariaHidden: "true" })),
      el("span", { className: "cr-run-days", ariaHidden: "true" }, ...tile.days.map((d) => el("i", { dataset: { state: d.state }, title: title(d) }))),
      el("h2", {}, el("a", { href: `#${tile.go}`, textContent: tile.name })),
      el("p", {}, tile.words, el("span", { className: "rp-sr-only", textContent: `. ${TONES[tile.level]}. ${bad.length ? `Trouble on ${bad.map(title).join("; ")}` : tile.days.some((d) => d.state === "good") ? "No trouble in the last 30 days" : ""}` })));
  }));
}

const NEIGHBOUR = {
  stripe: { mark: "card", does: "Card payments and bills", area: "Checkout", tell: "Card payments may be slow or fail. The trouble is at Stripe" },
  google: { mark: "globe", does: "Websites, sign-in, email and backups", area: "Shops’ websites", tell: "Some shops may be slow or not open. The trouble is at Google" },
  github: { mark: "up", does: "Updates to shops" }, // no shop notices, so there is nothing to tell
};
const HOW = { good: "Fine", warn: "Trouble", bad: "Big trouble", none: "Couldn’t be read" };
const sinceWords = (iso, now) => (!iso ? "" : new Date(iso).toDateString() === new Date(now).toDateString() ? `, since ${clock(iso)}` : `, since ${dayWords(iso)}`);
/** "Is it us, or them?": what Stripe, Google and GitHub say about themselves (neighbours.js). `onTell({ title, area })` starts a note to shops. */
export function renderNeighbours({ el, view, onTell, now = Date.now() }) {
  const tools = { el };
  const trouble = view.services.filter((s) => ["warn", "bad"].includes(s.level));
  const tellable = trouble.filter((s) => NEIGHBOUR[s.id]?.tell);
  const allFine = view.services.every((s) => s.level === "good");
  const tell = tellable.map((s, i) => press(el("button", { type: "button", className: `rp-btn ${i ? "cr-outline" : "rp-btn-primary"}`, textContent: `Tell shops about ${s.name}` }), () => onTell(NEIGHBOUR[s.id].tell, NEIGHBOUR[s.id].area)));
  return board(tools, { title: "Is it us, or them?", aside: `Checked ${agoWords(view.checkedAt, now)}`, className: "cr-neighbours" },
    rows(tools, view.services.map((s) => ({
      mark: NEIGHBOUR[s.id]?.mark ?? "globe", tint: trouble.includes(s) ? "apricot" : "paper", title: s.name,
      sub: trouble.includes(s) ? `${s.says || "They say something is wrong"}${sinceWords(s.since, now)}` : NEIGHBOUR[s.id]?.does, level: s.level, words: HOW[s.level] ?? HOW.none,
    })), { label: "Companies Colophon stands on" }),
    allFine ? para(tools, "All three are fine. If something is wrong now, it’s on our side.", "cr-run-note") : null,
    trouble.length ? el("div", { className: "cr-run-actions" }, ...tell, ...trouble.map((s) => away(tools, s.page, `See ${s.name}’s page`))) : null);
}

const STEP = { done: "Done", now: "On its way", next: "Not yet", bad: "Stopped" };
/** The four steps an update takes, and which are behind it. */
export function updateSteps(view) {
  const on = view.fresh ? view.sending : null;
  const passed = Boolean(view.test?.passed);
  return [
    ["Built", "done"],
    [view.testShops ? `On your ${view.testShops} test ${view.testShops === 1 ? "shop" : "shops"}` : "On the test shops", view.test?.error ? "bad" : "done"],
    [passed ? "Test purchase passed" : "Test purchase", passed ? "done" : view.test?.error ? "next" : "now"],
    ["All shops", !view.fresh ? "done" : on?.state === "started" ? "now" : on?.state === "failed" ? "bad" : "next"],
  ];
}

/** The lines of what's in an update: the first two, the rest behind "and N more". */
function whatsNew({ el, notes }) {
  if (!notes.length) return [];
  const say = (list) => list.map((n) => `${n.title.replace(/[.\s]+$/, "")}.`).join(" ");
  if (notes.length < 4) return [para({ el }, say(notes))];
  const all = el("ul", { className: "cr-new-list", hidden: true }, ...notes.map((n) => el("li", { textContent: n.title })));
  const line = para({ el }, `${say(notes.slice(0, 2))} `);
  const more = el("button", { type: "button", className: "cr-inline-btn", textContent: `And ${notes.length - 2} more` });
  more.addEventListener("click", () => { all.hidden = false; line.remove(); });
  line.append(more);
  return [line, all];
}

/**
 * The next update for the shops: what's in it, the steps it has taken, and the one button for where it is now.
 * `runs` is where the update runs live, for a look when one stopped.
 */
export function renderNextUpdate({ el, view, runs, onSend, onCancel, now = Date.now() }) {
  const tools = { el };
  if (!view.test) return board(tools, { title: "Next update for your shops" }, nothing(tools, "Nothing on the test shops yet", "The next update lands there first. Then you can send it on from here."));
  const steps = el("ol", { className: "cr-update-steps" }, ...updateSteps(view).map(([words, state]) => el("li", { dataset: { state } },
    el("span", { className: "cr-step-mark", ariaHidden: "true" }, state === "done" ? icon("check", 16) : state === "bad" ? icon("x", 16) : null), words, el("span", { className: "rp-sr-only", textContent: `: ${STEP[state]}` }))));
  if (!view.fresh) {
    const back = view.sending?.back && view.sending.state !== "done" ? view.sending : null;
    return board(tools, { title: back ? "Going back one update" : view.behind ? "Your test shops are on an earlier version" : "Every shop has the newest update", lead: back ? null : view.behind ? `They have ${shortVersion(view.test.version)}, and your shops have ${shortVersion(view.live.version)}. The next change brings them forward again.` : `Version ${shortVersion(view.live.version)}, since ${dayWords(view.live.at)}. The next one shows here once it’s on your test shops.` },
      ...(back ? sendingWords({ el, sending: back, runs, onCancel, now, paused: Boolean(view.paused) }) : [steps]));
  }
  const on = view.sending;
  const busy = on && ["waiting", "started"].includes(on.state);
  const send = el("button", { type: "button", className: "rp-btn rp-btn-primary", textContent: ["failed", "lost", "unsure"].includes(on?.state) ? "Send it again" : "Send to all shops" });
  press(send, onSend);
  return board(tools, { title: "Next update for your shops" },
    ...(view.notesKnown ? whatsNew({ el, notes: view.notes }) : [para(tools, `Version ${shortVersion(view.test.version)}, on your test shops since ${dayWords(view.test.at)}.`)]),
    steps,
    ...(on && on.state !== "done" ? sendingWords({ el, sending: on, runs, onCancel, now, paused: Boolean(view.paused) }) : []),
    busy ? null : view.canSend ? null : para(tools, `${view.why}${view.paused ? " Resume them on the Updates tab." : ""}`, "cr-run-note"),
    busy ? null : el("div", { className: "cr-run-actions" }, view.canSend ? send : null, el("a", { className: "rp-btn cr-outline", href: "#test-lab", textContent: "Try it on a test shop" })));
}

/** Where a sent update is now, in one or two sentences, with what can be done about it. */
function sendingWords({ el, sending: on, runs, onCancel, now, paused = false }) {
  const tools = { el };
  if (on.state === "waiting") return [
    para(tools, `Asked for ${agoWords(on.at, now)}. ${paused ? "It waits until updates are on again." : `${on.back ? "Going back" : "It"} starts by itself the next time GitHub looks, a few times a day. In a hurry? Start it there instead, with ${on.version} in the box.`}`, "cr-run-note"),
    el("div", { className: "cr-run-actions" }, outline(tools, "Take it back", () => onCancel(on)), paused ? null : byHand(tools, runs, () => onCancel(on, { byHand: true }))),
  ];
  if (on.state === "started") return [para(tools, `Started at ${clock(on.startedAt ?? on.at)}. Your test shops get it once more and must pass, then every shop does. Nothing for you to do.`, "cr-run-note"), el("div", { className: "cr-run-actions" }, away(tools, runs, "Watch it"))];
  if (on.state === "failed") return [
    para(tools, on.untouched ? "It stopped on your test shops, so no real shop was touched." : "It stopped part-way. The shops it couldn’t finish went back to the version before by themselves.", "cr-run-note"),
    el("div", { className: "cr-run-actions" }, away(tools, runs, "See what happened")),
  ];
  if (on.state === "unsure") return [para(tools, "GitHub didn’t say whether it started. Look there first, and send it again only if nothing is running.", "cr-run-note"), el("div", { className: "cr-run-actions" }, away(tools, runs, "Look on GitHub"))];
  if (on.state === "lost") return [para(tools, `Sent ${agoWords(on.startedAt ?? on.at, now)}, and it hasn’t reported back. Look at it before you send it again.`, "cr-run-note"), el("div", { className: "cr-run-actions" }, away(tools, runs, "See what happened"))];
  return [];
}

/** How long ago in whole days: "today", "for a day", "for 3 days". */
const forDays = (iso, now) => { const days = Math.floor((now - Date.parse(iso)) / DAY); return days < 1 ? "since today" : days === 1 ? "for a day" : `for ${days} days`; };
/** The next update in one dark tile: where it is in two words, and its one button. The Updates tab has the whole story. */
export function renderUpdateTile({ el, view, onSend, now = Date.now() }) {
  const see = (words = "See the update") => el("a", { className: "rp-btn rp-btn-primary", href: "#updates", textContent: words });
  const tile = (figure, words, ...buttons) => el("section", { className: "cr-tile cr-update-tile" }, el("h2", { textContent: "Next update for your shops" }), el("p", { className: "cr-update-figure", textContent: figure }), el("p", { textContent: words }), el("div", { className: "cr-run-actions" }, ...buttons));
  if (!view.test) return tile("Nothing yet", "Each one lands on your test shops first. Then you send it on from here.", see("See updates"));
  const on = view.sending && view.sending.state !== "done" ? view.sending : null;
  if (on?.state === "waiting") return tile("Asked for", on.back ? "Every shop goes back one update. It starts by itself in a while." : "It starts by itself in a while.", see());
  if (on?.state === "started") return tile("On its way", "Your test shops get it once more and must pass, then every shop does.", see("Follow it"));
  if (on) return tile("Needs a look", on.state === "failed" ? on.untouched ? "It stopped on your test shops. No real shop was touched." : "It stopped part-way." : "It hasn’t said how it went.", see("See what happened"));
  if (!view.fresh) return view.behind ? tile("Nothing waiting", "Your test shops are on an earlier version than your shops.", see("See updates")) : tile("All up to date", `Every shop has version ${shortVersion(view.live?.version ?? view.test.version)}.`, see("See updates"));
  const wait = `On your test shops ${forDays(view.test.at, now)}.`;
  if (!view.canSend) return tile(view.paused ? "Paused" : "Not ready yet", `${wait} ${view.why ?? ""}`.trim(), see());
  const send = press(el("button", { type: "button", className: "rp-btn rp-btn-primary", textContent: "Send to all shops" }), onSend);
  return tile("Ready to send", `${wait}${view.test.passed ? " The test purchase passed." : ""}`, send, el("a", { className: "cr-link-btn", href: "#updates", textContent: "What’s in it" }));
}

/** The two calm ways out of a bad day. */
export function renderIfWrong({ el, view, onBack, onNote }) {
  const tools = { el };
  return board(tools, { title: "If something goes wrong", lead: "Each one asks you yes or no first." },
    el("div", { className: "cr-run-stack" },
      view?.canGoBack ? outline(tools, "Take every shop back one update", onBack) : null,
      outline(tools, "Tell shops about a problem", onNote),
      el("a", { className: "rp-btn cr-outline", href: "#runbook", textContent: "Everything for a bad day" })));
}

/** Quiet things that can wait: one line each, only the ones with something in them. */
export function renderWatch({ el, protection, repairs = 0, addresses = null, onOpen }) {
  const pipes = addresses?.externalPipes ?? {};
  const go = (hash) => () => { window.location.hash = hash; };
  const list = [
    ...PROTECTION_ROWS.map((row) => ({ n: protectionCount(protection, row.key), mark: { olderTerms: "file", sellerMissing: "people", products: "tag", problems: "alert" }[row.key], title: row.words, sub: row.why, open: () => onOpen(row.key), level: row.key === "problems" ? "bad" : "warn" })),
    { n: repairs, mark: "tool", title: "Things to repair", sub: "A daily check found them and couldn’t fix them alone", open: go("#repairs"), level: "warn" },
    { n: pipes.payoutsPaused ?? 0, mark: "pause", title: "Payouts on hold", sub: "The card company has stopped paying these shops out", open: go("#shops"), level: "bad" },
    { n: pipes.switchingProviders ?? 0, mark: "card", title: "Changing card company", sub: "Shops part-way through moving to Stripe", open: go("#shops"), level: "warn" },
    { n: pipes.expiringDomains ?? 0, mark: "globe", title: "Web addresses about to run out", sub: "In the next 30 days", open: go("#domains-watch"), level: "warn" },
  ].filter((row) => row.n > 0);
  return board({ el }, { title: "Worth keeping an eye on" },
    list.length ? rows({ el }, list.map(({ n, level, ...row }) => ({ ...row, tint: level === "bad" ? "alert" : "apricot", end: String(n) })), { label: "Worth keeping an eye on" }) : nothing({ el }, "Nothing right now"));
}

// ── The shop helper ──
const MODEL = [[/deepseek/i, "DeepSeek"], [/gemini/i, "Gemini"]];
export const modelName = (model) => MODEL.find(([is]) => is.test(model))?.[1] ?? String(model).split("/").at(-1);
/** A share of a whole in plain figures: "1.4%", "none", "under 0.1%". */
export function shareWords(n, of) {
  if (!n || !of) return "none";
  const pct = (n / of) * 100;
  return pct < 0.1 ? "under 0.1%" : `${pct < 10 ? Number(pct.toFixed(1)) : Math.round(pct)}%`;
}
/** Average answer time in plain figures: "420 ms", "1.2 s", or "" when nothing answered. */
export function latencyWords(totalMs, calls) {
  if (!calls || calls <= 0 || !Number.isFinite(totalMs) || totalMs < 0) return "";
  const avg = Math.round(totalMs / calls);
  return avg < 1000 ? `${avg} ms` : `${(avg / 1000).toFixed(1)} s`;
}
/** Money saved on repeated text, from millionths of a US dollar: "$0.12", "under $0.01", or "". */
export function savedWords(micros) {
  if (!Number.isFinite(micros) || micros <= 0) return "";
  const dollars = micros / 1_000_000;
  return dollars < 0.01 ? "under $0.01" : `$${dollars.toFixed(2)}`;
}
const missWords = (m) => [`Asked: ${m.asked}`, m.said ? `It said: ${m.said}` : "", m.want ? `Should have: ${m.want}` : ""].filter(Boolean).join("\n");
/** This month's answers and how many failed, how each AI did on the test and in use, and the wrong answers waiting to be added to it. */
export function renderHelper({ el, view, onCopy, onDone }) {
  const tools = { el };
  const calls = view?.calls ?? 0;
  const failed = view?.failed ?? 0;
  const seconds = view?.seconds ?? 0;
  const tried = calls + failed;
  const share = tried ? failed / tried : 0;
  const open = view?.open ?? [];
  const byModel = view?.byModel && typeof view.byModel === "object" ? view.byModel : {};
  const circuit = view?.circuit && typeof view.circuit === "object" ? view.circuit : null;
  const savedTotal = savedWords(view?.savedMicros);
  const summarySub = [
    seconds ? `${plural(seconds, "change")} asked of both AIs before the owner saw it` : "Nobody has needed a second opinion",
    savedTotal ? `Saved ${savedTotal} on repeated text` : "",
  ].filter(Boolean).join(" · ");
  const listed = Array.isArray(view?.models) ? view.models : [];
  const seen = new Set(listed.map((m) => m.model));
  const extra = Object.keys(byModel).filter((name) => !seen.has(name)).map((model) => ({ model, proven: false }));
  const models = [...listed, ...extra];
  return board(tools, { title: "Shop helper", aside: "This month, every shop" }, rows(tools, [
    { mark: "chat", tint: share >= 0.1 ? "apricot" : "mint", title: tried ? plural(calls, "answer").replace(/^\d+/, (n) => Number(n).toLocaleString("en")) : "No answers yet", sub: summarySub, level: !tried ? "none" : share >= 0.1 ? "bad" : share >= 0.03 ? "warn" : "good", words: tried ? `Failed: ${shareWords(failed, tried)}` : "Quiet" },
    ...models.map((m) => {
      const stats = byModel[m.model] ?? null;
      const mCalls = stats?.calls ?? 0;
      const mFailed = stats?.failed ?? 0;
      const mTried = mCalls + mFailed;
      const avg = latencyWords(stats?.totalMs, mCalls);
      const mSaved = savedWords(stats?.savedMicros);
      const isResting = Boolean(circuit?.resting && circuit.model === m.model);
      const restDate = isResting && circuit.restUntil ? new Date(circuit.restUntil) : null;
      const restNote = isResting ? (restDate && !Number.isNaN(restDate.getTime()) ? `Resting until ${clock(restDate)}` : "Resting") : "";
      const subParts = [
        m.of ? `${m.right} of ${m.of} right on the test, ${dayWords(`${m.on}T12:00:00Z`)}` : "Not tested yet",
        ...(mTried > 0 ? [
          plural(mCalls, "call").replace(/^\d+/, (n) => Number(n).toLocaleString("en")),
          `Failed: ${shareWords(mFailed, mTried)}`,
          avg ? `avg ${avg}` : "",
          mSaved ? `saved ${mSaved}` : "",
        ] : []),
        restNote,
      ].filter(Boolean);
      return {
        mark: "spark",
        tint: isResting ? "apricot" : m.proven ? "lilac" : "apricot",
        title: modelName(m.model),
        sub: subParts.join(" · "),
        level: isResting ? "warn" : m.proven ? "good" : "warn",
        words: m.proven ? "Answers and changes" : "Answers only",
        tag: isResting ? chipOf(tools, "Resting", "apricot") : null,
      };
    }),
    open.length ? {
      mark: "pencil", tint: "apricot", title: plural(open.length, "wrong answer"), sub: "Owners told us. Add each one to the test, then tick it off.", level: "warn", words: "To add",
      more: [rows(tools, open.map((m) => ({ title: m.asked, sub: [m.said && `It said: ${m.said}`, m.want && `Should have: ${m.want}`].filter(Boolean).join(" · ") || null, action: rowBtn(tools, "Done", () => onDone(m), `Done: ${m.asked}`) })), { label: "Wrong answers", shown: 10 }),
        linkBtn(tools, open.length === 1 ? "Copy it" : `Copy all ${open.length}`, () => onCopy(open.map(missWords).join("\n\n"), open.length))],
    } : { mark: "check", tint: "mint", title: "Wrong answers", sub: "What owners mark “Not right?” in the chat shows here", level: "good", words: "None waiting" },
  ], { label: "Shop helper" }));
}

// ── Updates ──
/** Which version each shop has, as bars, the newest first. */
export function renderVersions({ el, fleet, onPick }) {
  const versions = [...(fleet.versions ?? [])].sort((a, b) => (a.version === "none") - (b.version === "none") || String(b.version).localeCompare(String(a.version), "en", { numeric: true }));
  if (!versions.length) return board({ el }, { title: "Which version shops have" }, nothing({ el }, "No open shops yet"));
  return board({ el }, { title: "Which version shops have", lead: versions.length === 1 && versions[0].version === "none" ? "Each shop’s version shows from its next update on." : fleet.laggingCount ? `${plural(fleet.laggingCount, "shop is", "shops are")} behind the newest one.` : "Every shop has the same one." },
    el("ul", { className: "cr-versions" }, ...versions.map((v) => {
      const open = el("button", { type: "button", className: "cr-row-open", textContent: v.version === "none" ? "Not known yet" : shortVersion(v.version), ariaLabel: `${v.version === "none" ? "Version not known yet" : `Version ${shortVersion(v.version)}`}: show its shops` });
      open.addEventListener("click", () => onPick(v.version));
      return el("li", {}, el("h3", {}, open), el("span", { className: "cr-meter", ariaHidden: "true" }, el("i", { style: `width: ${Math.max(2, v.pct)}%` })), el("p", { textContent: plural(v.count, "shop") }));
    })));
}

const CHECKS = { pages: "website", website: "website", checkout: "checkout", api: "admin", admin: "admin", stockroom: "stockroom", backup: "backup", certificate: "secure address" };
/** Whether updates may go out at all, when they wait by themselves, and the switch. */
export function renderUpdateRules({ el, emergency, fleet, nameOf, onPause, onResume }) {
  const tools = { el };
  const paused = emergency.releasesPaused;
  const win = emergency.releaseWindow ?? fleet?.window ?? {};
  const rings = fleet?.ringCounts ?? {};
  const review = paused?.automatic ? paused.review : null;
  const flip = paused ? press(el("button", { type: "button", className: "rp-btn rp-btn-primary", textContent: "Resume updates" }), onResume) : outline(tools, "Pause updates", onPause);
  return board(tools, { title: paused ? "Updates are paused" : "Updates are on", tint: paused ? "warn" : null },
    para(tools, paused ? (paused.automatic ? `They stopped by themselves ${agoWords(paused.at)}: shops failed their checks right after ${shortVersion(paused.version)} went out.` : `${paused.by ?? "Someone"} paused them ${agoWords(paused.at)}. Nothing goes out until you resume.`)
      : win.closedNow ? `It’s ${win.reason}, so it’s better to wait until ${dayWords(win.next)}. A fix that can’t wait can still go.` : `Good to send now${win.next ? `. The next quiet stretch starts ${dayWords(win.next)}` : ""}.`),
    review?.shops?.length ? rows(tools, review.shops.map((shop) => {
      const bad = shop.checks.filter((c) => c.status === "failing");
      const waiting = shop.checks.filter((c) => c.status === "unknown");
      const say = (list) => list.map((c) => CHECKS[c.name] ?? c.name).join(" and ");
      return { title: nameOf(shop.shopId), sub: shop.checkedAt ? `Last looked at ${agoWords(shop.checkedAt)}` : "Not looked at since", level: bad.length ? "bad" : waiting.length ? "warn" : "good", words: bad.length ? `Its ${say(bad)} still fails` : waiting.length ? `Its ${say(waiting)} needs a fresh check` : "Fine again" };
    }), { label: "Shops that failed" }) : null,
    review && review.total > review.shops.length ? para(tools, `And ${review.total - review.shops.length} more.`, "cr-foot-note") : null,
    el("dl", { className: "cr-row-facts" },
      el("dt", { textContent: "First to get it" }), el("dd", { textContent: `${plural(rings.test ?? 0, "test shop")}${rings.canary ? `, then ${plural(rings.canary, "early shop")}` : ""}` }),
      ...(rings.pinned ? [el("dt", { textContent: "Held back on purpose" }), el("dd", { textContent: plural(rings.pinned, "shop") })] : [])),
    el("div", { className: "cr-run-actions" }, flip));
}

/** Every update that went out, newest first, with what was new in it. */
export function renderPastUpdates({ el, runs, nameOf }) {
  if (!runs.length) return board({ el }, { title: "Past updates" }, nothing({ el }, "None yet"));
  return board({ el }, { title: "Past updates" }, rows({ el }, runs.map((run, i) => {
    const older = new Set((runs.slice(i + 1).find((r) => r.notes?.length)?.notes ?? []).map((n) => n.id));
    const fresh = (run.notes ?? []).filter((n) => !older.has(n.id));
    const failed = run.projects.flatMap((p) => p.pagesFailed ?? []);
    const real = run.projects.length > 1;
    return {
      mark: run.ok ? "check" : "x", tint: run.ok ? (real ? "mint" : "sky") : "alert", title: `Version ${shortVersion(run.version)}`,
      sub: [dayWords(run.startedAt), fresh.length ? fresh.slice(0, 2).map((n) => n.title).join(", ") : ""].filter(Boolean).join(": "),
      level: run.ok ? "good" : "bad", words: !run.ok ? "Stopped" : real ? "Every shop has had it" : "On the test shops",
      more: [
        run.error ? para({ el }, run.error) : null,
        fresh.length ? el("ul", { className: "cr-new-list" }, ...fresh.map((n) => el("li", { textContent: n.title }))) : null,
        failed.length ? para({ el }, `Couldn’t finish ${failed.map((f) => nameOf(f.shopId)).join(", ")}.`) : null,
        facts({ el }, [["Started", `${dayWords(run.startedAt)}, ${clock(run.startedAt)}`], run.finishedAt ? ["Finished", `${dayWords(run.finishedAt)}, ${clock(run.finishedAt)}`] : null, ["Full version", String(run.version ?? "")]]),
      ].filter(Boolean),
    };
  }), { label: "Past updates", shown: 8 }));
}

// ── What runs by itself ──
/** Each job in a few plain words. A job with none here still shows, with the server's own. */
export const JOB_NAMES = Object.freeze({
  "health-checks": "Look at every shop", "shop-maker": "Make new shops", "web-addresses": "Check web addresses", "nightly-backups": "Copy every shop",
  "bot-check": "Watch for robots flooding a shop", "keep-times": "Clear out old records", "self-checks": "Test every open shop", closing: "Close shops on their date",
  "terms-notice": "Tell shops the terms changed", "every-app": "Move shops off old plans", "dropped-apps": "Close what an old plan dropped", "drift-watch": "Spot shops that went quiet",
  "setup-clock": "Nudge shops that stopped setting up", "trial-tips": "Send tips during the free trial", "shop-checkup": "Send the monthly check-up", "connection-check": "Check connected accounts",
  bookkeeping: "Send sales to bookkeeping", "usage-meters": "Count what each shop used", "running-costs": "Bill last month’s running costs", "bank-feed": "Bill bank connections", texts: "Bill text reminders",
  helper: "Bill the shop helper", "income-record": "Write down the day’s income", "app-alerts": "Tell connected apps the news", "chitchats-tracking": "Fetch Chit Chats tracking numbers", ads: "Look after shops’ ads", connectors: "Keep connected apps in step", "mailchimp-sync": "Keep Mailchimp lists matching",
  "press-messages": "Put up and take down notes to shops", letters: "Send the messages you just approved", "chitchats-note": "Email you about late Chit Chats parcels", "switch-note": "Email you about stuck card changes", "weekly-summary": "Email you the week in short",
  "paid-no-order": "Look for cards charged with no order", "starter-scores": "Test how fast the starters are", "search-watch": "See what Google sees", "phone-speed": "Time shops on a phone", "morning-look": "Look over every shop at six", "shop-pages": "Redraw changed shop pages for Google", "banned-scan": "Look for things that can’t be sold", autopilot: "Do what’s switched on in Autopilot", "morning-note": "Email you what the day needs",
  "deletion-note": "Email you what’s about to be deleted", "restore-drill": "Open a backup to prove it works",
});
const JOB_ICONS = [[/address/, "globe"], [/backup|keep-times|deletion|restore/, "box"], [/bot|banned|self-checks|health|watch|look|checkup/, "search"], [/chitchats/, "truck"], [/speed|scores/, "run"], [/mailchimp|note|summary|messages|terms|tips|setup-clock/, "mail"], [/paid|cost|usage|bank|book|income|texts|helper|switch/, "card"], [/app|connect/, "link"], [/shop|closing/, "shops"]];
const jobIcon = (name) => JOB_ICONS.find(([is]) => is.test(name))?.[1] ?? "clock";
const JOB_TINT = { good: "mint", bad: "alert", warn: "apricot", none: "paper" };
const everyWords = (minutes) => (minutes < 60 ? `Every ${minutes} minutes` : minutes < 1440 ? (minutes === 60 ? "Every hour" : `Every ${minutes / 60} hours`) : minutes < 7 * 1440 ? "Every day" : minutes < 28 * 1440 ? "Every week" : "Every month");
const JOB_WAITS = { switch: ["none", "Switched off"], you: ["none", "Paused by you"], email: ["warn", "Waiting for email"] };
const jobState = (job) => JOB_WAITS[job.waitsOn] ?? (job.late ? ["bad", "Late"] : job.never ? ["none", "Hasn’t run yet"] : job.lastRun?.ok ? ["good", "On time"] : ["bad", "Didn’t work"]);
const plainShop = (words) => String(words).replace(/\bpress(es)?\b/gi, (word, more) => `${word[0] === "P" ? "S" : "s"}hop${more ? "s" : ""}`);

/** The daily jobs: the ones to look at first, then by how often they run. */
export function renderAutomatic({ el, jobs, slo = null, onRun, onPause = null }) {
  const groups = [["Needs a look", (j) => jobState(j)[0] === "bad"], ["Paused by you", (j) => j.waitsOn === "you"], ["Waiting for email", (j) => j.waitsOn === "email"], ["All day long", (j) => j.every < 1440], ["Every day", (j) => j.every < 7 * 1440], ["Every week or month", () => true]];
  const left = [...jobs];
  const n = { good: 0, bad: 0, warn: 0, none: 0 };
  for (const job of jobs) n[jobState(job)[0]] += 1;
  const total = jobs.length ? figureTile({ el }, { title: n.bad ? "Needs a look" : "Running by itself", figure: `${n.good} of ${jobs.length}`, lead: n.bad ? `jobs ran on time. ${plural(n.bad, "one")} didn’t.`.replace(/(\d+) ones/, "$1") : "jobs ran on time.", tint: n.bad ? "apricot" : "mint" },
    split({ el }, [{ words: `${n.good} on time`, n: n.good, tint: "ink" }, { words: `${n.bad} late or stopped`, n: n.bad, tint: "alert" }, { words: `${n.warn} waiting for email`, n: n.warn, tint: "sky" }, { words: `${n.none} not running yet`, n: n.none, tint: "paper" }], "How the jobs are doing")) : null;
  const tiles = groups.map(([title, mine]) => {
    const list = left.filter(mine);
    for (const job of list) left.splice(left.indexOf(job), 1);
    if (!list.length) return null;
    return board({ el }, { title, aside: title === "Needs a look" ? null : plural(list.length, "job"), lead: title === "Waiting for email" ? "They ran, but had an email to send and Colophon’s email isn’t switched on yet. It’s on the Launch list." : null }, rows({ el }, list.map((job) => {
      const [level, words] = jobState(job);
      const name = JOB_NAMES[job.name] ?? plainShop(job.words);
      return {
        mark: jobIcon(job.name), tint: JOB_TINT[level], title: name, sub: [everyWords(job.every), job.lastRun ? `last ${agoWords(job.lastRun.startedAt)}` : ""].filter(Boolean).join(", "), level, words,
        more: [
          para({ el }, `${plainShop(job.words)}.`),
          job.waitsOn === "switch" ? para({ el }, "It starts by itself once what it needs is switched on. Until then nothing calls it.") : null,
          !job.waitsOn && job.lastRun && !job.lastRun.ok ? para({ el }, `What it said: ${job.lastRun.error ?? "nothing"}${job.lastSuccessAt ? `. It last worked ${agoWords(job.lastSuccessAt)}.` : ""}`) : null,
          job.waitsOn === "you" ? para({ el }, `Paused ${agoWords(job.pausedAt)}${job.pausedBy ? ` by ${job.pausedBy}` : ""}. Nothing runs it until you start it again.`) : null,
          job.canRun || (job.canPause && onPause) ? el("div", { className: "cr-run-actions" }, job.canRun ? outline({ el }, "Run it now", () => onRun(job, name)) : null,
            job.canPause && onPause ? outline({ el }, job.waitsOn === "you" ? "Start it again" : "Pause it", () => onPause(job, name)) : null) : null,
        ].filter(Boolean),
      };
    }), { label: title, shown: list.length > 7 ? 6 : 0 }));
  }).filter(Boolean);
  return [total, ...tiles, slo ? speedTile({ el, slo }) : null].filter(Boolean);
}
function speedTile({ el, slo }) {
  const busiest = (slo.routes ?? []).slice(0, 10);
  const window = slo.windowMinutes === 60 ? "hour" : `${slo.windowMinutes} minutes`;
  if (!slo.total) return board({ el }, { title: "Colophon’s own server" }, nothing({ el }, "Nobody has visited in the last hour", "Its speed shows here with the next visit."));
  return board({ el }, { title: "Colophon’s own server", lead: `The last ${window}.` },
    facts({ el }, [["Answered without trouble", `${slo.availabilityPct}%`], ["Most answers within", slo.p95Ms < 1000 ? `${slo.p95Ms} thousandths of a second` : `${(slo.p95Ms / 1000).toFixed(1)} seconds`], ["Visits", slo.total.toLocaleString("en")], ["Went wrong", String(slo.errors5xx)]]),
    busiest.length ? el("details", { className: "cr-row-fold cr-fold-plain" }, el("summary", { textContent: "The busiest parts" }), facts({ el }, busiest.map((r) => [r.route, `${plural(r.count, "visit")}, ${r.p95Ms} ms${r.errors5xx ? `, ${r.errors5xx} went wrong` : ""}`]))) : null);
}

// ── Web addresses ──
const ADDRESS = { live: ["good", "Opens"], securing: ["none", "Almost ready"], connecting: ["warn", "Waiting on the shop’s settings"], down: ["bad", "Doesn’t open"] };
const stuckWords = (d) => `Not open after ${plural(d.stuckDays, "day")}`;
const addressState = (d) => (d.stuckDays && d.state !== "live" && d.state !== "down" ? ["warn", stuckWords(d)] : d.state === "live" && d.expiringSoon ? ["warn", d.daysUntilExpiry > 0 ? `Runs out in ${plural(d.daysUntilExpiry, "day")}` : "Has run out"] : ADDRESS[d.state] ?? ADDRESS.connecting);
/** How one address is right now and who can change it, after a look at it. */
export function addressSaid(d) {
  if (!d) return "The shop no longer uses this address.";
  if (d.state === "live") return d.expiringSoon ? "It opens, but it runs out soon. The shop’s owner renews it where they bought it." : "It opens.";
  if (d.needs && waitsFor(d.needs, d.seller)) return waitsFor(d.needs, d.seller);
  if (d.state === "securing") return "Almost there. The last part finishes by itself, usually within the hour.";
  if (d.state === "down") return "It still doesn’t open. The shop’s owner has to point it back at the shop, where they bought it.";
  return "It isn’t pointing at the shop yet. The shop’s owner does that where they bought it.";
}
/** Every shop's own web address, the ones in trouble first. `onCheck(address)` answers what it found. */
export function renderAddresses({ el, data, siteOf, onCheck, onOpen }) {
  if (!data.domains.length) return [blank({ el }, { art: "signpost", tint: "sky", title: "No shop uses its own web address yet", words: "Each one shows here from the day a shop connects it. Until then shops open on their free address." })];
  const trouble = data.domains.filter((d) => ["bad", "warn"].includes(addressState(d)[0]));
  const stuck = data.domains.filter((d) => d.stuckDays);
  const host = el("div");
  const draw = (picked) => {
    const list = picked === "look" ? trouble : picked === "stuck" ? stuck : data.domains;
    host.replaceChildren(rows({ el }, list.map((d) => {
      const [level, words] = addressState(d);
      const said = para({ el }, "", "cr-row-said");
      if (d.stuckDays) said.textContent = waitsFor(d.needs, d.seller);
      said.setAttribute("role", "status");
      const check = rowBtn({ el }, "Check it", async () => { said.textContent = "Looking…"; said.textContent = await onCheck(d); }, `Check ${d.domain}`);
      return { shop: { name: d.pressName, website: siteOf(d.shopId) }, title: d.domain, open: () => onOpen(d.shopId), sub: [d.pressName, d.expiresAt && !d.expiringSoon ? `paid until ${new Date(d.expiresAt).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}` : "", d.remindedAt ? `emailed ${agoWords(d.remindedAt)}` : ""].filter(Boolean).join(", "), level, words, action: check, below: said };
    }), { label: "Web addresses", shown: 20 }));
  };
  draw("all");
  const filters = [{ id: "all", words: "All", n: data.domains.length }, { id: "look", words: "Needs a look", n: trouble.length }, { id: "stuck", words: "Unfinished", n: stuck.length }]
    .filter((f, i, all) => !i || (f.n && f.n < data.domains.length && f.n !== all[i - 1].n));
  return [filters.length > 1 ? picks({ el }, filters, "all", draw, "Which addresses") : null, board({ el }, {}, host)].filter(Boolean);
}
/** The line under the title. */
export function addressLine({ counts }) {
  if (!counts.total) return "Every shop’s own web address, and whether it opens.";
  if (counts.down) return `${plural(counts.down, "web address doesn’t", "web addresses don’t")} open right now.`;
  if (counts.expiringSoon) return `${plural(counts.expiringSoon, "web address runs", "web addresses run")} out within 30 days.`;
  if (counts.stuck) return `${plural(counts.stuck, "web address was", "web addresses were")} started over a day ago and ${counts.stuck === 1 ? "isn’t" : "aren’t"} open yet.`;
  return counts.pending ? `${plural(counts.pending, "web address is", "web addresses are")} still being connected.` : `All ${counts.total} open right now.`;
}

// ── Backups ──
const copyWords = (shop) => (shop.backupOk ? ["good", `Copied ${agoWords(shop.backupAt)}`] : shop.copies?.some((c) => c.at) || shop.backupAt ? ["bad", "The last copy is old"] : ["bad", "No copy yet"]);
const RECORDS = { books: "products", authors: "authors", orders: "orders", reviews: "reviews", settings: "settings", ledger: "money entries", catalog: "products" };
/** One pass a month is enough (services/health/restoreDrill.js counts by Toronto's months). */
export const drillDone = (last, now = new Date()) => {
  const month = (at) => new Date(at).toLocaleDateString("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit" });
  return last?.ok === true && month(last.at) === month(now);
};
/** The copies: the proof that one opens, then each shop with what was copied and when. */
export function renderBackups({ el, data, siteOf, onTry, onOpen }) {
  const last = data.lastDrill;
  const proof = board({ el }, { title: "Does a copy really open?" },
    para({ el }, last ? `${last.ok ? "Yes." : "Not the last time."} ${ownerOf(last.pressName)} copy was opened ${agoWords(last.at)}${last.ok ? " and everything was in it." : ", and something was missing. Open the shop below to see what."}` : "Not tried yet. Once a month one shop’s copy is opened somewhere separate and counted against the real shop."),
    data.drillAsked ? para({ el }, "A new try is on its way. It can take a few hours to start, and the answer shows here.")
      : drillDone(last, data.asOf) ? para({ el }, "The next one opens on the 1st.")
        : el("div", { className: "cr-run-actions" }, outline({ el }, last && !last.ok ? "Try again" : "Try one now", onTry)));
  if (!data.shops.length) return [blank({ el }, { art: "boxes", tint: "apricot", title: "No open shops to copy yet", words: "Each one is copied from its first night." })];
  const wrong = (s) => !s.backupOk || s.drillOk === false;
  const shops = [...data.shops].sort((a, b) => wrong(b) - wrong(a) || Boolean(a.testShop) - Boolean(b.testShop) || a.pressName.localeCompare(b.pressName));
  const look = shops.filter(wrong);
  const host = el("div");
  const draw = (picked) => host.replaceChildren(rows({ el }, (picked === "look" ? look : shops).map((s) => {
    const [level, words] = s.drillOk === false && s.backupOk ? ["bad", "Its copy didn’t open"] : copyWords(s);
    return {
      shop: { name: s.pressName, website: siteOf(s.shopId) }, title: s.pressName, sub: s.testShop ? "Test shop" : null, level, words,
      more: [
        facts({ el }, [
          ...(s.copies ?? []).map((c) => [c.app === "shop" ? "Website copied" : "Stockroom copied", c.at ? `${dayWords(c.at)}, ${clock(c.at)}` : "Not yet"]),
          ["Last opened to prove it", s.drillAt ? `${dayWords(s.drillAt)}, ${s.drillOk ? "all there" : "something was missing"}` : "Not yet, one shop a month"],
          ...Object.entries(s.drillCounts ?? {}).map(([name, pair_]) => [`Of its ${RECORDS[name] ?? name}`, `${pair_.restored} of ${pair_.live} were in the copy`]),
        ]),
        s.backupDetail && !s.backupOk ? para({ el }, s.backupDetail) : null, s.drillDetail && s.drillOk === false ? para({ el }, s.drillDetail) : null, linkBtn({ el }, "Open this shop", () => onOpen(s.shopId)),
      ].filter(Boolean),
    };
  }), { label: "Backups", shown: 15 }));
  draw("all");
  return [pair({ el }, "wide-first", board({ el }, { title: "Each shop’s copy", aside: look.length && look.length < data.shops.length ? picks({ el }, [{ id: "all", words: "All" }, { id: "look", words: "Needs a look", n: look.length }], "all", draw, "Which shops") : null }, host), proof)];
}
/** The line under the title. */
export function backupLine({ counts }) {
  if (!counts.totalLive) return "Every shop is copied each night.";
  if (!counts.failingOrStale) return `All ${counts.totalLive} shops were copied last night.`;
  return `${plural(counts.failingOrStale, "shop has", "shops have")} no fresh copy.${counts.failingOrStale < counts.totalLive ? " The rest were copied last night." : ""}`;
}

// ── Email health ──
/** This week's emails by shop, the stopped newsletters first. */
export function renderEmailHealth({ el, data, siteOf, onResume, onOpen }) {
  const t = data.totals;
  const list = data.shops.filter((s) => s.sent || s.paused || s.atRisk);
  const stopped = data.shops.filter((s) => s.paused).length;
  return [figureTile({ el }, { title: "Shops’ emails this week", figure: t.sent.toLocaleString("en"), lead: !t.sent ? "No shop has sent an email this week." : stopped ? `sent. ${plural(stopped, "shop’s newsletter is", "shops’ newsletters are")} stopped.` : "sent, and no newsletter had to stop.", tint: stopped ? "apricot" : "mint" },
    t.sent ? split({ el }, [{ words: `${(t.sent - t.bounced - t.complained).toLocaleString("en")} arrived`, n: t.sent - t.bounced - t.complained, tint: "ink" }, { words: `${t.bounced} came back`, n: t.bounced, tint: "paper" }, { words: `${t.complained} marked as spam`, n: t.complained, tint: "alert" }], "Where this week’s emails ended up") : null),
  board({ el }, { title: "Shop by shop" },
    list.length ? rows({ el }, list.map((s) => ({
      shop: { name: s.pressName, website: siteOf(s.shopId) }, title: s.pressName, open: () => onOpen(s.shopId),
      sub: s.paused ? "Too many emails came back or were marked as spam. The shop has been told to clean its list." : [plural(s.sent, "email"), s.bounced ? `${s.bounced} came back` : "", s.complained ? `${s.complained} marked as spam` : ""].filter(Boolean).join(", "),
      level: s.paused ? "bad" : s.atRisk ? "warn" : "good", words: s.paused ? "Newsletter stopped" : s.atRisk ? "Getting close to a stop" : "Fine",
      action: s.paused ? rowBtn({ el }, "Turn it on", () => onResume(s), `Turn ${ownerOf(s.pressName)} newsletter back on`) : null,
    })), { label: "Emails by shop", shown: 15 }) : nothing({ el }, "Nothing to show yet", "Each shop shows here with its first email of the week."))];
}

// ── Things to repair ──
/** What the daily checks couldn't fix alone. */
export function renderRepairs({ el, repairs, open, nameOf, siteOf, onFixed, onResume }) {
  if (!repairs.length) return board({ el }, {}, nothing({ el }, open ? "Nothing to repair" : "Nothing repaired yet", open ? "When a daily check finds something it can’t fix alone, it shows here." : ""));
  return board({ el }, open ? { title: repairs.length === 1 ? "One thing to repair" : `${repairs.length} things to repair`, lead: "Open one to see what happened and what to do.", tint: "apricot" } : { title: "Repaired", aside: plural(repairs.length, "repair") }, rows({ el }, repairs.map((item) => ({
    ...(item.shopId ? { shop: { name: nameOf(item.shopId), website: siteOf(item.shopId) } } : { mark: "run" }), title: plainShop(item.problem),
    sub: [item.shopId ? nameOf(item.shopId) : "Colophon itself", open ? `seen ${item.count === 1 ? "once" : `${item.count} times`}, last ${agoWords(item.lastSeenAt)}` : `repaired ${agoWords(item.fixedAt)} by ${item.fixedBy}`].join(", "),
    more: [item.detail ? para({ el }, plainShop(item.detail)) : null, item.note ? para({ el }, `Note: ${item.note}`) : null,
      open ? el("div", { className: "cr-run-actions" }, item.check === "newsletter-reputation" ? outline({ el }, "Turn the newsletter back on", () => onResume(item)) : null, outline({ el }, "It’s fixed", () => onFixed(item))) : null].filter(Boolean),
  })), { label: open ? "To repair" : "Repaired", shown: 15 }));
}

// ── Emergency ──
const PROBLEM = { investigating: ["bad", "Looking into it"], identified: ["warn", "Found it"], monitoring: ["warn", "Watching it"], resolved: ["good", "Fixed"] };
const SIZE = { minor: "A few shops notice", major: "Many shops notice", critical: "Shops can’t sell" };
const NEXT = { identified: "We found it", monitoring: "Fix is in, watching", resolved: "It’s fixed" };
/** Problems going on now, each with its story and its next step, then the form that tells shops about a new one. */
export function renderProblems({ el, data, onStart, onStep }) {
  const tools = { el };
  const going = (data?.active ?? []).map((p) => {
    const words = el("input", { className: "rp-input", type: "text", maxLength: 500, placeholder: "Add a line for shops, if you like" });
    words.setAttribute("aria-label", `A line for shops about ${p.title}`);
    const told = p.told?.length ? `, ${plural(p.told.length, "shop")} emailed` : "";
    return board(tools, { title: p.title, aside: el("span", { className: "cr-state" }, el("span", { className: "cr-dot", dataset: { tone: PROBLEM[p.state]?.[0] ?? "bad" }, ariaHidden: "true" }), PROBLEM[p.state]?.[1] ?? p.state), lead: `${SIZE[p.severity] ?? p.severity}. Started ${agoWords(p.openedAt)}${told}.`, tint: "alert" },
      el("ul", { className: "cr-new-list" }, ...(p.timeline ?? []).map((t) => el("li", { textContent: `${clock(t.at)}: ${problemNote(t)}` }))),
      words, el("div", { className: "cr-run-actions" }, ...Object.entries(NEXT).filter(([state]) => state !== p.state).map(([state, label]) => (state === "resolved"
        ? press(el("button", { type: "button", className: "rp-btn rp-btn-primary", textContent: label }), () => onStep(p, state, words.value)) : outline(tools, label, () => onStep(p, state, words.value))))));
  });
  const field = (label, control) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: label }), control);
  const select = (name, options) => el("select", { className: "rp-select", name }, ...options.map(([value, textContent]) => el("option", { value, textContent })));
  const title = el("input", { className: "rp-input", name: "title", required: true, minLength: 3, maxLength: 160, placeholder: "Checkout is slow for some shops" });
  const size = select("severity", Object.entries(SIZE));
  const tell = select("tell", [["none", "Nobody, just the status page"], ["trouble", "Shops having trouble now"], ["all", "Every open shop"]]);
  const area = select("area", ["Shops’ websites", "Checkout", "Emails", "The admin", "Something else"].map((w) => [w, w]));
  const form = el("form", { className: "cr-problem-form" }, field("What’s wrong, in words for shops", title),
    el("div", { className: "cr-form-grid" }, field("Where", area), field("How bad", size), field("Who gets an email", tell)),
    el("div", { className: "cr-run-actions" }, el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Tell shops" })));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const go = form.querySelector("button");
    go.disabled = true;
    try { if (await onStart({ title: title.value, area: area.value, severity: size.value, tell: tell.value })) form.reset(); } finally { go.disabled = false; }
  });
  const past = (data?.history ?? []).slice(0, 5);
  return [...going, board(tools, { title: going.length ? "Tell shops about another problem" : "Tell shops about a problem", lead: "It shows on the public status page at once. Shops you email hear again when it’s fixed." }, form,
    past.length ? el("details", { className: "cr-row-fold cr-fold-plain" }, el("summary", { textContent: "Problems that are over" }), rows(tools, past.map((p) => ({ title: p.title, sub: [dayWords(p.openedAt), problemNote((p.timeline ?? []).at(-1) ?? {})].filter(Boolean).join(": "), level: "good", words: "Fixed" })), { label: "Problems that are over" })) : null)];
}
/** What was said at one step, without the words the server fills in by itself. */
export function problemNote(step) {
  const note = String(step.note ?? "");
  return !note || note === "Incident opened." || /^Marked \w+\.$/.test(note) ? PROBLEM[step.state]?.[1] ?? "" : note;
}

/** The emergency switches, for you and for the backup person. `act(name, details)` asks yes or no, then does it. */
export function renderSwitches({ el, state, shops, act }) {
  const tools = { el };
  const backup = state.role === "backup";
  if (backup && !state.seal) return board(tools, { title: "Emergency access is shut", lead: "Open it only when the owner can’t be reached. They get an email at once, and it shuts again after 12 hours." },
    el("div", { className: "cr-run-actions" }, press(el("button", { type: "button", className: "rp-btn rp-btn-danger", textContent: "Open the emergency access" }), () => act("open"))));
  const paused = state.releasesPaused;
  const posted = state.statusNote?.text ?? "";
  const pick = el("select", { className: "rp-select" }, el("option", { value: "", textContent: "Pick a shop" }), ...shops.map((shop) => el("option", { value: shop.shopId, textContent: shop.pressName ?? shop.shopId })));
  const version = el("input", { className: "rp-input", placeholder: "Like 1.2.131" });
  const note = el("textarea", { className: "rp-textarea", maxLength: 500, value: posted, placeholder: "What shops and shoppers read on the status page" });
  note.setAttribute("aria-label", "Note on the status page");
  const field = (label, control) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: label }), control);
  return board(tools, { title: "Switches", lead: backup ? `Emergency access is open until ${dayWords(state.seal.until)}, ${clock(state.seal.until)}. Every use is emailed to the owner.` : "Each one asks yes or no first. Your backup person can use them too." }, rows(tools, [
    { mark: "run", tint: paused ? "apricot" : "mint", title: "Updates to shops", sub: paused ? `Paused by ${paused.by ?? "Colophon itself"} ${agoWords(paused.at)}` : "They can go out", level: paused ? "warn" : "good", words: paused ? "Paused" : "On", action: rowBtn(tools, paused ? "Resume" : "Pause", () => act(paused ? "resume" : "pause"), paused ? "Resume updates to shops" : "Pause updates to shops") },
    state.rollbackAvailable ? { mark: "back", tint: "sky", title: "Take one shop back to an older version", sub: "Only that shop changes. It’s written in the shop’s history", more: [
      el("div", { className: "cr-form-grid" }, field("Shop", pick), field("Version", version)),
      el("div", { className: "cr-run-actions" }, outline(tools, "Take it back", () => (!pick.value ? pick.focus() : !version.value.trim() ? version.focus() : act("roll-back", { shopId: pick.value, name: pick.selectedOptions[0].textContent, version: version.value.trim() })))),
    ] } : null,
    { mark: "flag", tint: posted ? "apricot" : "lilac", title: "A line on the status page", sub: posted ? `“${posted}”` : "For shops and shoppers, without starting a problem", level: posted ? "warn" : "none", words: posted ? "Showing now" : "Nothing up", more: [note,
      el("div", { className: "cr-run-actions" }, outline(tools, posted ? "Change it" : "Put it up", () => (note.value.trim() ? act("note", { text: note.value.trim() }) : note.focus())), posted ? linkBtn(tools, "Take it down", () => act("note", { text: "" })) : null)] },
    backup ? null : { mark: "card", tint: "sky", title: "Move every shop’s card payments", sub: "Only if Colophon’s own Stripe account is stopped", action: el("a", { className: "rp-btn cr-outline cr-row-btn", href: "#payments", textContent: "Open" }) },
    backup ? null : { mark: "alert", tint: "alert", title: "Someone saw what they shouldn’t have", sub: "Write a privacy breach down the day you find it", action: el("a", { className: "rp-btn cr-outline cr-row-btn", href: "#breaches", textContent: "Open" }) },
  ].filter(Boolean), { label: "Switches" }));
}

// ── History ──
const DID = [[/fee|price|setting|bill|payment/, "tag", "sky"], [/invite|waitlist|member|admin|sign/, "people", "lilac"], [/update|release|roll/, "up", "mint"], [/job|repair/, "tool", "mint"], [/email|message|newsletter|note/, "mail", "lilac"], [/clos|delet|breach|problem|incident/, "alert", "apricot"]];
/** A job Autopilot did, in the history: by itself, or by somebody who pressed it. */
export const autopilotSaid = (who, title) => `${who ? `${who} pressed` : "Autopilot"}: ${title.replace(/^./, (c) => c.toLowerCase())}`;
const didIcon = (what) => { const found = DID.find(([is]) => is.test(String(what))); return found ? [found[1], found[2]] : ["pencil", "paper"]; };
/** Everything anyone did, a tile a day. `say(entry)` puts one line in words. */
export function renderHistory({ el, entries, say, nameOf, siteOf = () => null, onOpen }) {
  if (!entries.length) return [board({ el }, {}, nothing({ el }, "Nothing here", "Try another shop, a longer time or fewer words."))];
  const days = new Map();
  for (const entry of entries) { const key = new Date(entry.at).toDateString(); days.set(key, [...(days.get(key) ?? []), entry]); }
  const today = new Date().toDateString(), yesterday = new Date(Date.now() - DAY).toDateString();
  return [...days].map(([key, list]) => board({ el }, { title: key === today ? "Today" : key === yesterday ? "Yesterday" : new Date(key).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" }) },
    rows({ el }, list.map((entry) => {
      const { words, detail } = say(entry);
      const [name, tint] = didIcon(entry.what);
      return { ...(entry.shopId ? { shop: { name: nameOf(entry.shopId), website: siteOf(entry.shopId) } } : { mark: name, tint }), title: words, open: entry.shopId ? () => onOpen(entry.shopId) : null,
        sub: [entry.shopId ? nameOf(entry.shopId) : null, detail].filter(Boolean).join(". ") || null, end: clock(entry.at) };
    }), { label: "What was done", shown: 30 })));
}
const ROLE = { "super-admin": ["Owner", "Can do everything"], support: ["Answers shops", "Can help shops, not change prices"], billing: ["Money", "Sees bills and prices"], viewer: ["Can look", "Can’t change anything"], backup: ["Backup person", "Only the emergency page"] };
export const renderPeople = ({ el, members }) => board({ el }, { title: "Who can open the control room" }, rows({ el }, members.map((m) => ({ picture: face({ el }, m.email), title: m.email, sub: [ROLE[m.role]?.[0] ?? m.role, ROLE[m.role]?.[1], m.lastActiveAt ? `Last here ${agoWords(m.lastActiveAt)}` : "Not been in yet"].filter(Boolean).join(". ") })), { label: "People" }));
