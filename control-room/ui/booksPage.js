// Money › Books (control-room/books.js): Colophon's own year. What is left on top, in and out by month beside it, then
// where the money went. A cost is typed once in the side panel; one that comes back counts itself. Pure DOM through `el`.
import { COST_KINDS } from "../bookWords.js";
import { board, pair, picks, rows } from "./rows.js";

const monthName = (month, style) => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en", { month: style, timeZone: "UTC" });
export const kindWords = (cost) => (cost.kind === "other" && cost.other ? cost.other : COST_KINDS[cost.kind].words);
/** "25", "1,299.50" or "$25" as cents, or null. */
export function centsOf(typed) {
  const clean = String(typed ?? "").replace(/[\s,$]/g, "");
  return /^\d+(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : null;
}

export function createBooksPage({ el, api, host, addButton, moreSlot, moreMenu, downloadCsv, money, day, unread, waiting, say, askYes, openDrawer, closeDrawer, changed = () => {} }) {
  let view = null;
  let year = null;
  const press = (words, tone, onPress) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words }); b.addEventListener("click", () => onPress(b)); return b; };

  async function open() {
    if (!view) host.replaceChildren(waiting());
    const asked = year;
    try {
      const found = await api("POST", "/control/books", asked ? { year: asked } : {});
      if (asked !== year) return; // another year was picked meanwhile
      view = found;
      draw();
    } catch (failure) { if (asked === year) unread(host, "The books couldn’t be read", failure, open); }
  }

  function leftTile() {
    const short = view.left < 0;
    const parts = [["In", view.in, "keep"], ["Out", view.out, "run"]].filter(([, cents]) => cents > 0);
    return el("section", { className: "cr-tile cr-growth cr-keep", dataset: short ? { short: "" } : {} },
      el("h2", { textContent: short ? `Spent more than came in, ${view.year}` : `Left in ${view.year}` }),
      el("p", { className: "cr-figure", textContent: money(Math.abs(view.left), view.currency) }),
      parts.length ? el("div", { className: "cr-keep-bar", ariaHidden: "true" }, ...parts.map(([words, cents, part]) => el("span", { dataset: { part }, style: `flex: ${cents} 1 0` }, el("span", { textContent: words })))) : null,
      el("p", { className: "cr-growth-foot", textContent: view.in || view.out ? `${money(view.in, view.currency)} came in. ${money(view.out, view.currency)} went out.` : "Nothing has come in or gone out yet." }),
      ...Object.entries(view.others).map(([code, cents]) => el("p", { className: "cr-growth-foot", textContent: `And ${money(cents, code)} came in, in ${code === "USD" ? "US dollars" : code}.` })),
      view.tax ? el("p", { className: "cr-keep-note", textContent: `${money(view.tax, view.currency)} of sales tax is not in it. It isn’t yours to keep.` }) : null);
  }

  function monthsTile() {
    const top = Math.max(1, ...view.months.flatMap((m) => [m.in, m.out]));
    const height = (cents) => (cents ? `height: ${Math.max(3, Math.round((cents / top) * 100))}%` : "");
    const words = (m) => `${monthName(m.month, "long")}: ${money(m.in, view.currency)} in, ${money(m.out, view.currency)} out`;
    return board({ el }, { title: "In and out each month", className: "cr-billed", aside: el("ul", { className: "cr-book-key", ariaHidden: "true" }, el("li", { dataset: { side: "in" }, textContent: "In" }), el("li", { dataset: { side: "out" }, textContent: "Out" })) },
      el("div", { className: "cr-year cr-book-year", ariaHidden: "true" }, ...view.months.map((m) => el("div", { className: "cr-year-bar", title: m.ahead ? "" : words(m), dataset: { ...(m.in || m.out ? {} : { empty: "" }), ...(m.ahead ? { ahead: "" } : {}) } },
        el("span", { className: "cr-year-space" }, el("i", { dataset: { side: "in" }, style: height(m.in) }), el("i", { dataset: { side: "out" }, style: height(m.out) })), el("span", { textContent: monthName(m.month, "narrow") })))),
      el("table", { className: "rp-sr-only" }, el("caption", { textContent: `In and out each month, ${view.year}` }), el("tbody", {}, ...view.months.filter((m) => !m.ahead).map((m) => el("tr", {}, el("th", { scope: "row", textContent: monthName(m.month, "long") }), el("td", { textContent: words(m) }))))));
  }

  function spentTile() {
    const auto = [
      view.fees ? { mark: "card", tint: "paper", title: "Stripe’s card fees", sub: "Read from Stripe", end: money(view.fees, view.currency), cents: view.fees } : null,
      view.ads ? { mark: "flag", tint: "apricot", title: "Campaigns", open: () => { location.hash = "campaigns"; }, sub: "What you typed under Marketing", end: money(view.ads, view.currency), cents: view.ads } : null,
    ].filter(Boolean);
    const typed = view.costs.map((cost) => {
      const often = cost.every ? `${money(cost.cents, view.currency)} every ${cost.every}${cost.until ? `, stopped ${day(`${cost.until}T12:00:00`)}` : cost.next ? `, next ${day(`${cost.next}T12:00:00`)}` : ""}` : day(`${cost.on}T12:00:00`);
      return { mark: COST_KINDS[cost.kind].mark, tint: COST_KINDS[cost.kind].tint, title: cost.what, open: () => form(cost), sub: `${kindWords(cost)}. ${often}`, end: money(cost.total, view.currency), cents: cost.total };
    });
    const all = [...auto, ...typed].sort((a, b) => b.cents - a.cents);
    return board({ el }, { title: "Where it went", aside: view.years.length > 1 ? picks({ el }, view.years.slice(0, 4).map((y) => ({ id: y, words: String(y) })), view.year, (to) => { year = to; open(); }, "Which year") : null,
      lead: typed.length ? null : "Add what Colophon costs you: the domain, Google, insurance. Type one that comes back once, and it counts itself from then on." },
      all.length ? rows({ el }, all, { label: "Where the money went", shown: 20 }) : null);
  }

  function draw() {
    addButton.hidden = false;
    moreSlot.replaceChildren(moreMenu("the books", [{ words: "Download as a spreadsheet", run: () => downloadCsv(`colophon-books-${view.year}.csv`, ["Day", "What", "Kind", "In", "Out", "Currency"],
      view.lines.map((l) => [l.on, l.what, l.kind === "bill" ? "A shop’s bill" : COST_KINDS[l.kind].words, l.in ? (l.in / 100).toFixed(2) : "", l.out ? (l.out / 100).toFixed(2) : "", view.currency])) }], { dots: true }));
    const notes = [view.missing.length ? `Couldn’t read ${view.missing.join(" and ")} just now, so the figures leave that out.` : "", view.partly ? "There are more bills than one reading holds, so the oldest are left out." : ""].filter(Boolean);
    host.replaceChildren(el("div", { className: "cr-boards-stack" }, pair({ el }, "narrow-first", leftTile(), monthsTile()), spentTile(), ...notes.map((words) => el("p", { className: "cr-foot-note", role: "status", textContent: words }))));
  }

  function form(cost = null) {
    let kind = cost?.kind ?? "hosting";
    let every = cost?.every ?? "";
    const input = (more) => el("input", { className: "rp-input", ...more });
    const field = (words, control) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control);
    const what = input({ maxLength: 90, value: cost?.what ?? "", placeholder: "The domain name" });
    const amount = input({ inputMode: "decimal", value: cost ? (cost.cents / 100).toFixed(2) : "", placeholder: "25.00" });
    const now = new Date();
    const on = input({ type: "date", value: cost?.on ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}` });
    const other = input({ maxLength: 60, value: cost?.other ?? "" });
    const otherField = field("What kind", other);
    const note = input({ maxLength: 200, value: cost?.note ?? "" });
    const hint = el("p", { className: "rp-hint" });
    const show = () => {
      otherField.hidden = kind !== "other";
      hint.hidden = !every;
      hint.textContent = cost?.every ? "A new amount changes every time it was paid. If only the price changed, stop this one and add it again." : `It counts itself every ${every} from that day on.`;
    };
    const said = el("p", { className: "cr-fix-said", role: "alert" });
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: cost ? "Save" : "Add it" });
    const act = (path, words) => async (b) => { b.disabled = true; said.textContent = ""; try { await api("POST", `/control/books/${path}`, { id: cost.id }); closeDrawer(); say(words); changed(); await open(); } catch (failure) { said.textContent = failure.message; b.disabled = false; } };
    const box = el("form", { className: "cr-write", noValidate: true }, field("What you paid for", what),
      el("div", { className: "cr-form-grid" }, field(`How much, ${view.currency}`, amount), field(every ? "First paid" : "Which day", on)),
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Does it come back?" }), picks({ el }, [["", "Just once"], ["month", "Every month"], ["year", "Every year"]].map(([id, words]) => ({ id, words })), every, (to) => { every = to; show(); }, "Does it come back?")), hint,
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "What kind of cost" }), picks({ el }, Object.entries(COST_KINDS).filter(([, k]) => !k.auto).map(([id, k]) => ({ id, words: k.words })), kind, (to) => { kind = to; show(); }, "What kind of cost")), otherField,
      field("A note to yourself, if you like", note), said,
      el("div", { className: "cr-write-foot" }, cost?.every && !cost.until ? press("It stopped", "secondary", act("stop", `${cost.what} stopped. What it cost so far stays in the books.`)) : null,
        cost ? press("Remove", "ghost", async (b) => { if (await askYes(`Take ${cost.what} out of the books, every time it was paid?`, { yes: "Remove it", danger: true })) await act("remove", `${cost.what} is out of the books.`)(b); }) : null, go));
    box.addEventListener("submit", async (event) => {
      event.preventDefault();
      go.disabled = true; said.textContent = "";
      try {
        const cents = centsOf(amount.value);
        if (cents === null) throw new Error("Write what you paid as an amount, like 25.");
        await api("POST", "/control/books/save", { id: cost?.id ?? null, what: what.value, kind, other: other.value, cents, on: on.value, every, note: note.value });
        closeDrawer(); say(`${what.value.trim()} is in the books.`); changed(); await open();
      } catch (failure) { said.textContent = failure.message; go.disabled = false; }
    });
    show();
    openDrawer(cost ? cost.what : "Add a cost", null, [box]).classList.add("cr-fix");
    if (!cost) what.focus({ preventScroll: true });
  }
  addButton.addEventListener("click", () => { if (view) form(); });
  return { open };
}
