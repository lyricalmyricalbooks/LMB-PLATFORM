// Growth (control-room/growth.js): from a first look at Colophon's website to a shop's first sale, one dot for each, the
// shops so far on the way to fifty, how people found Colophon, and what a number of shops would bring in.
import { board } from "./rows.js";

const DAY = 86_400_000;
const TINTS = ["sky", "lilac", "apricot", "mint", "deep"];
const ROW = 30;
const MOST = 1140; // the dots one column can hold
const whole = (n) => Number(n).toLocaleString("en");

/** Where people stop: said under each step but the last. Most visitors of any website leave, so the one worth working on
 * is the biggest stop among those who asked to join, once there are enough of them to say so. */
export function stopsOf(steps) {
  const out = steps.map((step, i) => {
    const next = steps[i + 1];
    if (!next || step.count === null || next.count === null || !step.count) return { stop: 0, share: 0 };
    const stop = Math.max(0, step.count - next.count);
    return { stop, share: stop / step.count };
  });
  const worst = out.reduce((best, one, i) => (steps[i].id !== "saw" && steps[i].count >= 5 && one.share > (out[best]?.share ?? 0.5) ? i : best), -1);
  return out.map((one, i) => ({ ...one, worst: i === worst, words: !one.stop ? "" : steps[i].id === "saw" ? `${whole(one.stop)} looked and left` : i === worst ? "Most stop here" : `${whole(one.stop)} stopped here` }));
}
const BEFORE = { saw: "they ask to join", asked: "their shop is made", made: "they open", open: "their first sale" };

/** The line under the page's title. */
export function growthLine({ steps, joined, days }, now) {
  const recent = joined.filter((at) => now - Date.parse(at) < days * DAY).length;
  const stops = stopsOf(steps);
  const at = stops.findIndex((s) => s.worst);
  return `${recent ? `${recent} shop${recent === 1 ? "" : "s"} joined in the last ${days} days.` : `No shop has joined in the last ${days} days.`}${at >= 0 ? ` Most people stop before ${BEFORE[steps[at].id]}.` : ""}`;
}

/** "At this pace you get there in September.", or nothing when there is no pace to speak of. */
export function paceWords({ joined, goal, days }, now) {
  if (joined.length >= goal) return `You passed ${goal}.`;
  const recent = joined.filter((at) => now - Date.parse(at) < days * DAY).length;
  if (recent < 2) return `${goal - joined.length} to go.`;
  const when = new Date(now + ((goal - joined.length) / (recent / days)) * DAY);
  const far = when.getTime() - now > 3 * 365 * DAY;
  return far ? `${goal - joined.length} to go.` : `At this pace you get there in ${when.toLocaleDateString("en", { month: "long", ...(when.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) })}.`;
}

/** What is left each month from so many shops: the fee, less the card fee on each bill (about 2.9% and 30 cents). */
export const keptCents = (shops, feeCents) => Math.round(shops * (feeCents - (feeCents * 0.029 + 30)));

const SVG = "http://www.w3.org/2000/svg";
function dots(count, each, doc = document) {
  const n = Math.min(MOST, count ? Math.max(1, Math.round(count / each)) : 0);
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 120 154");
  svg.setAttribute("aria-hidden", "true");
  const path = doc.createElementNS(SVG, "path");
  path.setAttribute("d", Array.from({ length: n }, (_, i) => `M${2 + (i % ROW) * 4} ${152 - Math.floor(i / ROW) * 4}h0`).join(""));
  svg.append(path);
  return svg;
}

