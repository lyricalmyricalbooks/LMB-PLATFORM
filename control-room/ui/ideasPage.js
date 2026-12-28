// Inbox › Ideas (control-room/ideas.js): what shops wish for, most wanted first. An idea opens in the side panel with the
// shops that asked, where it is, and the letter to all of them once it's here. A question is counted from its own menu
// (`fromQuestion`). Pure DOM through the `el` the page passes in.
import { blank, board, picks, rows } from "./rows.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const PLACES = Object.freeze({ thinking: ["none", "Thinking about it"], next: ["warn", "Doing it next"], here: ["good", "It’s here"], no: ["none", "Not for now"] });

/** "Moth Press, Fable and 2 more". */
export function askersWords(asks) {
  const names = asks.map((a) => a.name);
  if (!names.length) return "Your own idea";
  if (names.length <= 3) return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}
/** The letter to everyone who asked, ready to change. */
export const tellWords = (idea, me, french = false) => (french
  ? `Bonjour,\n\nVous nous aviez demandé ceci : ${idea.title}. C’est prêt, et c’est déjà dans votre boutique.\n\nDites-moi si quelque chose manque.\n\n${me}`
  : `Hi,\n\nYou asked us for this: ${idea.title}. It’s ready, and it’s in your shop now.\n\nTell me if anything is missing.\n\n${me}`);

