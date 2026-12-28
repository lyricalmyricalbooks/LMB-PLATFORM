// Marketing › Do shops stay? (control-room/staying.js): how many are still here after three months, when the others left,
// and a row for each month shops joined. Pure DOM through the `el` the page passes in.
import { blank, board, pair } from "./rows.js";
import { figureTile } from "./tiles.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const said = (n) => WORDS[n] ?? String(n);
const SHOWN = 6;
const monthName = (key, year) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", month: "long", ...(year ? { year: "numeric" } : {}) }).format(new Date(`${key}-15T12:00:00Z`));

/** What stands under the figure: what the shops that stayed have in common, and the ones that left. Only what was counted. */
export function stayedWords({ after, sold, went }) {
  if (!after.of) return after.firstOn ? null : "No shop has been here that long yet.";
  const first = sold.of ? (sold.stayed === sold.of
    ? `${sold.of === 1 ? "The one shop" : (sold.of === 2 ? "Both shops" : `All ${said(sold.of)} shops`)} that sold something in the first two weeks stayed.`
    : `Of the ${said(sold.of)} that sold something in their first two weeks, ${said(sold.stayed)} stayed.`) : "";
  const second = !went.of ? "" : went.neverSold === went.of
    ? (went.of === 1 ? "The one that left never made a sale." : `The ${said(went.of)} that left never made a sale.`)
    : went.neverSold ? `Of the ${said(went.of)} that left, ${said(went.neverSold)} never made a sale.` : "";
  return [first, second].filter(Boolean).join(" ") || (went.of ? `${went.of === 1 ? "One" : said(went.of).replace(/^./, (c) => c.toUpperCase())} left before then.` : "Nobody left before then.");
}
export const leftWords = (leaving) => (!leaving ? "Nobody has left." : leaving.trial ? "Most go when the free trial ends."
  : leaving.of === 1 ? "The only shop that left went then." : `${leaving.count} of the ${leaving.of} that left went then.`);

export function createStayingPage({ el, api, host, unread, waiting, day, writeTo }) {
  let all = false;
  async function open() {
    if (!host.childElementCount) host.replaceChildren(waiting());
    try { draw(await api("GET", "/control/staying")); } catch (failure) { unread(host, "This couldn’t be read", failure, open); }
  }

  function draw(view) {
    if (!view.shops) return host.replaceChildren(blank({ el }, { art: "street", tint: "mint", title: "No shops yet", words: "Once shops join, each month gets a row that says how many are still here." }));
    const { after, leaving, ending, months } = view;
    const write = ending.length ? el("button", { type: "button", className: "rp-btn rp-btn-primary", textContent: ending.length === 1 ? "Write to the one on trial" : `Write to the ${ending.length} on trial` }) : null;
    write?.addEventListener("click", () => writeTo(ending));
    host.replaceChildren(
      pair({ el }, "wide-first",
        figureTile({ el }, { title: `Still here after ${after.months} months`, figure: after.of ? `${after.stayed} of ${after.of}` : "Too soon", tint: "mint", lead: stayedWords(view) ?? `The first shop gets there on ${day(after.firstOn)}.` }),
        figureTile({ el }, { title: "When shops leave", figure: leaving ? `Month ${leaving.month}` : "Not yet", tint: "apricot", lead: leftWords(leaving) }, write ? el("div", { className: "cr-card-actions" }, write) : null)),
      table(months));
  }

  function table(months) {
    const rows = all ? months : months.slice(-SHOWN);
    const columns = Math.max(0, ...rows.map((row) => row.here.length));
    const years = new Set(rows.map((row) => row.month.slice(0, 4))).size > 1;
    const cell = (n, joined, label) => el("td", {}, el("span", { className: "cr-stay", style: `--stay: ${Math.round((n / joined) * 100)}%`, title: label ?? "" }, el("b", { textContent: String(n) }), label === null ? null : el("small", { textContent: `${Math.round((n / joined) * 100)}%` })));
    const grid = el("table", { className: "cr-stays" },
      el("caption", { className: "rp-sr-only", textContent: "Shops that joined each month, and how many are still here" }),
      el("thead", {}, el("tr", {}, el("th", { scope: "col", textContent: "Joined in" }), el("th", { scope: "col", textContent: "Joined" }), ...Array.from({ length: columns }, (_, i) => el("th", { scope: "col", dataset: { n: String(i + 1) }, textContent: plural(i + 1, "month") })))),
      el("tbody", {}, ...rows.map((row) => el("tr", {},
        el("th", { scope: "row", textContent: monthName(row.month, years) }),
        row.joined ? cell(row.joined, row.joined, null) : el("td", { className: "cr-stay-none", textContent: "None" }),
        ...Array.from({ length: columns }, (_, i) => { const td = i < row.here.length ? cell(row.here[i], row.joined, `${row.here[i]} of ${row.joined} still here after ${plural(i + 1, "month")}`) : el("td", {}); td.dataset.n = String(i + 1); return td; })))));
    const more = months.length > SHOWN ? el("button", { type: "button", className: "cr-link-btn", textContent: all ? "Show the last six months" : `Show ${plural(months.length - SHOWN, "earlier month")}` }) : null;
    const tile = board({ el }, { title: "Month by month", aside: "Paying, on a trial or on a break" }, grid, more);
    more?.addEventListener("click", () => { all = !all; const next = table(months); tile.replaceWith(next); next.querySelector(".cr-link-btn")?.focus(); });
    return tile;
  }
  return { open };
}