export function renderJourney({ el, growth }) {
  const { steps, countedSince } = growth;
  const each = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000].find((n) => Math.max(...steps.map((s) => s.count ?? 0)) / n <= MOST) ?? 1000;
  const stops = stopsOf(steps);
  const since = countedSince ? new Date(`${countedSince}T12:00:00`).toLocaleDateString("en", { day: "numeric", month: "long" }) : "";
  const young = countedSince && Date.now() - Date.parse(countedSince) < (growth.days - 2) * DAY;
  return board({ el }, { title: "From first look to first sale", aside: each === 1 ? "Each dot is one" : `Each dot is ${each}`, className: "cr-steps-tile" },
    el("ol", { className: "cr-steps" }, ...steps.map((step, i) => el("li", {},
      el("div", { className: "cr-step-block", dataset: { tint: TINTS[i] } }, el("b", { textContent: step.count === null ? "…" : whole(step.count) }), dots(step.count ?? 0, each)),
      el("div", { className: "cr-step-words" }, el("h3", { textContent: step.words }), el("p", { textContent: stops[i].words || "\u00a0" }))))),
    countedSince ? (young ? el("p", { className: "cr-steps-note", textContent: `Visits are counted since ${since}. The rest is the last ${growth.days} days.` }) : null) : el("p", { className: "cr-steps-note", textContent: "Visits are counted from today. The first ones show here soon." }));
}

export function renderHouses({ el, growth, now }) {
  const n = growth.joined.length;
  return el("section", { className: "cr-tile cr-ready cr-houses" },
    el("h2", { textContent: `On the way to ${growth.goal} shops` }),
    el("p", { className: "cr-figure", textContent: String(n) }),
    el("p", { className: "cr-growth-foot", textContent: paceWords(growth, now) }),
    el("span", { className: "cr-ready-grid", ariaHidden: "true" }, ...Array.from({ length: growth.goal }, (_, i) => el("i", { dataset: i < n ? { done: TINTS[i % 4] } : {} }))));
}

export function renderFound({ el, found }) {
  const top = Math.max(1, ...found.map((row) => row.visits));
  return board({ el }, { title: "How people found Colophon" },
    found.length ? el("ul", { className: "cr-found" }, ...[...found].sort((a, b) => b.visits - a.visits).slice(0, 7).map((row, i) => el("li", {},
      el("span", { textContent: row.words }),
      el("span", { className: "cr-found-bar", ariaHidden: "true" }, el("i", { dataset: { tint: TINTS[i % 4] }, style: `width: ${Math.max(2, Math.round((row.visits / top) * 100))}%` })),
      el("b", {}, `${whole(row.visits)} visit${row.visits === 1 ? "" : "s"}`, row.people ? el("small", { textContent: `${row.people} asked to join` }) : null))))
      : el("p", { className: "cr-steps-note", textContent: "As people visit the website, this shows whether they came from Google, Instagram, a shop’s invite or somewhere else." }));
}

export function renderWhatIf({ el, growth, money }) {
  const fee = money(growth.feeCents, growth.currency).replace(/\.00$/, "");
  const start = Math.max(growth.goal, Math.ceil(growth.joined.length / 10) * 10);
  const range = el("input", { type: "range", min: "0", max: "500", step: "5", value: String(start), id: "what-if", className: "cr-range" });
  const shops = el("output", { className: "cr-what-shops", htmlFor: "what-if" });
  const kept = el("p", { className: "cr-figure" });
  const say = () => {
    shops.textContent = `${range.value} shop${range.value === "1" ? "" : "s"}`;
    range.style.setProperty("--at", `${(Number(range.value) / 500) * 100}%`);
    range.setAttribute("aria-valuetext", shops.textContent);
    kept.textContent = money(keptCents(Number(range.value), growth.feeCents), growth.currency).replace(/\.\d\d$/, "");
  };
  range.addEventListener("input", say);
  say();
  return el("section", { className: "cr-tile cr-growth cr-what" },
    el("div", { className: "cr-board-head" }, el("h2", {}, el("label", { htmlFor: "what-if", textContent: "What if you had" })), shops), range,
    el("div", { className: "cr-what-foot" }, el("div", {}, el("p", { className: "cr-growth-foot", textContent: "You’d keep about" }), kept),
      el("p", { className: "cr-what-note", textContent: `a month at a ${fee} fee, after card fees and before Colophon’s own bills` })));
}

