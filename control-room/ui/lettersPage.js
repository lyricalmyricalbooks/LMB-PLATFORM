// Inbox › Emails and news, as a page: reads /control/letters, and shows the home, the writer, who it goes to or how one
// did, by the address (#messages, #messages/<id>, #messages/<id>/who). app.js only hands it the room's own helpers.
import { renderLetters, renderResult, renderWho, countWords, nameOfLetter, plural } from "./lettersUi.js";
import { aboutPlace, reaches } from "../letterWords.js";
import { buildWriter } from "./letterWriter.js";
import { board, rows } from "./rows.js";

const day = (time) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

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
  async function begin(kind, from, shopIds = null) {
    if (from) from.disabled = true;
    try { fresh = (await post("start", { kind })).letter; if (shopIds) fresh.who = { groups: [], shopIds }; go(fresh.id); } catch (failure) { say(failure.message); }
    if (from) from.disabled = false;
  }
  async function hold(letter) {
    if (!(await askYes(letter.got ? `Stop it going to the other ${plural(letter.left, "shop")}? ${plural(letter.got, "shop")} already ${letter.got === 1 ? "has" : "have"} it.` : `Hold “${nameOfLetter(letter)}”? It goes back to your unfinished ones.`, { yes: letter.got ? "Stop the rest" : "Hold it" }))) return;
    try { await post("hold", { id: letter.id }); say("Held."); await open(); } catch (failure) { say(failure.message); }
  }
  async function drop(letter, first = () => {}) {
    if (!(await askYes(`Throw away “${nameOfLetter(letter)}”?`, { yes: "Throw it away", danger: true }))) return;
    try { first(); if (letter !== fresh || letter.kept) await post("remove", { id: letter.id }); fresh = null; writer = null; say("Thrown away."); if (location.hash === "#messages") await open(); else go(""); } catch (failure) { say(failure.message); }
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
    draw(false, ...renderLetters({ el, view, notices, nameOf, news: olderNews({ el, messages: old.messages, to: audienceWords, onTakeDown: takeDown }), onStart: begin, onHold: hold, onDrop: drop }));
  }

  async function one(id, part, mine) {
    if (!view) { draw(true, el("div", { className: "cr-tile cr-letters-wait", ariaBusy: "true" })); await read(); }
    let letter = writer?.letter.id === id ? writer.letter : fresh?.id === id ? fresh : null;
    if (!letter) { ({ letter } = await post("open", { id })); letter.kept = true; }
    if (mine !== turn) return;
    if (letter.state !== "draft") return result(letter, mine);
    const about = aboutPlace(letter.blocks, view.canTell);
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
      ask: { save: (l) => post("save", l), test: (shopId) => post("test", { id, shopId }), send: (count) => post("send", { id, count }), photo: (src) => post("photo", { src }), address: (text) => post("address", { text }) },
      onSent: async ({ letter: sent }) => {
        writer = null; fresh = null; users = {};
        say(sent.state === "waiting" && sent.when.day ? "It’s set. You can hold it until then." : `${countWords(sent.got)} on ${sent.got === 1 ? "its" : "their"} way${sent.left ? `, ${sent.left} more within the hour` : ""}.`);
        if (sent.state === "waiting" && sent.when.day) go(""); else await open();
      },
    });
    draw(true, ...writer.nodes);
  }

  async function result(letter, mine) {
    const [answer, old] = await Promise.all([post("result", { id: letter.id }), letter.onHome ? api("GET", "/control/messages") : { messages: [] }]);
    if (mine !== turn) return;
    const tile = old.messages.find((m) => m.id === `letter-${letter.id}` && m.state !== "ended" && m.card);
    const again = async (everyone) => { try { fresh = (await post("again", { id: letter.id, everyone })).letter; fresh.kept = true; go(fresh.id); } catch (failure) { say(failure.message); } };
    draw(true, ...renderResult({
      el, letter: answer.letter, result: answer, shops: view.shops, placeWords: view.places.find((p) => p.id === answer.about)?.words ?? null,
      onAgain: () => again(false), onLike: () => again(true), onHold: () => hold(answer.letter),
      onResume: async () => { if (!(await askYes(`Send it to the other ${plural(answer.letter.left, "shop")}?`, { yes: "Send it" }))) return; try { await post("send", { id: letter.id }); await open(); } catch (failure) { say(failure.message); } },
      onTakeDown: tile ? async () => { if (!(await askYes("Take it off every shop’s Home?", { yes: "Take it off" }))) return; try { await api("POST", "/control/messages/end", { id: tile.id }); say("It’s off their Home."); await open(); } catch (failure) { say(failure.message); } } : null,
    }));
  }

  async function open() {
    const mine = (turn += 1);
    const [, id = "", part = ""] = decodeURIComponent(location.hash.slice(1)).split("/");
    if (id === "new") { history.replaceState(null, "", "#messages"); return begin("new"); }
    // Leaving the writer keeps what wasn't kept yet.
    if (writer && writer.letter.id !== id) { const last = writer; writer = null; fresh = null; await last.leave().catch(() => {}); } else if (writer && part) { await writer.leave().catch(() => {}); }
    try { if (id) await one(id, part, mine); else await home(mine); } catch (failure) { if (mine === turn) { draw(false); unread(host, "Your emails couldn’t be read", failure, open); } }
  }
  addEventListener("pagehide", () => writer?.leave().catch(() => {}));
  return { open, begin, forget: () => { view = null; } };
}
