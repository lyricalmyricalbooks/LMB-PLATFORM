// Inbox › Help pages (control-room/helpPages.js): what owners looked for in Help and didn't find, the answers that didn't
// help, and the page you write about it, side by side. What you have written is under them. Pure DOM through the `el` the
// page passes in; nothing is written to a shop until you press the button that says so.
import { partsOf } from "../helpText.js";
import { board, pair, rows } from "./rows.js";
import { figureTile } from "./tiles.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const OTHER = "other";

/** "2 shops looked, 1 wrote to you" */
export const lookWords = (look) => `${plural(look.shops, "shop")} looked${look.wrote ? `, ${look.wrote} wrote to you` : ""}`;
/** What a search might be asked as, ready to change: "gift wrap" stays as typed, a whole question gets its mark. */
export function askedAs(words) {
  const first = words.charAt(0).toUpperCase() + words.slice(1);
  return /^(how|what|when|where|which|who|why|can|do|does|is|are|should|will)\b/i.test(words) && !/[?.!]$/.test(words) ? `${first}?` : first;
}
/** The letter to the shops that looked, ready to change. */
export const lookedWords = (question, me, french = false) => (french
  ? `Bonjour,\n\nVous cherchiez ceci dans l’aide : ${question}\n\nLa réponse y est maintenant. Ouvrez l’aide dans votre boutique et cherchez-la.\n\nÉcrivez-moi si quelque chose manque.\n\n${me}`
  : `Hi,\n\nYou looked for this in Help: ${question}\n\nThe answer is there now. Open Help in your shop and search for it.\n\nTell me if anything is missing.\n\n${me}`);

