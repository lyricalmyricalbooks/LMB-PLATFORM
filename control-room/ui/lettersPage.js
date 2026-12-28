// Messages › Write, as a page: reads /control/letters, and shows the home, the writer, who it goes to or how one
// did, by the address (#messages, #messages/<id>, #messages/<id>/who). app.js only hands it the room's own helpers.
import { renderLetters, renderResult, renderWho, countWords, nameOfLetter, plural, readersWords } from "./lettersUi.js";
import { aboutPlace, toWaiting } from "../letterWords.js";
import { buildWriter } from "./letterWriter.js";
import { board, rows } from "./rows.js";

const day = (time) => new Date(time).toLocaleDateString("en", { day: "numeric", month: "long" });

/** News on Home from before letters, and the week's cards, as lines of "Sent". */
export function olderNews({ el, messages, to, onTakeDown }) {
  return messages.filter((m) => !m.letter).map((m) => {
    const congrats = m.card?.kind === "congrats";
    const down = m.state !== "ended" && !congrats ? el("button", { type: "button", className: "cr-link-btn", textContent: "Take it down" }) : null;
    down?.addEventListener("click", () => onTakeDown(m.id));
    return {
      at: m.createdAt, title: congrats ? `${m.card.name}: ${m.card.title[0].toLowerCase()}${m.card.title.slice(1)}` : m.card?.title ?? m.words, tint: m.card?.tint, picture: congrats ? null : m.card?.picture ?? null, blocks: [{ kind: "tile", art: congrats ? "card" : "letter", tint: m.card?.tint ?? "mint" }],
      sub: congrats ? `Card, ${day(m.createdAt)}` : `${day(m.createdAt)}, on Home for ${to(m.audience)}`, percent: m.card && m.reaches ? (m.seen / m.reaches) * 100 : 0,
      words: congrats ? (m.seen ? "Seen" : "Not seen yet") : m.card ? `${m.seen} of ${m.reaches} saw it${m.card.button ? `, ${m.pressed} tried it` : ""}` : m.state === "ended" ? "Taken down" : "Showing", action: down,
    };
  });
}

