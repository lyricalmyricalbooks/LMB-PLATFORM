// Go through your day (control-room/day.js): the to-do list one thing at a time, over the whole screen. The left tile
// says what happened, the right one what can be done; one button does what is ticked and brings the next. It ends with
// what you did. Pure DOM through what the page passes in: every press goes through the same code as the Fix it panel,
// the Inbox and the Starter websites page.
import { buildDeck, endLine, goWords, namesOf, noteOf, numberWord, optionsOf, questionCard, restsAfterNote } from "../day.js";
import { shopPicture } from "../shopPicture.js";
import { buildNote } from "./fixPanel.js";
import { answerBox } from "./inboxUi.js";
import { drawing, mark } from "./tiles.js";
import { icon } from "./todayUi.js";

/** What the last tile says about each open kind of thing, when it has no shop to show. */
const ART = { inbox: ["letterbox", "sky"], card: ["card", "apricot"], shops: ["street", "lilac"], clock: ["bill", "sky"], flag: ["finder", "apricot"], run: ["belt", "sky"] };
const WEEK = 7 * 86_400_000;
const REST_KEY = "cr:day-websites-later";

/**
 * createDayPage(room) -> { open, update, away }
 *   room.items()                 today's to-do items, or null before the first answer
 *   room.starters()              starter websites waiting for a yes
 *   room.ticket(id)              one question, or null when it is answered
 *   room.context(item)           what the Fix it panel gets: run, ask, go, send, me
 *   room.later(item, days)       puts an item aside -> true, or false when it can't be
 *   room.answer(ticket, body, requestId), room.draft(ticket, show), room.answerOf(ticket)
 *   room.turnOn(ids)             shows those starter websites to shops
 *   room.changed()               something was done: Today reads again
 */
