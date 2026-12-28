// Writing an email to shops on the email itself (Messages › Write): press any part to change it, move it or take
// it out, and beside it who gets it, when, and how. Every change is kept a moment later. The blocks are letterView.js,
// the rules letterWords.js, and the real email services/email/letterParts.js.
import { ARTWORK, TINTS, artSrc } from "../artwork.js";
import { FRENCH_FIELDS, HOME_DAYS, LETTER_COLOURS, MAX_BLOCKS, MAX_SUBJECT, MOMENTS, MOST_ANSWERS, LEFT_OUT_WORDS, blocksFor, goesTo, isService, leftOut, missing, momentNamed, reaches, toWaiting, whoWords } from "../letterWords.js";
import { drawBlock, wordsFrom, wordsInto } from "./letterView.js";
import { autoWords, backLine, faces, leftOutLines, letterButton as button, nameOfLetter, plural, readersOf, readersWords, whenWords } from "./lettersUi.js";
import { icon } from "./todayUi.js";
import { rows } from "./rows.js";
import { face } from "./tiles.js";

const ADD = [["words", "Words", "text"], ["photo", "Photo", "image"], ["button", "Button", "press"], ["two", "Two things", "grid"], ["ask", "A question", "chat"], ["website", "Their website", "shop"], ["numbers", "Their numbers", "chart"]];
const NAMES = { tile: "Headline", words: "Words", photo: "Photo", button: "Button", two: "Two things", ask: "Question", website: "Their website", numbers: "Their numbers" };
const COLOUR_WORDS = { sky: "Blue", mint: "Green", apricot: "Orange", lilac: "Purple", paper: "White" };
const QUICK = ["every", "products", "bookings", "trial", "nosale", "waiting"];
const FEW_FROM = 5; // letters.js: a few first only makes sense with more than this
const NOTICES = { "price-rise": "A price rise", "new-helper": "A new helper company", "terms-change": "A change to the terms" };
const SAVE_AFTER = 700;
const today = (more = 0) => { const d = new Date(Date.now() + more * 86_400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const newBlock = (kind) => ({ id: Math.random().toString(36).slice(2, 9), kind, ...({ words: { text: "" }, photo: { photo: null, alt: "" }, button: { words: "Have a look", to: "catalog" }, two: { items: [{ title: "", text: "", art: "tag", tint: "lilac" }, { title: "", text: "", art: "parcel", tint: "apricot" }] }, website: { text: "" }, ask: { text: "", answers: ["", ""] }, numbers: { month: "last" }, tile: { title: "", art: "gift", tint: "sky" } })[kind] });

/** A photo made small enough to send, as a JPEG address. */
export async function mailPhoto(file, most = 600_000) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1120 / image.width, 1600 / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const pen = canvas.getContext("2d");
  pen.fillStyle = "white"; // a clear background would come out black
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.86, 0.74, 0.6, 0.45]) { const src = canvas.toDataURL("image/jpeg", quality); if (src.length <= most) return src; }
  throw new Error("too large");
}

/**
 * The writer. `ask`: { save(letter), test(shopId), send(count), photo(src), address(text), uses(place) }; `say(words)`
 * is the status line; `onPhone` says when the page is phone wide; `openPanel(title, body)` is the side panel.
 * Returns { nodes, leave() } — leave() keeps what isn't kept yet.
 */