export function createLettersPage({ el, api, host, page, say, askYes, openDrawer, closeDrawer, audienceWords, noticeWords, nameOf, unread, dateOnly }) {
  let view = null;
  let fresh = null; // one just started, not kept yet
  let writer = null;
  let users = {};
  let turn = 0;
  let again = null;
  const top = () => [...page.children].filter((node) => node !== host);
  const draw = (inside, ...nodes) => {
    for (const node of top()) node.hidden = inside;
    host.replaceChildren(...nodes.filter(Boolean));
  };
  const read = async () => { view = await api("GET", "/control/letters"); return view; };
  const go = (path) => { location.hash = `messages${path ? `/${path}` : ""}`; };
  const post = (what, body) => api("POST", `/control/letters/${what}`, body);
  const usersOf = async (place) => { if (!place || !view.canTell.includes(place)) return []; return (users[place] ??= (await post("uses", { place })).shopIds); };
  const openPanel = (title, body) => { if (title === null) return closeDrawer(); openDrawer(title, null, body); };

  /** `shopIds` picks who it goes to from the start: Marketing writes to the shops one campaign brought. */
  async function begin(kind, from, shopIds = null, more = {}) {
    if (from) from.disabled = true;
    try { fresh = (await post("start", { kind, ...more })).letter; if (shopIds) fresh.who = { groups: [], shopIds }; go(fresh.id); } catch (failure) { say(failure.message); }
    if (from) from.disabled = false;
  }
  async function hold(letter) {
    if (!(await askYes(letter.got ? `Stop it going to the other ${readersWords(letter, letter.left)}? ${readersWords(letter, letter.got)} already ${letter.got === 1 ? "has" : "have"} it.` : `Stop “${nameOfLetter(letter)}”? Nobody has it yet, and it goes back to your unfinished ones.`, { yes: letter.got ? "Stop the rest" : "Stop it" }))) return;
    try { await post("hold", { id: letter.id }); say(letter.got ? "Stopped." : "Stopped. Nobody got it."); await open(); } catch (failure) { say(failure.message); }
  }
  async function drop(letter, first = () => {}) {
    if (!(await askYes(`Throw away “${nameOfLetter(letter)}”?`, { yes: "Throw it away", danger: true }))) return;
    try { first(); if (letter !== fresh || letter.kept) await post("remove", { id: letter.id }); fresh = null; writer = null; say("Thrown away."); if (location.hash === "#messages") await open(); else go(""); } catch (failure) { say(failure.message); }
  }

  async function pauseAll(on) {
    if (on && !(await askYes("Stop every message? Anything on its way stops now, and nothing written here goes until you let it. Bills, sign-in and order emails still go.", { yes: "Stop them all" }))) return;
    try { await post("pause", { on }); say(on ? "Every message is stopped." : "Messages go again."); await open(); } catch (failure) { say(failure.message); }
  }

  async function home(mine) {
    if (!view) host.replaceChildren(el("div", { className: "cr-tile cr-letters-wait", ariaBusy: "true" }));
    const [, old] = await Promise.all([read(), api("GET", "/control/messages")]);
    if (mine !== turn) return;
    const takeDown = async (id) => {
      if (!(await askYes("Take this off every shop’s Home?", { yes: "Take it down" }))) return;
      try { await api("POST", "/control/messages/end", { id }); say("It’s down."); await open(); } catch (failure) { say(failure.message); }
    };
    const notices = old.notices?.length ? board({ el }, { title: "Promised notices", lead: "Your proof of the 30 days’ notice the terms promise." }, rows({ el }, old.notices.map((n) => ({
      mark: "flag", tint: "paper", title: `Notice of ${noticeWords[n.kind] ?? n.kind}`, sub: `Sent ${dateOnly(n.sentAt)}, starts ${dateOnly(n.takesEffect)}: ${plural(n.daysNotice, "day")}’ notice. ${plural(n.emailed, "owner")} emailed.`, more: [el("p", { textContent: n.words })],
    })), { label: "Promised notices", shown: 5 })) : null;
    draw(false, ...renderLetters({ el, view, notices, news: olderNews({ el, messages: old.messages, to: audienceWords, onTakeDown: takeDown }), onStart: begin, onReady: (ready, from) => begin("new", from, null, { ready }), onHold: hold, onDrop: drop, onPause: pauseAll }));
    // Counts the minutes down, and shows it gone when they are up.
    clearTimeout(again);
    if (view.letters.some((l) => l.undoUntil || (l.state === "waiting" && !l.when.day))) again = setTimeout(() => { if (mine === turn && !document.hidden) open(); }, 30_000);
  }

  async function one(id, part, mine) {
    if (!view) { draw(true, el("div", { className: "cr-tile cr-letters-wait", ariaBusy: "true" })); await read(); }
    let letter = writer?.letter.id === id ? writer.letter : fresh?.id === id ? fresh : null;
    if (!letter) { ({ letter } = await post("open", { id })); letter.kept = true; }
    if (mine !== turn) return;
    if (letter.state !== "draft" || (part === "result" && letter.got)) return result(letter, mine);
    const about = toWaiting(letter) ? null : aboutPlace(letter.blocks, view.canTell);
    if (part === "who") {
      return draw(true, ...renderWho({ el, letter, view, users: users[about], onFresh: about ? () => usersOf(about) : null, onUse: async (who) => {
        letter.who = who;
        fresh = letter;
        writer = null;
        try { await post("save", letter); letter.kept = true; } catch (failure) { say(failure.message); }
        go(id);
      } }));
    }
    const known = letter.who.groups?.includes("fresh") ? await usersOf(about) : [];
    if (mine !== turn) return;
    writer = buildWriter({
      el, letter, view, users: known, askYes, say, openPanel, onDrop: (first) => drop(letter, first),
      ask: { save: (l) => post("save", l), test: (shopId) => post("test", { id, shopId }), send: (count) => post("send", { id, count }), photo: (src) => post("photo", { src }), address: (text) => post("address", { text }), auto: () => post("auto", { id, on: true }) },
      onSent: async ({ letter: sent }) => {
        writer = null; fresh = null; users = {};
        if (sent.auto) { say("It’s on. It writes to each one as their day comes."); location.hash = "messages-auto"; return; }
        say(sent.state === "waiting" ? (sent.when.day ? "It’s set. You can hold it until then." : `It leaves in ${plural(view.undoMinutes, "minute")}. You can stop it until then.`) : `${countWords(sent.got)} on ${sent.got === 1 ? "its" : "their"} way${sent.left ? `, ${sent.left} more within the hour` : ""}.`);
        if (sent.state === "waiting") go(""); else await open();
      },
    });
    draw(true, ...writer.nodes);
  }

  async function result(letter, mine) {
    const answer = await post("result", { id: letter.id });
    if (mine !== turn) return;
    const showing = answer.inAdmin && answer.letter.state !== "waiting" && answer.letter.start !== "must";
    const once = async (everyone) => { try { fresh = (await post("again", { id: letter.id, everyone })).letter; fresh.kept = true; go(fresh.id); } catch (failure) { say(failure.message); } };
    draw(true, ...renderResult({
      el, letter: answer.letter, result: answer, shops: toWaiting(letter) ? view.people : view.shops, placeWords: view.places.find((p) => p.id === answer.about)?.words ?? null,
      onAgain: () => once(false), onLike: () => once(true), onHold: () => hold(answer.letter),
      onResume: async () => { if (!(await askYes(`Send it to the other ${readersWords(letter, answer.letter.left)}? It leaves in ${plural(view.undoMinutes, "minute")}, and you can stop it until then.`, { yes: "Send it" }))) return; try { await post("send", { id: letter.id }); await open(); } catch (failure) { say(failure.message); } },
      onRetry: async () => { try { await post("retry", { id: letter.id }); say(letter.auto ? "They go again, in each shop’s own daytime." : `They go again in ${plural(view.undoMinutes, "minute")}.`); await open(); } catch (failure) { say(failure.message); } },
      onTakeDown: showing ? async () => { if (!(await askYes("Take it down in every shop?", { yes: "Take it down" }))) return; try { await post("take-down", { id: letter.id }); say("It’s down."); await open(); } catch (failure) { say(failure.message); } } : null,
      onAuto: async (on) => { if (!(await askYes("Turn it off? Nobody else gets it. You can change it and turn it on again.", { yes: "Turn it off" }))) return; try { await post("auto", { id: letter.id, on }); say("It’s off."); await open(); } catch (failure) { say(failure.message); } },
    }));
  }

  async function open() {
    const mine = (turn += 1);
    clearTimeout(again);
    const [, id = "", part = ""] = decodeURIComponent(location.hash.slice(1)).split("/");
    if (id === "new") { history.replaceState(null, "", "#messages"); return begin("new"); }
    // Leaving the writer keeps what wasn't kept yet.
    if (writer && writer.letter.id !== id) { const last = writer; writer = null; fresh = null; await last.leave().catch(() => {}); } else if (writer && part) { await writer.leave().catch(() => {}); }
    try { if (id) await one(id, part, mine); else await home(mine); } catch (failure) { if (mine === turn) { draw(false); unread(host, "Your emails couldn’t be read", failure, open); } }
  }
  addEventListener("pagehide", () => writer?.leave().catch(() => {}));
  return { open, begin, forget: () => { view = null; } };
}