export function createDayPage({ el, button, host, bar, pill, room }) {
  let deck = null; // { cards, at, began, log, looked }
  let shown = ""; // the card on the page now, so a refresh never takes the words out from under you

  const websitesRest = () => { try { return Number(localStorage.getItem(REST_KEY)) > Date.now(); } catch { return false; } };
  const start = () => {
    deck = { cards: buildDeck({ items: room.items(), starters: websitesRest() ? [] : room.starters() }), at: 0, began: Date.now(), log: [], looked: "" };
    shown = "";
  };
  const itemOf = (card) => room.items().find((item) => item.key === card.itemKey) ?? null;
  /** Whether a card still has something to do: it may have been settled since the list was read, or by the one before it. */
  const waits = (card) => (card.kind === "websites" ? room.starters().length > 0 : card.kind === "question" ? Boolean(room.ticket(card.ticketId)) : Boolean(itemOf(card)));
  const log = (entry) => deck.log.push(entry);

  function next() {
    deck.at += 1;
    deck.looked = "";
    draw();
    host.querySelector("h2")?.focus();
  }

  // ── The pieces every card is made of. ──
  const steps = () => bar.replaceChildren(...(deck?.cards.length ? [
    el("span", { className: "cr-day-bar", ariaHidden: "true" }, ...deck.cards.map((_, i) => el("i", { dataset: i < deck.at ? { done: "" } : i === deck.at ? { now: "" } : {} }))),
    el("p", { textContent: deck.at < deck.cards.length ? `${deck.at + 1} of ${deck.cards.length}` : "All done" })] : []));
  const about = ({ tint, kicker, title, words, picture }) => el("section", { className: "cr-day-about", dataset: { tint } },
    el("div", {}, kicker ? el("p", { className: "cr-day-kicker", textContent: kicker }) : null, el("h2", { tabIndex: -1, textContent: title }), words ? el("p", { textContent: words }) : null),
    el("div", { className: "cr-day-picture", ariaHidden: "true" }, picture));
  const layout = (left, right, foot) => host.replaceChildren(el("div", { className: "cr-day-card" }, left, right), el("div", { className: "cr-day-foot" }, ...foot.filter(Boolean)));
  const quiet = (words, run) => { const b = button(words, "secondary"); b.classList.add("cr-outline"); b.addEventListener("click", run); return b; };
  /** "Later": it rests until tomorrow, or stays on the list when it can't. */
  const laterButton = (item, name) => quiet("Later", async (event) => {
    event.currentTarget.disabled = true;
    const aside = await room.later(item, 1).catch(() => false);
    log({ later: true, name });
    next();
    // Today's list drops what was put aside, or it would be asked again the next time through.
    if (aside) room.changed();
  });
  const isLast = () => deck.at === deck.cards.length - 1;

  /** One thing to tick: a whole row that presses. `onFlip` hears the new state. */
  function tick({ title, words, on, onFlip, picture = null }) {
    const said = el("span", { className: "cr-day-said", role: "status" });
    const row = el("button", { type: "button", className: "cr-day-tick", role: "checkbox", ariaChecked: String(on) },
      el("i", { ariaHidden: "true" }, icon("check", 15)), picture, el("span", {}, el("b", { textContent: title }), words ? el("small", { textContent: words }) : null, said));
    row.addEventListener("click", () => { const to = row.getAttribute("aria-checked") !== "true"; row.setAttribute("aria-checked", String(to)); onFlip(to); });
    return { row, say: (text, tone = "") => { said.textContent = text; said.dataset.tone = tone; }, settle: () => { row.disabled = true; row.dataset.done = ""; }, uncheck: () => row.setAttribute("aria-checked", "false") };
  }

  // ── Something wrong at a shop. ──
  function drawFix(card, item) {
    const context = room.context(item);
    const who = item.owner || "the owner";
    const written = noteOf(item);
    const ticket = item.about ? item.tickets[0] : null;
    // `ready` are the steps the note may speak of as done: ticked now, or done already. A step that fails leaves it.
    const options = optionsOf(item).map((option) => ({ ...option, done: false }));
    const ready = new Set(options.filter((o) => o.on).map((o) => o.step.do));
    const results = [];
    let sent = false;
    let noteOn = Boolean(written);

    const note = buildNote({ el, button, item, me: context.me, written, ticket, done: ready, send: context.send, foot: false });
    note.box.querySelector("h3").remove();
    note.box.hidden = !noteOn;
    const go = button("", "primary");
    const relabel = () => { go.textContent = goWords({ steps: options.filter((o) => o.on && !o.done).length, note: noteOn && !sent, last: isLast() && (noteOn || !ticket) }); };

    const list = [];
    for (const option of options) {
      if (option.about && option.about !== list.at(-1)?.about) list.push({ about: option.about, node: el("h3", { className: "cr-day-also", textContent: option.about }) });
      option.tick = tick({ title: option.title, words: option.words, on: option.on, onFlip: (on) => {
        option.on = on;
        if (on) ready.add(option.step.do); else ready.delete(option.step.do);
        if (written) note.write();
        relabel();
      } });
      list.push({ about: option.about, node: option.tick.row });
    }
    if (list.some(({ about: other }) => other)) list.push({ about: "note", node: el("h3", { className: "cr-day-also", textContent: `Tell ${who}` }) });
    const noteTick = tick({ title: ticket ? `Answer ${who}` : `Write to ${who}`, words: ticket ? `They asked about it, so this goes as your answer.` : written ? "It goes by email, from you. Change any word." : "Only if there is something to say.", on: noteOn, onFlip: (on) => {
      noteOn = on;
      note.box.hidden = !on;
      if (on) { note.write(); note.focus(); }
      relabel();
    } });

    go.addEventListener("click", async () => {
      go.disabled = true;
      const words = go.textContent;
      const stop = (keep = "") => { go.disabled = false; relabel(); if (keep) go.textContent = keep; };
      for (const option of options.filter((o) => o.on && !o.done)) {
        if (option.asks && !(await context.ask(option.asks))) return stop(words);
        go.textContent = "Working…";
        let result;
        try { result = await context.run(option.step); } catch (failure) { result = { done: false, words: failure.message }; }
        if (!result.done) {
          // The note mustn't say this was done. You decide what happens next.
          option.on = false;
          option.tick.uncheck();
          option.tick.say(result.words, "warn");
          ready.delete(option.step.do);
          if (written) note.write();
          return stop();
        }
        option.done = true;
        option.tick.settle();
        option.tick.say(result.words ?? "", "good");
        results.push(result.words ?? option.title);
        // It works again after all: there is nothing left to tell them.
        if (option.looks && noteOn) { noteOn = false; noteTick.uncheck(); note.box.hidden = true; }
      }
      if (noteOn && !sent) {
        go.textContent = "Sending…";
        if (!(await note.post())) return stop();
        sent = true;
        noteTick.settle();
        results.push(`${who === "the owner" ? "The owner" : who} has your note.`);
      }
      if (sent && restsAfterNote(item, results.length - 1)) await room.later(item, 7).catch(() => false);
      const name = item.name || item.title;
      if (results.length) { log({ name, words: results.join(" "), icon: sent && results.length === 1 ? "mail" : "check" }); room.changed(); }
      else log({ later: true, name });
      // They asked about it and no note went: their question is still open, so it comes next.
      if (ticket && !sent) deck.cards.splice(deck.at + 1, 0, questionCard(item, ticket));
      return next();
    });

    if (noteOn) note.write();
    relabel();
    const [first] = item.parts;
    const shop = item.shopId ? quiet("Open the shop", () => leave(() => context.go({ do: "open-shop" }))) : null;
    layout(
      about({ tint: item.urgent ? "apricot" : "sky", kicker: item.off ? "Shoppers can’t get in" : item.owner ? `${item.owner} at ${item.name}` : item.name, title: item.title, words: first.happened || first.why, picture: shopPicture({ name: item.name, website: item.website, off: item.off, size: "wide" }) }),
      el("section", { className: "cr-day-do" }, el("h3", { textContent: "What to do" }), ...list.map(({ node }) => node), noteTick.row, note.box),
      [laterButton(item, item.name || item.title), shop, el("span", { className: "cr-day-gap" }), go]);
  }

  // ── A question. ──
  function drawQuestion(card) {
    const ticket = room.ticket(card.ticketId);
    const { name, website, owner } = room.asker(ticket);
    const who = owner || ticket.email;
    const answer = room.answerOf(ticket);
    let attempt = null;
    const go = button(`Send it, ${isLast() ? "then finish" : "then next"}`, "primary");
    const box = answerBox({ el }, { label: `Your answer to ${who}`, placeholder: "Write an answer. It is emailed to them.", value: answer.words, hint: "", actions: [],
      onType: (words) => { answer.words = words; answer.typed = Boolean(words.trim()); box.hint.textContent = ""; } });
    room.draft(ticket, (words, hint) => { if (shown !== card.key) return; box.hint.textContent = hint; if (words && !answer.typed) box.set(words); });
    go.addEventListener("click", async () => {
      const body = box.field.value.trim();
      if (!body) { box.hint.textContent = "Write an answer first, or press Later."; box.field.focus(); return; }
      if (attempt?.body !== body) attempt = { body, requestId: crypto.randomUUID() };
      go.disabled = true;
      try {
        await room.answer(ticket, body, attempt.requestId);
        log({ name: name || who, words: `Answered “${ticket.subject}”.`, icon: "chat" });
        next();
        room.changed();
      } catch (failure) { box.hint.textContent = failure.message; go.disabled = false; }
    });
    const said = ticket.messages.filter((m) => m.from === "press").at(-1)?.body ?? "";
    const before = ticket.messages.length > 1 ? quiet("See it all", () => leave(() => { location.hash = `ticket/${encodeURIComponent(ticket.id)}`; })) : null;
    layout(
      about({ tint: "sky", kicker: name ? `${who} at ${name}` : who, title: ticket.subject, words: said, picture: website ? shopPicture({ name, website, size: "wide" }) : drawing("letterbox") }),
      el("section", { className: "cr-day-do" }, el("h3", { textContent: "Your answer" }), box.box),
      [quiet("Later", () => { log({ later: true, name: name || who }); next(); }), before, el("span", { className: "cr-day-gap" }), go]);
  }

  // ── Starter websites waiting for a yes. ──
  function drawWebsites() {
    const waiting = room.starters();
    const chosen = new Set();
    const go = button("", "primary");
    const said = el("p", { className: "cr-day-said", role: "status" });
    const relabel = () => { go.textContent = chosen.size ? `Turn on ${chosen.size === waiting.length && chosen.size > 1 ? "all of them" : chosen.size}, then finish` : "Not today, finish"; };
    const rest = () => { try { localStorage.setItem(REST_KEY, String(Date.now() + WEEK)); } catch { /* storage blocked: it asks again tomorrow */ } };
    go.addEventListener("click", async () => {
      if (!chosen.size) { rest(); log({ later: true, name: "New websites" }); next(); return; }
      go.disabled = true;
      go.textContent = "Turning on…";
      try {
        const names = waiting.filter((s) => chosen.has(s.id)).map((s) => s.name);
        await room.turnOn([...chosen]);
        if (names.length < waiting.length) rest();
        log({ name: `Turned on ${namesOf(names)}`, words: "Every shop can pick it from now on.".replace("it", names.length > 1 ? "them" : "it"), icon: "spark" });
        next();
      } catch (failure) { said.textContent = failure.message; go.disabled = false; relabel(); }
    });
    relabel();
    const one = waiting.length === 1;
    const lead = waiting[0];
    layout(
      about({ tint: "lilac", kicker: "What shops get", title: one ? `${lead.name} is ready` : `${numberWord(waiting.length)} new websites are ready`, words: `Shops can’t pick ${one ? "it" : "them"} until you say yes. A shop that already has a website keeps its own.`, picture: shopPicture({ name: lead.name, website: { starter: lead.id, style: lead.styles[0].id }, size: "wide" }) }),
      el("section", { className: "cr-day-do" }, el("h3", { textContent: "Turn on the ones you like" }),
        el("div", { className: "cr-day-sites" }, ...waiting.map((s) => tick({ title: s.name, on: false, picture: shopPicture({ name: s.name, website: { starter: s.id, style: s.styles[0].id } }), onFlip: (on) => { if (on) chosen.add(s.id); else chosen.delete(s.id); relabel(); } }).row)), said),
      [quiet("See them up close", () => leave(() => { location.hash = "starters"; })), el("span", { className: "cr-day-gap" }), go]);
  }

  // ── Something only its own page can settle. It opens there, with a way back at the bottom of the screen. ──
  function drawOpen(card, item) {
    const [art, tint] = ART[item.mark] ?? ART.run;
    const go = button(item.action.label === "Open" || !item.action.href ? "Open it" : item.action.label, "primary");
    go.addEventListener("click", () => leave(() => { if (card.step) room.context(item).go(card.step); else location.hash = card.href; }));
    const looked = deck.looked === card.key;
    layout(
      about({ tint: item.urgent ? "apricot" : tint, kicker: item.name || "Colophon", title: item.title, words: item.parts[0]?.happened || item.why, picture: item.shopId ? shopPicture({ name: item.name, website: item.website, off: item.off, size: "wide" }) : drawing(art) }),
      el("section", { className: "cr-day-do cr-day-elsewhere" }, drawing("signpost"), el("h3", { textContent: "This one has its own page" }),
        el("p", { textContent: "Do it there, then press Next at the bottom of the screen. It brings you back here." })),
      [looked ? quiet("Next", () => { settleLooked(); next(); }) : laterButton(item, item.name || item.title), el("span", { className: "cr-day-gap" }), go]);
  }
  /** A thing you opened: done when it has left the list, otherwise only looked at. */
  const settleLooked = () => {
    const card = deck.cards[deck.at];
    if (card) log({ name: card.title, words: "You looked at it.", icon: "check" });
  };

  /** Opens another page and keeps the place: the bar at the bottom comes back here. */
  function leave(open) {
    const card = deck.cards[deck.at];
    deck.looked = card.key;
    shown = "";
    open();
  }

  // ── The end. ──
  function drawEnd() {
    const did = deck.log.filter((l) => !l.later);
    const later = deck.log.filter((l) => l.later);
    const back = el("a", { className: "rp-btn rp-btn-primary", href: "#today", textContent: "Back to Today" });
    const row = ({ name, words, icon: name2 }, tint = "mint") => el("li", {}, mark({ el }, name2, tint), el("div", {}, el("b", { textContent: name }), words ? el("p", { textContent: words }) : null));
    layout(
      el("section", { className: "cr-day-about cr-day-end", dataset: { tint: "mint" } },
        el("div", {}, el("p", { className: "cr-day-kicker", textContent: new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" }) }),
          el("h2", { tabIndex: -1, textContent: "All done for today" }), el("p", { textContent: endLine({ done: did.length, later: later.length, minutes: Math.round(((deck.ended ??= Date.now()) - deck.began) / 60_000) }) })),
        el("div", { className: "cr-day-picture", ariaHidden: "true" }, drawing("street"))),
      el("section", { className: "cr-day-do" }, el("h3", { textContent: did.length ? "What you did" : later.length ? "Still waiting" : "Nothing to go through" }),
        deck.log.length ? el("ul", { className: "cr-day-did" }, ...did.map((l) => row(l)), later.length ? row({ name: `${numberWord(later.length)} for later`, words: namesOf(later.map((l) => l.name)), icon: "clock" }, "sky") : null)
          : el("p", { textContent: "Every shop is running and nobody is waiting for you." })),
      [el("span", { className: "cr-day-gap" }), back]);
  }

  function draw() {
    if (!room.items()) { host.replaceChildren(el("p", { className: "cr-day-wait", role: "status", textContent: "Getting your day ready…" })); return; }
    // Anything settled since the list was read is passed over.
    while (deck.at < deck.cards.length && !waits(deck.cards[deck.at])) {
      if (deck.looked === deck.cards[deck.at].key) log({ name: deck.cards[deck.at].title, words: "Done on its own page.", icon: "check" });
      deck.cards.splice(deck.at, deck.looked === deck.cards[deck.at].key ? 0 : 1);
      if (deck.looked) { deck.at += 1; deck.looked = ""; }
    }
    // The websites are read last: they may have come in after you started.
    if (deck.at >= deck.cards.length && !deck.asked && !websitesRest() && room.starters().length && !deck.cards.some((c) => c.kind === "websites")) deck.cards.push(...buildDeck({ starters: room.starters() }));
    deck.asked = deck.at >= deck.cards.length;
    steps();
    const card = deck.cards[deck.at];
    shown = card?.key ?? "end";
    if (!card) return drawEnd();
    const item = card.itemKey ? itemOf(card) : null;
    card.title = item?.name || item?.title || (card.kind === "question" ? room.asker(room.ticket(card.ticketId)).name || room.ticket(card.ticketId).subject : "New websites");
    if (card.kind === "question") return drawQuestion(card);
    if (card.kind === "websites") return drawWebsites();
    return card.kind === "fix" ? drawFix(card, item) : drawOpen(card, item);
  }

  const going = () => Boolean(deck) && deck.at < deck.cards.length;
  return {
    /** The page opened: carries on where you were, or starts today's list. */
    open() {
      pill.hidden = true;
      // Coming back from the last card shows what you did; only a new visit starts again.
      if (room.items() && !going() && !deck?.back) start();
      if (deck) deck.back = false;
      if (!room.items()) deck = null;
      if (deck) draw(); else host.replaceChildren(el("p", { className: "cr-day-wait", role: "status", textContent: "Getting your day ready…" }));
      host.querySelector("h2")?.focus({ preventScroll: true });
    },
    /** Today was read again. Only a page still waiting for its first answer draws; a card you are on is left alone. */
    update() { if (!deck && room.items() && !host.closest("[data-page]").hidden) this.open(); },
    /** Another page opened: while a thing is open there, a bar at the bottom comes back. */
    away() {
      const card = going() && deck.looked ? deck.cards[deck.at] : null;
      pill.hidden = !card;
      if (!card) return;
      const on = button(isLast() ? "Finish" : "Next", "primary");
      on.addEventListener("click", () => {
        if (waits(card)) { settleLooked(); deck.at += 1; deck.looked = ""; }
        deck.back = true;
        location.hash = "day";
      });
      const stop = el("button", { type: "button", className: "rp-icon-btn", ariaLabel: "Stop going through your day" }, icon("x", 18));
      stop.addEventListener("click", () => { deck = null; pill.hidden = true; });
      pill.replaceChildren(el("p", {}, el("b", { textContent: "Going through your day" }), el("span", { textContent: `${deck.at + 1} of ${deck.cards.length}` })), on, stop);
    },
  };
}