export function createHelpPagesPage({ el, api, host, unread, waiting, say, askYes, openDrawer, closeDrawer, me = () => "" }) {
  let view = null;
  let form = null;
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); b.addEventListener("click", () => onPress(b)); return b; };
  const field = (words, control, hint = null) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control, hint ? el("span", { className: "rp-hint", textContent: hint }) : null);
  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const trying = (said, work) => async (b) => { b.disabled = true; said.textContent = ""; try { await work(b); } catch (failure) { said.textContent = failure.message; b.disabled = false; } };
  const load = async () => { view = await api("GET", "/control/help-pages"); return view; };

  async function open() {
    if (!view) host.replaceChildren(waiting());
    // Coming back never throws away what is half written.
    const kept = form?.dirty() ? form : null;
    try { await load(); if (kept) form = kept; else form = write(); draw(); } catch (failure) { unread(host, "Help pages couldn’t be read", failure, open); }
  }

  /** Puts something in the form, after asking when something else is half written there. */
  async function start(given) {
    if (form.dirty() && !(await askYes("Leave the page you’re writing? What you typed goes.", { yes: "Leave it" }))) return;
    form = write(given);
    draw();
    form.node.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    form.first.focus({ preventScroll: true });
  }

  function draw() {
    const { looks, unhelpful, pages } = view;
    const said = trouble();
    const skip = (look) => press("Not for Help", "ghost", trying(said, async () => { await api("POST", "/control/help-pages/skip", { id: look.id }); await load(); draw(); say(`“${look.words}” is off the list. It comes back if a shop looks again.`); }));
    const left = [
      figureTile({ el }, { title: "Looked for, not found", figure: String(looks.length), tint: "lilac", lead: looks.length ? "Each one is a page you could write once, instead of an answer you write every time." : "Everything owners looked for this month had an answer." }),
      looks.length ? board({ el }, { title: "This month" }, rows({ el }, looks.map((look, i) => ({
        mark: "search", tint: "apricot", title: look.words, sub: lookWords(look), action: press("Write it", i ? "secondary" : "primary", () => start({ looks: [look.id], question: askedAs(look.words) }), { ariaLabel: `Write a page about ${look.words}` }),
        more: [el("p", { className: "cr-board-lead", textContent: look.names.join(", ") }), skip(look)],
      })), { label: "Looked for, not found", shown: 6 }), said) : null,
      unhelpful.length ? board({ el }, { title: "Didn’t help", aside: "Owners pressed No" }, rows({ el }, unhelpful.map((one) => {
        const page = view.pages.find((p) => p.id === one.pageId);
        return { mark: "file", tint: "sky", title: one.title, sub: `${one.no} of ${one.of} said it didn’t help`, action: press(page ? "Change it" : "Add to it", "secondary", () => start(page ? fromPage(page) : { about: one.id, question: one.title }), { ariaLabel: `${page ? "Change" : "Add to"} ${one.title}` }) };
      }), { label: "Didn’t help", shown: 4 })) : null,
    ].filter(Boolean);
    host.replaceChildren(...[
      view.on ? null : board({ el }, { title: "Your help pages are switched off", lead: "Shops see only the help that comes with Colophon. What you write is kept.", tint: "apricot" }, el("div", { className: "cr-card-actions" }, el("a", { className: "rp-btn rp-btn-secondary", href: "#flags", textContent: "Open Features" }))),
      pair({ el }, "even", el("div", { className: "cr-boards-stack cr-help-side" }, ...left), form.node),
      pages.length ? written(pages) : null,
    ].filter(Boolean));
  }

  const fromPage = (page) => ({ id: page.id, about: page.about, question: page.question, answer: page.text, questionFr: page.questionFr, answerFr: page.answerFr, place: page.place });

  function written(pages) {
    const said = trouble();
    const change = (work, words) => trying(said, async () => { await work(); await load(); draw(); say(words); });
    return board({ el }, { title: "In every shop’s Help", aside: plural(pages.filter((p) => p.on).length, "page") }, rows({ el }, pages.map((page) => ({
      mark: "file", tint: page.on ? "mint" : "paper", title: page.question, open: () => start(fromPage(page)),
      sub: [page.about ? "Added to an answer of ours" : null, page.votes ? `${page.helped} of ${page.votes} said it helped` : null, page.toTell.length ? `${plural(page.toTell.length, "shop")} to tell` : null].filter(Boolean).join(". ") || "Nobody has said yet whether it helped",
      level: page.on ? "good" : "none", words: page.on ? "In Help" : "Taken out",
      more: [el("div", { className: "cr-card-actions" },
        page.on && page.toTell.length ? press(`Tell the ${plural(page.toTell.length, "shop")} that looked`, "secondary", () => tell(page)) : null,
        press("Change it", "secondary", () => start(fromPage(page))),
        page.on ? press("Take it out", "ghost", change(() => api("POST", "/control/help-pages/state", { id: page.id, on: false }), "It’s out of Help. The words are kept here."))
          : press("Put it back", "secondary", change(() => api("POST", "/control/help-pages/state", { id: page.id, on: true }), "It’s back in every shop’s Help.")),
        press("Remove it", "ghost", async (b) => { if (await askYes(`Remove “${page.question}” for good?`, { yes: "Remove it", danger: true })) await change(() => api("POST", "/control/help-pages/remove", { id: page.id }), "The page is gone.")(b); }))],
    })), { label: "Pages you wrote", shown: 8 }), said);
  }

  /** The form, and what it says once the page is in Help. `given` is a page of yours, a search, or one of our answers. */
  function write(given = {}) {
    const question = el("input", { className: "rp-input", maxLength: 140, value: given.question ?? "", placeholder: "Can I offer gift wrapping?", disabled: Boolean(given.about) });
    const answer = el("textarea", { className: "rp-input", rows: 8, maxLength: 6000, value: given.answer ?? "" });
    const answerFr = el("textarea", { className: "rp-input", rows: given.answerFr ? 6 : 2, maxLength: 6000, lang: "fr", value: given.answerFr ?? "", placeholder: "Left empty, French shops see the English one." });
    const questionFr = el("input", { className: "rp-input", maxLength: 140, lang: "fr", value: given.questionFr ?? "" });
    const titleFr = field("The question in French", questionFr);
    const french = () => { titleFr.hidden = Boolean(given.about) || !answerFr.value.trim(); if (answerFr.value.trim()) answerFr.rows = 6; };
    answerFr.addEventListener("input", french);
    french();
    const isWeb = Boolean(given.place) && !view.places.some((p) => p.id === given.place);
    const place = el("select", { className: "rp-select" }, el("option", { value: "", textContent: "Nowhere, the answer is enough" }), ...view.places.map((p) => el("option", { value: p.id, textContent: p.words })), el("option", { value: OTHER, textContent: "Other, a web address" }));
    place.value = isWeb ? OTHER : given.place ?? "";
    const web = el("input", { className: "rp-input", type: "url", maxLength: 300, placeholder: "https://", value: isWeb ? given.place : "" });
    const webField = field("The web address", web);
    const other = () => { webField.hidden = place.value !== OTHER; };
    place.addEventListener("change", () => { other(); if (!webField.hidden) web.focus(); });
    other();
    const values = () => ({ question: question.value.trim(), answer: answer.value.trim(), questionFr: questionFr.value.trim(), answerFr: answerFr.value.trim(), place: place.value === OTHER ? web.value.trim() : place.value });
    const before = JSON.stringify(values());
    let done = false;
    const said = trouble();
    const shops = view.looks.filter((l) => given.looks?.includes(l.id)).reduce((sum, l) => sum + l.reach, 0);
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: given.id ? "Save it" : "Put it in Help" });
    const node = el("form", { className: "cr-tile cr-help-form", noValidate: true },
      el("div", { className: "cr-board-head" }, el("h2", { textContent: given.id ? "Change the page" : given.about ? "Add to an answer" : "New help page" }), given.id || given.about || given.looks ? press("Start over", "ghost", () => start()) : null),
      field(given.about ? "Goes under our own answer to" : "What owners look for", question),
      field(given.about ? "What to add" : "The answer", answer, "Leave a line between paragraphs. Start a line with 1. for a step."),
      titleFr, field("In French", answerFr), field("Take them to", place), webField, said,
      el("div", { className: "cr-card-actions" }, go, press("See how it looks", "secondary", () => look(values(), given))),
      shops ? el("p", { className: "cr-board-lead", textContent: `${shops === 1 ? "The shop that looked" : `The ${shops} shops that looked`} can get an email saying it’s there.` }) : null);
    node.addEventListener("submit", async (event) => {
      event.preventDefault();
      await trying(said, async () => {
        const { id } = await api("POST", "/control/help-pages/save", { id: given.id ?? null, about: given.about ?? null, looks: given.looks ?? [], ...values() });
        done = true;
        await load();
        const page = view.pages.find((p) => p.id === id);
        form = landed(page, Boolean(given.id));
        draw();
        form.first.focus({ preventScroll: true });
        say(given.id ? "Saved. Every shop sees the new words." : "It’s in every shop’s Help.");
      })(go);
      if (done) go.disabled = false;
    });
    return { node, first: given.about ? answer : question, dirty: () => !done && JSON.stringify(values()) !== before };
  }

  /** What stands in the form's place once the page is in Help. */
  function landed(page, changed) {
    const more = press("Write another", page.toTell.length ? "secondary" : "primary", () => start());
    const tellThem = page.toTell.length ? press(`Tell the ${plural(page.toTell.length, "shop")} that looked`, "primary", () => tell(page)) : null;
    const node = el("section", { className: "cr-tile cr-board-tile cr-help-form cr-help-done", dataset: { tint: "mint" } },
      el("h2", { textContent: changed ? "Saved" : "It’s in Help" }),
      el("p", { className: "cr-board-lead", textContent: `“${page.question}” ${view.on ? "is in every shop’s Help now." : "waits here until you switch your help pages on."}` }),
      el("div", { className: "cr-card-actions" }, tellThem, more));
    return { node, first: tellThem ?? more, dirty: () => false };
  }

  /** The page as an owner reads it. */
  function look(values, given) {
    const { answer, steps } = partsOf(values.answer);
    const goes = view.places.find((p) => p.id === values.place);
    openDrawer("How it looks", null, [el("article", { className: "cr-help-look" },
      el("h3", { textContent: values.question || "What owners look for" }),
      given.about ? el("p", { className: "cr-board-lead", textContent: "Our own answer stays, and this comes after it." }) : null,
      ...(answer.length || steps ? answer.map((words) => el("p", { textContent: words })) : [el("p", { className: "cr-board-lead", textContent: "The answer shows here once you write it." })]),
      steps ? el("ol", {}, ...steps.map((words) => el("li", { textContent: words }))) : null,
      goes || values.place ? el("span", { className: "rp-btn rp-btn-primary", textContent: goes ? `Open ${goes.words.replace(/^Settings, /, "")}` : "Open the page" }) : null)].filter(Boolean)).classList.add("cr-fix");
  }

  function tell(page) {
    const mine = me() || "Colophon";
    const words = el("textarea", { className: "rp-input", rows: 11, maxLength: 3000, value: lookedWords(page.question, mine) });
    const french = page.toTell.some((s) => s.french) ? el("textarea", { className: "rp-input", rows: 11, maxLength: 3000, lang: "fr", value: lookedWords(page.questionFr || page.question, mine, true) }) : null;
    const said = trouble();
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: `Send to ${plural(page.toTell.length, "shop")}` });
    const box = el("form", { className: "cr-write", noValidate: true },
      el("p", { className: "rp-hint", textContent: `${page.toTell.map((s) => s.name).join(", ")}. Each gets it on its own, and can answer you.` }),
      field(french ? "In English" : "Your letter", words), french ? field("In French, for the shops that read it", french) : null, said, el("div", { className: "cr-write-foot" }, go));
    box.addEventListener("submit", async (event) => {
      event.preventDefault();
      await trying(said, async () => {
        const done = await api("POST", "/control/help-pages/tell", { id: page.id, words: words.value, wordsFr: french?.value ?? "" });
        await load();
        if (!form.dirty()) form = write();
        draw();
        if (done.failed.length) throw new Error(`${done.told ? `${plural(done.told, "shop")} told. ` : ""}${done.failed.map((f) => f.name).join(", ")} couldn’t be written to. Send again to try only those.`);
        closeDrawer();
        say(`${plural(done.told, "shop")} told.`);
      })(go);
    });
    openDrawer("Tell them it’s in Help", null, [box]).classList.add("cr-fix");
  }

  return { open };
}