export function buildWriter({ el, letter, view, users = [], ask, askYes, say, openPanel, onSent, onDrop }) {
  const must = letter.start === "must";
  const service = isService(letter);
  let shops = readersOf(letter, view);
  const chosen = () => reaches(letter.who, shops, users);
  const readers = () => (letter.byEmail ? chosen().filter((s) => !leftOut(letter, s)) : chosen().filter((s) => s.home));
  // Shown as a shop with a picture and orders, when one gets it, so the parts filled in for each shop show what they do.
  const best = (list) => [...list].sort((a, b) => (Boolean(b.picture) + Object.values(b.months ?? {}).some((m) => m?.orders)) - (Boolean(a.picture) + Object.values(a.months ?? {}).some((m) => m?.orders)))[0];
  let shown = best(chosen()) ?? best(shops.filter((s) => !s.test)) ?? shops[0] ?? null;
  let picked = null;
  let phone = false;
  let askAddress = view.askAddress && !service;

  // ── Keeping it. ──
  const kept = el("span", { className: "cr-letter-kept", role: "status", textContent: letter.kept ? "Saved" : "" });
  let timer = null;
  let dirty = false;
  let going = Promise.resolve();
  const save = () => {
    clearTimeout(timer);
    timer = null;
    if (!dirty) return going;
    dirty = false;
    kept.textContent = "Saving…";
    going = going.catch(() => {}).then(() => ask.save(letter)).then(() => { letter.kept = true; if (!dirty) kept.textContent = "Saved"; }, (failure) => { dirty = true; kept.textContent = "Not saved"; say(failure.message); throw failure; });
    going.catch(() => {});
    return going;
  };
  const changed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(save, SAVE_AFTER); };

  // ── The top. ──
  const title = el("h1", { className: "cr-letter-title" });
  const send = button({ el }, "", "ink", () => sendIt());
  const test = button({ el }, "Send me a test", "outline", async () => {
    const problem = missing(letter);
    if (problem) return stuck(problem);
    test.disabled = true;
    try { await save(); const { as } = await ask.test(shown?.shopId); say(`On its way to you, as ${as} would get it.`); } catch (failure) { say(failure.message); }
    test.disabled = false;
  });
  const drop = el("button", { type: "button", className: "cr-letter-bin", ariaLabel: "Throw this one away", title: "Throw away" }, icon("bin", 19));
  drop.addEventListener("click", () => onDrop(() => { clearTimeout(timer); dirty = false; }));
  const head = el("div", { className: "cr-letter-top" }, el("div", {}, backLine({ el }, letter.auto ? "Sends by itself" : "Messages", letter.auto ? "#messages-auto" : "#messages"), title), el("div", { className: "cr-letter-acts" }, kept, letter.auto && letter.got ? el("a", { className: "cr-link-btn", href: `#messages/${letter.id}/result`, textContent: "How it did" }) : null, drop, test, send));
  const foot = el("div", { className: "cr-letter-foot" });

  /** Says what is missing, and puts the cursor there. */
  function stuck(problem) {
    say(problem);
    const at = /address/.test(problem) ? side.querySelector(".cr-letter-address input") : /subject/i.test(problem) ? subject : /photo/i.test(problem) ? null : mail.querySelector(".cr-epost-title.is-empty, .cr-epost-two b.is-empty, .cr-epost-button.is-empty, .cr-epost-text.is-empty");
    at?.focus();
  }
  async function sendIt() {
    const problem = missing(letter) ?? (!letter.byEmail && !letter.onHome && !letter.onBar ? "Choose at least one way for it to reach them." : null) ?? (askAddress && letter.byEmail ? "Add your mailing address first. It goes at the foot of every news email." : null)
      ?? (letter.when.day && letter.when.day < today() ? "That day has gone. Pick another one." : null);
    if (problem) return stuck(problem);
    const list = chosen();
    const n = readers().length;
    if (letter.auto) {
      if (!(await askYes(`Turn on “${letter.subject}”? It goes ${autoWords(letter.auto).toLowerCase()}, once each, from today on. Nobody hears about anything from before.`, { yes: "Turn it on" }))) return;
      send.disabled = true;
      try { dirty = true; await save(); await onSent(await ask.auto()); } catch (failure) { say(failure.message); send.disabled = false; }
      return;
    }
    const where = [letter.onHome ? "their Home" : null, letter.onBar ? "the top of their admin" : null].filter(Boolean).join(" and ");
    const homes = where ? `${where} in ${plural(list.filter((s) => s.home).length, "shop")}` : "";
    const how = `“${letter.subject}” goes ${[letter.byEmail && n ? `to ${toWaiting(letter) ? plural(n, "person", "people") : plural(n, "owner")} by email` : null, homes ? `on ${homes}` : null].filter(Boolean).join(", and ")}`;
    const out = leftOutLines(letter, list);
    const few = letter.first && list.length > FEW_FROM ? " A few get it first, and the rest wait for your yes." : "";
    const undo = letter.when.day ? "You can hold it until then." : `It leaves in ${plural(view.undoMinutes, "minute")}, and you can stop it until then.`;
    if (!(await askYes(`${how}${letter.when.day ? `, ${whenWords(letter.when)}` : ""}.${out.length ? ` ${out.join(", and ")}, so ${homes ? "they only see it in their shop" : "they don’t get it"}.` : ""}${few} ${undo}`, { yes: letter.when.day ? "Yes, send it then" : "Yes, send it" }))) return;
    send.disabled = true;
    try { dirty = true; await save(); await onSent(await ask.send(list.length)); } catch (failure) { say(failure.message); send.disabled = false; }
  }

  // ── Words that can be written in. ──
  const edit = (node, get, set, placeholder, { line = false } = {}) => {
    node.contentEditable = "plaintext-only";
    if (node.contentEditable !== "plaintext-only") node.contentEditable = "true";
    node.spellcheck = true;
    node.role = "textbox";
    node.ariaLabel = placeholder;
    node.dataset.empty = placeholder;
    const mark = () => node.classList.toggle("is-empty", !wordsFrom(node).trim());
    wordsInto({ el }, node, get(), shown);
    mark();
    node.addEventListener("input", () => { set(wordsFrom(node)); mark(); changed(); });
    node.addEventListener("keydown", (event) => { if (event.key === "Enter" && (line || !node.classList.contains("cr-epost-text"))) event.preventDefault(); });
    // Pasted words come in plain, also where the browser has no plain boxes.
    node.addEventListener("paste", (event) => { event.preventDefault(); const text = event.clipboardData.getData("text/plain"); document.execCommand("insertText", false, node.classList.contains("cr-epost-text") ? text : text.replace(/\s+/g, " ")); });
    return node;
  };

  // ── The email. ──
  const subject = edit(el("div", { className: "cr-letter-subject" }), () => letter.subject, (v) => { letter.subject = v.replace(/\s+/g, " ").slice(0, MAX_SUBJECT); title.textContent = nameOfLetter(letter); }, "Write the subject", { line: true });
  const line = edit(el("div", { className: "cr-letter-line" }), () => letter.line, (v) => { letter.line = v.replace(/\s+/g, " ").slice(0, 160); }, "And the line they see after it", { line: true });
  const sizes = el("div", { className: "cr-letter-sizes", role: "group", ariaLabel: "See it on" }, ...[["desk", "A computer", false], ["phone", "A phone", true]].map(([mark, words, on]) => {
    const b = el("button", { type: "button", ariaLabel: words, title: words, ariaPressed: String(on === phone) }, icon(mark, 18));
    b.addEventListener("click", () => { phone = on; for (const other of sizes.children) other.setAttribute("aria-pressed", String(other === b)); mail.dataset.phone = String(phone); });
    return b;
  }));
  const mail = el("div", { className: "cr-epost cr-epost-live", dataset: { phone: "false" } });
  const seenAs = el("select", { className: "rp-select", ariaLabel: "Shown as" });
  seenAs.addEventListener("change", () => { shown = shops.find((s) => s.shopId === seenAs.value) ?? shown; subject.replaceChildren(); wordsInto({ el }, subject, letter.subject, shown); wordsInto({ el }, line, letter.line, shown); drawMail(); });

  const move = (at, by) => { const [b] = letter.blocks.splice(at, 1); letter.blocks.splice(at + by, 0, b); changed(); drawMail(); mail.querySelector(`[data-id="${b.id}"] .cr-epost-tools button`)?.focus(); };
  const tool = (mark, words, run, off = false) => { const b = el("button", { type: "button", ariaLabel: words, title: words, disabled: off }, icon(mark, 18)); b.addEventListener("click", (event) => { event.stopPropagation(); run(); }); return b; };

  /** Colours and drawings for a coloured tile. */
  function looks(item, redraw) {
    const colours = el("div", { className: "cr-epost-colours", role: "group", ariaLabel: "Colour" }, ...LETTER_COLOURS.map((tint) => {
      const b = el("button", { type: "button", ariaLabel: COLOUR_WORDS[tint], title: COLOUR_WORDS[tint], ariaPressed: String(item.tint === tint), dataset: { tint } });
      b.addEventListener("click", () => { item.tint = tint; changed(); redraw(); });
      return b;
    }));
    const pics = button({ el }, item.art ? "Change the drawing" : "Add a drawing", "plain", () => openPanel("Choose a drawing", [drawings(item, redraw)]));
    return [colours, pics];
  }
  function drawings(item, redraw) {
    const grid = el("div", { className: "cr-art-grid" });
    const choose = (id) => { item.art = id; changed(); redraw(); openPanel(null); };
    for (const { id, name } of ARTWORK) {
      const b = el("button", { type: "button", ariaPressed: String(item.art === id), dataset: { tint: item.tint } }, el("img", { src: artSrc(id, item.tint), alt: "", loading: "lazy" }), el("span", { textContent: name }));
      b.addEventListener("click", () => choose(id));
      grid.append(b);
    }
    return el("div", {}, button({ el }, "No drawing", "outline", () => choose(null)), grid);
  }
  const redrawOne = (block) => () => { const at = mail.querySelector(`[data-id="${block.id}"]`); at?.replaceWith(blockNode(block)); };

  /** What the picked block can change besides its words. */
  function options(block) {
    const box = el("div", { className: "cr-epost-options" });
    const redraw = redrawOne(block);
    const insert = (id, words) => { const b = button({ el }, words, "plain"); b.addEventListener("pointerdown", (event) => event.preventDefault()); b.addEventListener("click", () => putIn(block, id)); return b; };
    if (block.kind === "tile") box.append(...looks(block, redraw));
    if (["words", "website"].includes(block.kind)) box.append(insert("name", "Put in their name"), insert("shop", "Put in the shop’s name"));
    if (block.kind === "two") block.items.forEach((item, i) => box.append(el("div", { className: "cr-epost-option-row" }, el("span", { textContent: i ? "Right" : "Left" }), ...looks(item, redraw))));
    if (block.kind === "numbers") box.append(el("div", { className: "cr-picks", role: "group", ariaLabel: "Which month" }, ...[["last", "Last month"], ["this", "This month so far"]].map(([id, words]) => { const b = el("button", { type: "button", ariaPressed: String(block.month === id), textContent: words }); b.addEventListener("click", () => { block.month = id; changed(); redraw(); }); return b; })));
    if (block.kind === "button") {
      const other = goesTo(block.to)?.startsWith("https://") || block.other;
      const to = el("select", { className: "rp-select", ariaLabel: "What it opens" }, ...view.places.map((p) => el("option", { value: p.id, textContent: `Opens ${p.words}`, selected: p.id === block.to })), el("option", { value: "other", textContent: "Other: a web address", selected: Boolean(other) }));
      const web = el("input", { className: "rp-input", type: "url", placeholder: "https://", ariaLabel: "Web address", value: other ? String(block.to ?? "") : "", hidden: !other });
      to.addEventListener("change", () => { block.other = to.value === "other"; block.to = block.other ? web.value.trim() || null : to.value; web.hidden = !block.other; if (block.other) web.focus(); changed(); });
      web.addEventListener("input", () => { block.to = web.value.trim(); changed(); });
      box.append(to, web);
    }
    if (block.kind === "ask") {
      const n = block.answers.length;
      box.append(...[n < MOST_ANSWERS ? ["Add an answer", () => block.answers.push("")] : null, n > 2 ? ["Take out the last answer", () => block.answers.pop()] : null].filter(Boolean).map(([words, run]) => button({ el }, words, "plain", () => { run(); changed(); redraw(); })));
    }
    if (block.kind === "photo") {
      const file = el("input", { type: "file", accept: "image/*", hidden: true });
      file.addEventListener("change", async () => {
        if (!file.files[0]) return;
        try { const src = await mailPhoto(file.files[0]); const { photo } = await ask.photo(src); block.photo = photo; block.src = src; changed(); redraw(); } catch (failure) { say(failure.status ? failure.message : "That file wouldn’t open as a photo. Try another one."); }
        file.value = "";
      });
      const alt = el("input", { className: "rp-input", maxLength: 160, value: block.alt, placeholder: "What’s in the photo", ariaLabel: "What’s in the photo, for people who can’t see it" });
      alt.addEventListener("input", () => { block.alt = alt.value; changed(); });
      box.append(button({ el }, block.photo ? "Use another photo" : "Choose a photo", "plain", () => file.click()), file, alt);
    }
    return box.childElementCount ? box : null;
  }
  function putIn(block, id) {
    const node = mail.querySelector(`[data-id="${block.id}"] [role="textbox"]`);
    if (!node) return;
    const fill = el("span", { className: "cr-epost-fill", contentEditable: "false", dataset: { fill: id }, textContent: id === "name" ? shown?.owner || "their name" : shown?.name || "their shop" });
    const at = getSelection();
    if (at.rangeCount && node.contains(at.anchorNode)) { const range = at.getRangeAt(0); range.deleteContents(); range.insertNode(fill); range.setStartAfter(fill); range.collapse(true); at.removeAllRanges(); at.addRange(range); } else node.append(fill);
    node.classList.remove("is-empty");
    node.dispatchEvent(new Event("input"));
  }

  function pick(id) {
    if (picked === id) return;
    picked = id;
    for (const node of mail.querySelectorAll(".cr-epost-block")) dress(node, letter.blocks.find((b) => b.id === node.dataset.id));
  }
  /** The outline, the little bar and the options of the picked block. */
  function dress(node, block) {
    const on = block?.id === picked;
    node.toggleAttribute("data-picked", on);
    node.querySelector(":scope > .cr-epost-tools")?.remove();
    node.querySelector(":scope > .cr-epost-options")?.remove();
    if (!on) return;
    const at = letter.blocks.indexOf(block);
    node.prepend(el("div", { className: "cr-epost-tools", role: "toolbar", ariaLabel: NAMES[block.kind] }, tool("raise", "Move up", () => move(at, -1), at === 0), tool("down", "Move down", () => move(at, 1), at === letter.blocks.length - 1),
      tool("bin", "Take it out", () => { letter.blocks.splice(letter.blocks.indexOf(block), 1); picked = null; changed(); drawMail(); say(`${NAMES[block.kind]} taken out.`); })));
    const more = options(block);
    if (more) node.append(more);
  }
  function blockNode(block) {
    const month = block.kind === "numbers" && shown ? blocksFor({ ...letter, blocks: [block] }, { ...shown, picture: true })[0] : null;
    const node = el("div", { className: "cr-epost-block", tabIndex: -1, role: "group", ariaLabel: NAMES[block.kind], dataset: { id: block.id, kind: block.kind } }, drawBlock({ el }, block, { shop: shown, edit, month }));
    const inside = node.querySelector("[role=textbox]");
    if (!inside) node.tabIndex = 0; // a photo or a number has no words to land on
    node.addEventListener("focusin", () => pick(block.id));
    node.addEventListener("pointerdown", () => pick(block.id));
    dress(node, block);
    return node;
  }
  function drawMail() {
    title.textContent = nameOfLetter(letter);
    mail.replaceChildren(el("span", { className: "cr-epost-brand", textContent: "Colophon" }), ...letter.blocks.map(blockNode),
      el("p", { className: "cr-epost-foot" }, askAddress ? "Colophon, your mailing address." : "Colophon and your mailing address.", el("br"), service ? (must ? "Every shop gets this one." : "It’s about their shop, so it has no way to stop it.") : el("u", { textContent: toWaiting(letter) ? "Stop emails like this" : "Stop news like this" }), service ? "" : toWaiting(letter) ? ". We still write when their place comes up." : ". Bills and safety notes still come."));
    seenAs.replaceChildren(...shops.map((s) => el("option", { value: s.shopId, textContent: s.owner ? `${s.owner}, ${s.name}` : s.name, selected: s === shown })));
  }
  // Someone with no shop yet has no website or orders to show.
  const add = el("div", { className: "cr-letter-add", role: "group", ariaLabel: "Add to the email" }, ...ADD.filter(([kind]) => !toWaiting(letter) || !["website", "numbers"].includes(kind)).map(([kind, words, mark]) => {
    const b = el("button", { type: "button" }, icon(mark, 17), words);
    b.addEventListener("click", () => {
      if (letter.blocks.length >= MAX_BLOCKS) return say("That’s as long as one email gets. Take something out first.");
      const block = newBlock(kind);
      const after = letter.blocks.findIndex((x) => x.id === picked);
      letter.blocks.splice(after < 0 ? letter.blocks.length : after + 1, 0, block);
      picked = block.id;
      changed();
      drawMail();
      const node = mail.querySelector(`[data-id="${block.id}"]`);
      node.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      (node.querySelector("[role=textbox]") ?? node).focus({ preventScroll: true });
    });
    return b;
  }));
  // A press on the ground around the email lets go of the picked part.
  const canvas = el("div", { className: "cr-letter-canvas" },
    el("div", { className: "cr-letter-inbox" }, el("div", {}, subject, line), sizes), mail, add,
    shops.length > 1 ? el("label", { className: "cr-letter-as" }, el("span", { textContent: "Shown as" }), seenAs) : null);
  canvas.addEventListener("pointerdown", (event) => { if (!event.target.closest(".cr-epost-block, .cr-letter-add")) pick(null); });

  // ── Beside it. ──
  const side = el("div", { className: "cr-letter-side" });
  const tile = (words, ...kids) => el("section", { className: "cr-tile" }, words ? el("h2", { textContent: words }) : null, ...kids);
  const pill = (words, on, run) => { const b = el("button", { type: "button", ariaPressed: String(on), textContent: words }); b.addEventListener("click", run); return b; };
  const flip = (words, sub, on, run) => {
    const b = el("button", { type: "button", role: "switch", className: "cr-toggle", ariaChecked: String(on), ariaLabel: words }, el("span", { className: "cr-toggle-dot" }));
    b.addEventListener("click", () => { run(b.ariaChecked !== "true"); changed(); drawSide(); });
    return el("div", { className: "cr-letter-flip" }, el("div", {}, el("b", { textContent: words }), el("p", { textContent: sub })), b);
  };
  function drawSide() {
    const list = chosen();
    const out = leftOutLines(letter, list);
    const n = readers().length;
    const single = !letter.who.shopIds?.length && letter.who.groups?.length === 1 && QUICK.includes(letter.who.groups[0]) ? letter.who.groups[0] : null;
    const to = `#messages/${letter.id}/who`;
    const setGroup = (id) => {
      const before = toWaiting(letter);
      letter.who = { groups: [id], shopIds: [] };
      if (toWaiting(letter)) Object.assign(letter, { byEmail: true, onHome: false, onBar: false });
      changed();
      if (before !== toWaiting(letter)) { shops = readersOf(letter, view); shown = best(chosen()) ?? shops[0] ?? null; drawMail(); } if (!reaches(letter.who, shops, users).includes(shown)) { shown = best(reaches(letter.who, shops, users)) ?? shown; drawMail(); } drawSide(); };
    const count = el("div", { className: "cr-letter-count" }, faces({ el }, list), el("p", {}, el("b", { textContent: letter.auto ? `${readersWords(letter, list.length)} it could reach today` : toWaiting(letter) ? plural(n, "person", "people") : letter.byEmail ? `${plural(n, "owner")} by email` : plural(n, "shop") }), ...out.map((words) => el("span", { textContent: words }))),
      list.length && !letter.auto ? el("button", { type: "button", className: "cr-link-btn", textContent: "See everyone", onclick: () => openPanel("Who gets it", [everyone(list)]) }) : null);
    const who = tile("Who gets it", must ? el("p", { className: "cr-letter-note", textContent: "A change they must know goes to every shop, whatever they chose about news." }) : letter.auto?.when === "waiting" ? el("p", { className: "cr-letter-note", textContent: "Everyone who joins the waiting list from the day you turn it on, unless they stop the emails." }) : el("div", { className: "cr-picks" }, ...QUICK.filter((id) => id !== "waiting" || (!letter.auto && ((view.people.length && letter.start !== "service") || id === single))).map((id) => pill(view.groups.find((g) => g.id === id).words, id === single, () => setGroup(id))), pill("Other", !single, () => { location.hash = to; })),
      !single && !must ? el("p", { className: "cr-letter-note" }, el("b", { textContent: whoWords(letter.who, (id) => shops.find((s) => s.shopId === id)?.name ?? "") || "Nobody yet" })) : null, count);

    const day = el("input", { className: "rp-input", type: "date", min: today(), max: today(89), value: letter.when.day ?? today(1), ariaLabel: "Day" });
    const time = el("input", { className: "rp-input", type: "time", step: 900, value: letter.when.time ?? "09:00", ariaLabel: "Time" });
    const whenLine = el("b", { textContent: letter.when.day ? whenWords(letter.when) : "" });
    for (const input of [day, time]) input.addEventListener("change", () => { if (!day.value) return; letter.when = { day: day.value, time: time.value || "09:00" }; whenLine.textContent = whenWords(letter.when); changed(); drawSend(); });
    const when = tile("When", el("div", { className: "cr-picks" }, pill("Now", !letter.when.day, () => { letter.when = { now: true }; changed(); drawSide(); }), pill("Pick a time", Boolean(letter.when.day), () => { letter.when = { day: day.value, time: "09:00" }; changed(); drawSide(); })),
      letter.when.day ? el("div", { className: "cr-letter-when" }, el("div", {}, day, time), whenLine, el("p", { textContent: "In each shop’s own time" })) : null);

    let change = null;
    if (must) {
      const kind = el("select", { className: "rp-select" }, ...Object.entries(NOTICES).map(([id, words]) => el("option", { value: id, textContent: words, selected: letter.notice === id })), el("option", { value: "", textContent: "Other", selected: !letter.notice }));
      const from = el("input", { className: "rp-input", type: "date", min: today(), value: letter.takesEffect ?? "" });
      const note = el("p", { className: "cr-letter-note" });
      const paint = () => { note.textContent = letter.notice ? "The terms promise shops 30 days’ notice of this. The day is kept as your proof." : ""; from.closest("label").hidden = !letter.notice; if (letter.notice) from.min = today(31); };
      kind.addEventListener("change", () => { letter.notice = kind.value || null; changed(); paint(); });
      from.addEventListener("change", () => { letter.takesEffect = from.value || null; changed(); });
      change = tile("What changes", el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "It’s about" }), kind), el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "It starts on" }), from), note);
      paint();
    }
    const stay = el("select", { className: "rp-select", ariaLabel: "How long it stays" }, ...HOME_DAYS.map((d) => el("option", { value: d, textContent: `Stays up for ${plural(d, "day")}`, selected: d === (letter.homeDays ?? 30) })));
    stay.addEventListener("change", () => { letter.homeDays = Number(stay.value); changed(); });
    const how = letter.auto || toWaiting(letter) ? null : tile("How", must ? null : flip("Send it by email", service ? "From Colophon, to the owner" : "To owners who asked for news", letter.byEmail, (on) => { letter.byEmail = on; }), flip("Show it on their Home", "A card, until they close it", letter.onHome, (on) => { letter.onHome = on; }),
      must ? null : flip("Across the top of every page", "A line in their admin, for what can’t wait", letter.onBar, (on) => { letter.onBar = on; }), (letter.onHome || letter.onBar) && !must ? stay : null);
    const first = letter.auto || must || !letter.byEmail || list.length <= FEW_FROM ? null : tile(null, flip("Send to a few first", "The rest wait for a second yes", letter.first, (on) => { letter.first = on; }));
    const moment = letter.auto ? momentTile() : null;

    let address = null;
    if (askAddress && letter.byEmail) {
      const words = el("input", { className: "rp-input", placeholder: "PO Box 12, your town, postal code", autocomplete: "street-address", ariaLabel: "Your mailing address" });
      const keep = button({ el }, "Save", "ink", async () => { keep.disabled = true; try { await ask.address(words.value); askAddress = false; view.askAddress = false; say("Saved. It’s at the foot of every news email now."); drawMail(); drawSide(); } catch (failure) { say(failure.message); keep.disabled = false; } });
      address = el("section", { className: "cr-tile cr-letter-address", dataset: { tint: "apricot" } }, el("h2", { textContent: "Your mailing address" }), el("p", { textContent: "News emails must show one. A PO box is fine. You only do this once." }), el("div", {}, words, keep));
    }
    const french = list.filter((s) => s.language !== "en").length;
    const words = french ? tile(null, el("div", { className: "cr-letter-flip" }, el("div", {}, el("b", { textContent: "French words" }), el("p", { textContent: letter.fr?.subject ? "Written" : `${plural(french, "shop")} ${french === 1 ? "reads" : "read"} French` })), button({ el }, letter.fr?.subject ? "Change" : "Add", "outline", () => openPanel("French words", [frenchForm()])))) : null;
    side.replaceChildren(...[address, moment, who, change, letter.auto ? null : when, how, first, words].filter(Boolean));
    drawSend();
  }
  /** When one that sends itself goes: what happens in a shop, and how many days after. */
  function momentTile() {
    const pick = el("select", { className: "rp-select", ariaLabel: "What starts it" }, ...MOMENTS.filter((m) => m.id !== "waiting" || view.people.length || letter.auto.when === "waiting").map((m) => el("option", { value: m.id, textContent: m.words, selected: m.id === letter.auto.when })));
    const wait = el("input", { className: "rp-input", type: "number", min: 0, max: momentNamed(letter.auto.when).most, value: letter.auto.days, ariaLabel: "How many days after", inputMode: "numeric" });
    const said = el("b", { textContent: autoWords(letter.auto) });
    pick.addEventListener("change", () => {
      const m = momentNamed(pick.value);
      letter.auto = { when: m.id, days: m.days };
      const waiting = m.id === "waiting";
      if (waiting !== toWaiting(letter)) { letter.who = { groups: [waiting ? "waiting" : "every"], shopIds: [] }; if (waiting) letter.blocks = letter.blocks.filter((b) => !["website", "numbers"].includes(b.kind)); shops = readersOf(letter, view); shown = best(chosen()) ?? shops[0] ?? null; drawMail(); }
      changed();
      drawSide();
    });
    wait.addEventListener("input", () => { const m = momentNamed(letter.auto.when); letter.auto = { ...letter.auto, days: Math.min(m.most, Math.max(0, Math.round(Number(wait.value)) || 0)) }; said.textContent = autoWords(letter.auto); changed(); });
    return tile("When it sends", pick, el("label", { className: "cr-letter-days" }, wait, el("span", { textContent: "days later" })), el("div", { className: "cr-letter-when" }, said, el("p", { textContent: "Once each, in the daytime where they are" })));
  }
  /** Everyone chosen, and why any of them is left out. */
  function everyone(list) {
    const bits = list.map((s) => ({ s, why: leftOut(letter, s) })).sort((a, b) => Number(Boolean(a.why)) - Number(Boolean(b.why)) || a.s.name.localeCompare(b.s.name));
    const inShop = letter.onHome || letter.onBar || must;
    return rows({ el }, bits.map(({ s, why }) => ({ ...(s.person ? { picture: face({ el }, s.name) } : { shop: { name: s.name, website: s.website } }), title: s.name, level: why ? "none" : "good", sub: why ? LEFT_OUT_WORDS[why][0].replace(/^./, (c) => c.toUpperCase()) : null, words: why ? (inShop && s.home ? "In their shop only" : "Left out") : letter.byEmail ? "Gets the email" : "In their shop" })), { label: "Who gets it", shown: 50 });
  }
  function drawSend() {
    const n = letter.byEmail ? readers().length : chosen().filter((s) => s.home).length;
    const seen = (letter.onHome || letter.onBar) && chosen().some((s) => s.home);
    const words = letter.auto ? "Turn it on" : toWaiting(letter) ? `Send to ${plural(n, "person", "people")}` : letter.byEmail && n ? `Send to ${n === chosen().length || !n ? plural(n, "shop") : plural(n, "owner")}` : `Show it in ${plural(chosen().filter((s) => s.home).length, "shop")}`;
    send.textContent = words;
    const off = !n && !seen && !letter.auto;
    send.disabled = off;
    const again = button({ el }, "Test to me", "outline", () => test.click());
    const go = button({ el }, words, "ink", () => send.click(), { disabled: off });
    foot.replaceChildren(again, go);
  }

  /** Every line of the letter beside its French. */
  function frenchForm() {
    letter.fr ??= { subject: "", line: "", blocks: {} };
    const fr = letter.fr;
    const field = (english, value, set, long = false) => {
      const input = el(long ? "textarea" : "input", { className: long ? "rp-textarea" : "rp-input", value: value ?? "", ...(long ? { rows: 5 } : {}), lang: "fr" });
      input.addEventListener("input", () => { set(input.value); changed(); });
      return el("label", { className: "rp-field" }, el("span", { className: "cr-french-from", textContent: english }), input);
    };
    const fields = [field(letter.subject || "Subject", fr.subject, (v) => { fr.subject = v; }), letter.line ? field(letter.line, fr.line, (v) => { fr.line = v; }) : null];
    for (const block of letter.blocks) {
      if (block.kind === "ask") block.answers.forEach((words, i) => { const mine = ((fr.blocks[block.id] ??= {}).answers ??= []); if (words) fields.push(field(words, mine[i], (v) => { mine[i] = v; })); });
      if (block.kind === "two") block.items.forEach((item, i) => {
        const mine = ((fr.blocks[block.id] ??= { items: [{}, {}] }).items[i] ??= {});
        for (const key of ["title", "text"]) if (item[key]) fields.push(field(item[key], mine[key], (v) => { mine[key] = v; }));
      });
      else for (const key of FRENCH_FIELDS[block.kind] ?? []) if (block[key]) fields.push(field(block[key], fr.blocks[block.id]?.[key], (v) => { (fr.blocks[block.id] ??= {})[key] = v; }, key === "text" && block.kind === "words"));
    }
    return el("div", { className: "cr-french" }, el("p", { textContent: "Leave a line empty and it goes in English. {name} and {shop} are filled in for you." }), ...fields.filter(Boolean), button({ el }, "Done", "ink", () => { openPanel(null); drawSide(); }));
  }

  // The colours a tile can have are the drawings' own.
  for (const tint of LETTER_COLOURS) if (!TINTS[tint]) throw new Error(`no colour called ${tint}`);
  drawMail();
  drawSide();
  return { nodes: [head, el("div", { className: "cr-letter-desk" }, canvas, side), foot], leave: () => (dirty ? save() : going), letter };
}