export function createIdeasPage({ el, api, host, addButton, day, unread, waiting, say, askYes, openDrawer, closeDrawer, openShop, me = () => "" }) {
  let view = null;
  let shown = "open";
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); b.addEventListener("click", () => onPress(b)); return b; };
  const field = (words, control) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control);
  const load = async () => { view = await api("GET", "/control/ideas"); return view; };

  async function open(id = null) {
    if (!view) host.replaceChildren(waiting());
    try {
      await load();
      draw();
      const one = id && view.items.find((idea) => idea.id === id);
      if (one) detail(one);
    } catch (failure) { unread(host, "Ideas couldn’t be read", failure, () => open(id)); }
  }

  const count = (idea) => el("span", { className: "cr-mark cr-row-mark cr-idea-n", dataset: { tint: idea.state === "here" ? "mint" : idea.state === "next" ? "apricot" : "paper" }, role: "img", ariaLabel: idea.asks.length ? `${plural(idea.asks.length, "shop")} asked` : "Nobody has asked yet", textContent: String(idea.asks.length) });

  function draw() {
    if (!view.items.length) return host.replaceChildren(blank({ el }, { art: "letterbox", tint: "lilac", title: "No ideas yet", words: "When a shop asks for something Colophon can’t do, open the question’s menu and count it as an idea. The most wanted ones rise to the top." }));
    const groups = { open: view.items.filter((i) => ["thinking", "next"].includes(i.state)), here: view.items.filter((i) => i.state === "here"), no: view.items.filter((i) => i.state === "no") };
    const list = el("div", {});
    const fill = () => {
      const some = groups[shown];
      list.replaceChildren(some.length ? rows({ el }, some.map((idea) => {
        const [level, words] = PLACES[idea.state];
        const left = idea.state === "here" && idea.toTell;
        return { picture: count(idea), title: idea.title, open: () => detail(idea), sub: askersWords(idea.asks), level: left ? "warn" : level, words: left ? `${plural(idea.toTell, "shop")} to tell` : words };
      }), { label: "Ideas", shown: 20 }) : el("p", { className: "cr-board-lead", textContent: { open: "Nothing is waiting.", here: "Nothing has been finished yet.", no: "You haven’t turned any down." }[shown] }));
    };
    fill();
    host.replaceChildren(board({ el }, { title: "How many shops asked", aside: picks({ el }, [{ id: "open", words: "Wanted", n: groups.open.length }, { id: "here", words: "It’s here", n: groups.here.length }, { id: "no", words: "Not for now", n: groups.no.length }], shown, (id) => { shown = id; fill(); }, "Which ideas") }, list));
  }

  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const trying = (said, work) => async (b) => { b.disabled = true; said.textContent = ""; try { await work(b); } catch (failure) { said.textContent = failure.message; b.disabled = false; } };
  /** Reads again and shows the same idea as it is now. */
  const again = async (id) => { await load(); draw(); const one = view.items.find((i) => i.id === id); if (one) detail(one); };

  function detail(idea) {
    const said = trouble();
    const who = rows({ el }, idea.asks.map((a) => ({
      ...(a.website ? { shop: { name: a.name, website: a.website } } : { mark: a.shopId ? "shop" : "people", tint: "paper" }), title: a.name, sub: `Asked ${day(a.at)}${a.toldAt ? `. Told ${day(a.toldAt)}` : ""}`,
      ...(a.ticketId ? { open: () => { closeDrawer(); location.hash = `#ticket/${a.ticketId}`; } } : a.shopId && !a.gone ? { open: () => { closeDrawer(); openShop(a.shopId); } } : {}),
      action: a.toldAt ? null : press("Take off", "ghost", trying(said, async () => { await api("POST", "/control/ideas/unask", { id: idea.id, who: a.who }); await again(idea.id); }), { ariaLabel: `Take off ${a.name}` }),
    })), { label: "Who asked", shown: 6 });
    const rest = view.shops.filter((shop) => !idea.asks.some((a) => a.shopId === shop.shopId));
    const more = el("select", { className: "rp-select", ariaLabel: "Another shop that asked" }, el("option", { value: "", textContent: "Add a shop that asked" }), ...rest.map((shop) => el("option", { value: shop.shopId, textContent: shop.name })));
    more.addEventListener("change", async () => {
      if (!more.value) return;
      try { await api("POST", "/control/ideas/ask", { id: idea.id, shopId: more.value }); await again(idea.id); } catch (failure) { said.textContent = failure.message; more.value = ""; }
    });
    const place = picks({ el }, Object.entries(PLACES).map(([id, [, words]]) => ({ id, words })), idea.state, async (state) => {
      try { await api("POST", "/control/ideas/state", { id: idea.id, state }); say(`${idea.title}: ${PLACES[state][1].toLowerCase()}.`); await again(idea.id); } catch (failure) {
        said.textContent = failure.message;
        for (const [i, id] of Object.keys(PLACES).entries()) place.children[i].setAttribute("aria-pressed", String(id === idea.state));
      }
    }, "Where it is");
    openDrawer(idea.title, null, [el("div", { className: "cr-write" },
      idea.note ? el("p", { className: "cr-report-words", textContent: idea.note }) : null,
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "Where it is" }), place),
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: idea.asks.length ? `Who asked, ${idea.asks.length}` : "Nobody has asked yet" }), idea.asks.length ? who : null, rest.length ? more : null),
      said,
      el("div", { className: "cr-card-actions" },
        idea.state === "here" && idea.toTell ? press(`Tell ${idea.toTell === 1 ? "the one who asked" : `the ${idea.toTell} who asked`}`, "primary", () => tell(idea)) : null,
        press("Change the words", "secondary", () => form(idea)),
        press("Remove the idea", "ghost", trying(said, async (b) => {
          if (!(await askYes(`Take “${idea.title}” off the list for good?`, { yes: "Remove it", danger: true }))) { b.disabled = false; return; }
          await api("POST", "/control/ideas/remove", { id: idea.id }); closeDrawer(); say("The idea is off the list."); await open();
        }))))].filter(Boolean)).classList.add("cr-fix");
  }

  function form(idea = null) {
    const title = el("input", { className: "rp-input", maxLength: 120, value: idea?.title ?? "", placeholder: "Gift wrapping at checkout" });
    const note = el("textarea", { className: "rp-input", rows: 4, maxLength: 1000, value: idea?.note ?? "" });
    const said = trouble();
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: idea ? "Save" : "Add it" });
    const box = el("form", { className: "cr-write", noValidate: true }, field("What shops want", title), field("Anything worth remembering, if you like", note), said, el("div", { className: "cr-write-foot" }, go));
    box.addEventListener("submit", async (event) => {
      event.preventDefault();
      await trying(said, async () => { const { id } = await api("POST", "/control/ideas/save", { id: idea?.id ?? null, title: title.value, note: note.value }); say(idea ? "Saved." : "The idea is on the list."); await again(id); })(go);
    });
    openDrawer(idea ? "Change the idea" : "Add an idea", null, [box]).classList.add("cr-fix");
    title.focus({ preventScroll: true });
  }

  function tell(idea) {
    const left = idea.asks.filter((a) => !a.toldAt && !a.gone && !a.test);
    const mine = me() || "Colophon";
    const words = el("textarea", { className: "rp-input", rows: 9, maxLength: 3000, value: tellWords(idea, mine) });
    const french = left.some((a) => a.french) ? el("textarea", { className: "rp-input", rows: 9, maxLength: 3000, value: tellWords(idea, mine, true) }) : null;
    const said = trouble();
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: `Send to ${plural(left.length, "shop")}` });
    const box = el("form", { className: "cr-write", noValidate: true },
      el("p", { className: "rp-hint", textContent: `${askersWords(left)}. Each gets it on its own, and can answer you.` }),
      field(french ? "In English" : "Your letter", words), french ? field("In French, for the shops that read it", french) : null, said, el("div", { className: "cr-write-foot" }, go));
    box.addEventListener("submit", async (event) => {
      event.preventDefault();
      await trying(said, async () => {
        const done = await api("POST", "/control/ideas/tell", { id: idea.id, words: words.value, wordsFr: french?.value ?? "" });
        if (done.failed.length) { await load(); draw(); throw new Error(`${done.told ? `${plural(done.told, "shop")} told. ` : ""}${done.failed.map((f) => f.name).join(", ")} couldn’t be written to. Send again to try only them.`); }
        closeDrawer(); say(`${plural(done.told, "shop")} told.`); await open();
      })(go);
    });
    openDrawer("Tell them it’s here", null, [box]).classList.add("cr-fix");
  }

  /** From a question's menu: count it under an idea there already is, or start one. */
  async function fromQuestion(ticket, changed = () => {}) {
    try { await load(); } catch (failure) { say(failure.message); return; }
    const said = trouble();
    const done = async (id) => { closeDrawer(); await load(); const idea = view.items.find((i) => i.id === id); say(`Counted under “${idea?.title}”, asked for by ${plural(idea?.asks.length ?? 1, "shop")}.`); changed(); };
    const title = el("input", { className: "rp-input", maxLength: 120, value: ticket.subject });
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Start this idea" });
    const fresh = el("form", { className: "cr-write", noValidate: true }, field(view.items.length ? "Or something new" : "What they want", title), said, el("div", { className: "cr-write-foot" }, go));
    fresh.addEventListener("submit", async (event) => { event.preventDefault(); await trying(said, async () => done((await api("POST", "/control/ideas/save", { title: title.value, ticketId: ticket.id })).id))(go); });
    const known = view.items.filter((i) => i.state !== "here");
    openDrawer("Which idea is it?", null, [
      known.length ? rows({ el }, known.map((idea) => ({ picture: count(idea), title: idea.title, sub: askersWords(idea.asks), action: press("This one", "secondary", trying(said, async () => { await api("POST", "/control/ideas/ask", { id: idea.id, ticketId: ticket.id }); await done(idea.id); }), { ariaLabel: `This one: ${idea.title}` }) })), { label: "Ideas", shown: 6 }) : null,
      fresh].filter(Boolean)).classList.add("cr-fix");
  }
  addButton.addEventListener("click", async () => { if (!view) await load().catch(() => {}); form(); });
  return { open, fromQuestion, load, ideaOf: (ticketId) => view?.items.find((idea) => idea.asks.some((a) => a.ticketId === ticketId)) ?? null };
}
