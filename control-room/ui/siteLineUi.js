// Messages › On your website (control-room/siteLine.js): the line across the top of Colophon's own website. The page shows
// the line as visitors see it, on a computer's width and a phone's, while it is written; one button puts it up.
import { LINE_LETTERS, PLACES, TINTS, lineDay, lineIn } from "../siteLineWords.js";
import { board } from "./rows.js";

const day = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("en", { day: "numeric", month: "long" });

/** The line as the website draws it (waitlist/site.css .say), for looking at only. */
export function linePicture({ el }, line, french = false) {
  const shown = lineIn(line, french);
  if (!shown) return null;
  return el("div", { className: "cr-site-line", dataset: { tint: line.tint } }, el("span", { textContent: shown.words }), shown.label ? el("b", { textContent: shown.label }) : null);
}

/** What the page says about the line now. */
export function lineState({ line, shows }) {
  if (shows) return { level: "good", words: line.until ? `On the website until the end of ${day(line.until)}` : "On the website now" };
  if (line?.on && line.until) return { level: "none", words: `Came down by itself after ${day(line.until)}` };
  return { level: "none", words: "Nothing on the website now" };
}

export function createSiteLinePage({ el, api, say, askYes, unread, host, stateWords }) {
  let typed = null; // Words written and not put up, kept while you look at another page.
  async function open() {
    try { draw(await api("GET", "/control/site-line")); } catch (failure) { unread(host, "The line couldn’t be read", failure, open); }
  }

  function draw(kept) {
    const start = { words: "", wordsFr: "", place: "none", tint: "mint", until: "", ...(kept.line ? { ...kept.line, until: kept.line.until ?? "" } : {}) };
    // A last day that has passed isn't offered again.
    if (start.until && start.until < lineDay(Date.now())) start.until = "";
    const now = { ...start, ...(typed ?? {}) };
    const changed = () => ["words", "wordsFr", "place", "tint", "until"].some((key) => String(now[key]).trim() !== String(start[key]).trim());

    const field = (id, words, control, hint = null) => { control.id = `site-line-${id}`; return el("div", { className: "rp-field" }, el("label", { className: "rp-label", htmlFor: control.id, textContent: words }), control, hint); };
    const english = el("textarea", { className: "rp-textarea", rows: 2, maxLength: LINE_LETTERS, value: now.words, placeholder: "We’re at the One of a Kind show this week. Come say hello." });
    const french = el("textarea", { className: "rp-textarea", rows: 2, maxLength: LINE_LETTERS, value: now.wordsFr, lang: "fr" });
    const place = el("select", { className: "rp-select" }, ...PLACES.map((one) => el("option", { value: one.id, textContent: one.words })));
    place.value = now.place;
    const until = el("input", { className: "rp-input", type: "date", value: now.until });
    const frenchHint = el("p", { className: "rp-hint", textContent: "Left empty, the French pages show no line." });
    const tints = el("div", { className: "cr-site-tints", role: "group", ariaLabel: "Colour" }, ...TINTS.map(([id, words]) => {
      const pick = el("button", { type: "button", dataset: { tint: id }, ariaPressed: String(id === now.tint), ariaLabel: words, title: words });
      pick.addEventListener("click", () => { for (const other of tints.children) other.setAttribute("aria-pressed", String(other === pick)); type({ tint: id }); });
      return pick;
    }));

    const looks = el("div", { className: "cr-site-looks" });
    const said = el("p", { className: "cr-own-said", role: "alert" });
    const up = el("button", { type: "submit", className: "rp-btn rp-btn-primary" });
    const down = kept.shows ? el("button", { type: "button", className: "rp-btn rp-btn-secondary", textContent: "Take it down" }) : null;

    const show = () => {
      const page = (width, line) => el("figure", { className: "cr-site-page", dataset: { width } }, line, el("div", { className: "cr-site-bar" }, el("b", { textContent: "Colophon" }), el("i"), el("i")), el("div", { className: "cr-site-tile" }), el("figcaption", { textContent: width === "phone" ? "On a phone" : "On a computer" }));
      const line = { ...now, words: now.words.trim() || "Your line goes here", wordsFr: now.wordsFr.trim() };
      looks.replaceChildren(page("wide", linePicture({ el }, line)), page("phone", linePicture({ el }, line)), ...(line.wordsFr ? [el("div", { className: "cr-site-french" }, el("p", { className: "rp-hint", textContent: "On the French pages" }), linePicture({ el }, line, true))] : []));
      looks.dataset.empty = String(!now.words.trim());
      up.textContent = kept.shows ? "Change it" : "Put it on the website";
      up.disabled = !now.words.trim() || (kept.shows && !changed());
      frenchHint.hidden = Boolean(now.wordsFr.trim());
    };
    const type = (part) => { Object.assign(now, part); typed = changed() ? { ...now } : null; said.textContent = ""; show(); };
    english.addEventListener("input", () => type({ words: english.value }));
    french.addEventListener("input", () => type({ wordsFr: french.value }));
    place.addEventListener("change", () => type({ place: place.value }));
    until.addEventListener("change", () => type({ until: until.value }));

    const { level, words } = lineState(kept);
    const form = el("form", { className: "cr-tile cr-site-form", noValidate: true },
      el("div", { className: "cr-site-now" }, stateWords({ el }, level, words)),
      field("words", "The line", english), field("fr", "The line in French", french, frenchHint),
      el("div", { className: "cr-site-two" }, field("place", "Where it leads", place), field("until", "Last day, if it has one", until)),
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Colour" }), tints),
      said, el("div", { className: "cr-actions" }, up, down));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (up.disabled) return;
      if (!kept.shows && !(await askYes(`Put this at the top of Colophon’s website? Everyone who visits sees it: “${now.words.trim()}”`, { yes: "Put it up" }))) return;
      up.disabled = true; said.textContent = "";
      try {
        const next = await api("POST", "/control/site-line", { words: now.words, wordsFr: now.wordsFr, place: now.place, tint: now.tint, until: now.until || null });
        typed = null; say("It’s on the website. Pages already open show it when they’re opened again."); draw(next);
      } catch (failure) { said.textContent = failure.message; show(); }
    });
    down?.addEventListener("click", async () => {
      down.disabled = true; said.textContent = "";
      try { const next = await api("POST", "/control/site-line/off", {}); say("It’s down within a minute. The words stay here."); draw(next); } catch (failure) { said.textContent = failure.message; down.disabled = false; }
    });
    show();
    host.replaceChildren(el("div", { className: "cr-site-desk" }, form, board({ el }, { title: "How it looks", lead: "At the top of the front page, Pricing, Websites and the pages for each kind of shop. Sign-up, Help and shops’ own websites don’t show it." }, looks)));
  }
  return { open };
}
