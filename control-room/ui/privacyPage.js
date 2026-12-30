// Inbox › Privacy (control-room/privacyDesk.js): people who ask for a copy of what is held about them, to correct it or
// to be deleted. Each request has 30 days, and one drawer takes it from start to answered. Pure DOM through the `el` the
// page passes in; nothing is deleted or sent until its button is pressed.
import { board, facts, nothing, picks, rows } from "./rows.js";
import { chips } from "./tiles.js";

export const ASKS = Object.freeze({
  copy: { pick: "A copy of what you hold about them", row: "Wants a copy" },
  delete: { pick: "To be deleted", row: "Wants to be deleted" },
  correct: { pick: "To put something right", row: "Wants something put right" },
  stop: { pick: "To stop getting news", row: "Wants no more news" },
  shopper: { pick: "They bought from a shop, and it’s about that", row: "Bought from a shop" },
  other: { pick: "Something else", row: "" },
});
const WAYS = { email: "By email", account: "From their account page", letter: "By letter", phone: "By phone", other: "Another way" };
/** What a delete took away, by the part it says it did (forgetPerson.js). */
const GONE = { account: "their account and sign-ins", line: "their place on the waiting list", setups: "the shop they had started", teams: "their place at a shop", invites: "their invites to a team", notes: "your notes about them", apps: "their name on their apps", mail: "our copies of emails to them" };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** How long is left, as [level, words]. */
export function leftWords(left) {
  if (left < 0) return ["bad", `Late by ${plural(-left, "day")}`];
  if (left === 0) return ["bad", "Due today"];
  return [left <= 7 ? "warn" : "none", `${plural(left, "day")} left`];
}

/** What a delete leaves, said to the owner and to them in both languages, by the ids forgetPerson.js gives (STAYS). */
export const KEPT = {
  bills: ["Bills", "bills", "les factures"],
  proof: ["The proof that they agreed to your terms", "the proof that you agreed to our terms", "la preuve de votre accord à nos conditions"],
  talks: ["What they asked you, and your answers", "what you wrote to us and our answers", "ce que vous nous avez écrit et nos réponses"],
  history: ["The history of each shop they worked on", "the history of the shops you worked on", "l’historique des boutiques où vous avez travaillé"],
  closed: ["The record of the shop that closed", "the record of your shop that closed", "la fiche de votre boutique fermée"],
  blocked: ["That they’re blocked", "that we don’t open a shop for this address", "que nous n’ouvrons pas de boutique pour cette adresse"],
  answers: ["This request and the emails about it, for two years", "this request and our emails about it, for two years", "cette demande et nos courriels à son sujet, pendant deux ans"],
};
const listed = (items, and) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}` : items[0]);

/** The answer to start from, by what they asked. What stays is said as it is: nothing is kept that this leaves out. */
export function answerWords({ what, erased = null, stopped = null, french = false, shop = "" }) {
  const stays = (erased?.stays ?? ["answers"]).filter((id) => KEPT[id]).map((id) => KEPT[id][french ? 2 : 1]);
  const w = french ? {
    copy: "Vous nous avez demandé ce que nous conservons à votre sujet. Tout est ci-dessous.",
    delete: erased?.finished ? `Nous vous avons supprimé, comme vous l’avez demandé. Nous gardons ${listed(stays, "et")}.` : "",
    correct: "Nous avons corrigé ce que vous nous avez signalé.",
    stop: stopped ? "Nous ne vous enverrons plus de nouvelles. Vous recevrez encore les messages sur votre compte, si vous en avez un." : "",
    shopper: `Vous avez acheté chez ${shop}, qui décide de ce qui est conservé au sujet de ses clients. Nous lui avons transmis votre demande.`,
  } : {
    copy: "You asked what we hold about you. It’s all below.",
    delete: erased?.finished ? `We’ve deleted you, as you asked. We keep ${listed(stays, "and")}.` : "",
    correct: "We’ve put right what you told us about.",
    stop: stopped ? "We won’t send you news any more. If you have an account, you’ll still get the messages about it." : "",
    shopper: `You bought from ${shop}, and it decides what is kept about its shoppers. We’ve passed your request on to it.`,
  };
  return w[what] ?? "";
}
/** To the shop a shopper bought from. */
export const shopWords = (row) => ({ subject: "A shopper asks about their details", body: `Hello,\n\n${row.name ? `${row.name} (${row.email})` : row.email} asked us about the details your shop keeps on them${row.note ? `:\n\n“${row.note}”` : "."}\n\nThey have a right to an answer within 30 days of ${row.askedOn}. In your shop, open Customers, find them, and you can download or delete what you keep.\n\nTell them once it’s done.` });

export function createPrivacyPage({ el, api, host, addButton, day, unread, waiting, say, openDrawer, closeDrawer, askYes, writeTo, openPerson, changed }) {
  let view = null;
  let shown = "open";
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); if (onPress) b.addEventListener("click", () => onPress(b)); return b; };
  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const trying = (said, work) => async (b) => { b.disabled = true; said.textContent = ""; try { await work(); } catch (failure) { said.textContent = failure.message; } finally { b.disabled = false; } };
  const field = (words, control, hint = null) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control, hint ? el("span", { className: "rp-hint", textContent: hint }) : null);
  const call = (path, body) => api("POST", `/control/privacy-requests/${path}`, body);
  const askWords = (row) => (row.what === "other" ? row.other || "Something else" : ASKS[row.what]?.row ?? "Something else");
  const who = (row) => row.name || row.email || "Somebody, now forgotten";

  async function read() { view = await api("GET", "/control/privacy-requests"); draw(); return view; }
  async function open(id = null) {
    if (!view) host.replaceChildren(waiting());
    try { await read(); const one = id && view.items.find((row) => row.id === id); if (one) detail(one); } catch (failure) { unread(host, "Privacy requests couldn’t be read", failure, () => open(id)); }
  }
  /** After a step: the list and the drawer show what is true now. */
  const again = async (id) => { await read(); changed?.(); const row = view.items.find((one) => one.id === id); if (row) detail(row); };

  function draw() {
    const groups = { open: view.items.filter((row) => row.state === "open"), done: view.items.filter((row) => row.state === "done") };
    if (!groups[shown].length) shown = groups.open.length || !groups.done.length ? "open" : "done";
    host.replaceChildren(board({ el }, { title: "Requests", lead: "Your terms promise an answer within 30 days.", aside: view.items.length ? picks({ el }, [{ id: "open", words: "To answer", n: groups.open.length }, { id: "done", words: "Answered", n: groups.done.length }], shown, (id) => { shown = id; draw(); }, "Which requests") : null },
      groups[shown].length ? rows({ el }, groups[shown].map((row) => {
        const [level, words] = row.state === "open" ? leftWords(row.left) : ["good", "Answered"];
        return { mark: row.what === "delete" ? "bin" : row.what === "copy" ? "copy" : "people", tint: "sky", title: who(row), open: () => detail(row), sub: `${askWords(row)}. ${row.state === "open" ? `Asked ${day(row.askedOn)}` : `Answered ${day(row.answer?.at)}`}`, level, words };
      }), { label: "Privacy requests", shown: 20 }) : nothing({ el }, shown === "done" ? "Nothing answered yet" : "Nobody is waiting", "When somebody asks what you hold about them, or to be deleted, add it here so the 30 days are counted.")));
  }

  function form(row = {}) {
    const said = trouble();
    const pick = (options, value) => { const s = el("select", { className: "rp-select" }, ...Object.entries(options).map(([id, words]) => el("option", { value: id, textContent: words }))); s.value = value; return s; };
    const email = el("input", { className: "rp-input", type: "email", required: true, value: row.email ?? "", autocomplete: "off", placeholder: "name@example.com" });
    const name = el("input", { className: "rp-input", maxLength: 100, value: row.name ?? "", autocomplete: "off" });
    const what = pick(Object.fromEntries(Object.entries(ASKS).map(([id, one]) => [id, one.pick])), row.what ?? "copy");
    const other = el("input", { className: "rp-input", maxLength: 160, value: row.other ?? "" });
    const shop = pick({ "": "Choose a shop", ...Object.fromEntries(view.shops.map((one) => [one.shopId, one.name])) }, row.shopId ?? "");
    const how = pick(WAYS, row.how ?? "email");
    const askedOn = el("input", { className: "rp-input", type: "date", max: view.today, value: row.askedOn ?? view.today, required: true });
    const note = el("textarea", { className: "rp-textarea", rows: 3, maxLength: 2000, value: row.note ?? "" });
    const otherField = field("What do they ask for?", other);
    const shopField = field("Which shop?", shop, "The shop answers for its own shoppers. You pass it on.");
    const show = () => { otherField.hidden = what.value !== "other"; shopField.hidden = what.value !== "shopper"; };
    what.addEventListener("change", show);
    show();
    const box = el("form", { className: "cr-write" }, field("Their email address", email), field("Their name", name, "If you know it."), field("What they ask for", what), otherField, shopField,
      field("The day they asked", askedOn, "The 30 days count from it."), field("How they asked", how), field("What they wrote", note), said, el("div", { className: "cr-card-actions" }, el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: row.id ? "Save" : "Add it" })));
    box.addEventListener("submit", (event) => {
      event.preventDefault();
      trying(said, async () => { const { id } = await call("save", { id: row.id, email: email.value, name: name.value, what: what.value, other: other.value, shopId: shop.value || null, how: how.value, askedOn: askedOn.value, note: note.value }); say("The request is saved."); await again(id); })(box.querySelector("[type=submit]"));
    });
    openDrawer(row.id ? "Change the request" : "Add a request", null, [box]).classList.add("cr-fix");
    email.focus();
  }

  /** What to do first, by what they asked. */
  function work(row, said) {
    const look = press("See what you hold", "secondary", trying(said, async () => {
      const page = await call("copy", { id: row.id });
      const link = el("a", { href: URL.createObjectURL(new Blob([page.html], { type: "text/html" })), download: page.name });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 20_000);
      say("It’s in your downloads.");
    }));
    const theirs = press("Open their page", "secondary", () => { closeDrawer(); openPerson(row.email); });
    const step = (title, words, ...kids) => el("section", { className: "cr-fix-what" }, el("h3", { textContent: title }), words ? el("p", { textContent: words }) : null, ...kids);
    if (row.what === "copy") return step("Look at it first", "One page with everything Colophon holds about them. Your private notes and what you wrote to them are in it. Why somebody is blocked is not.", el("div", { className: "cr-card-actions" }, look));
    if (row.what === "correct") return step("Put it right", "Their page shows what Colophon holds. A shop’s name or address is changed on the shop’s own page.", el("div", { className: "cr-card-actions" }, theirs, look));
    if (row.what === "stop") {
      if (row.stopped) return step("Their news is stopped", [row.stopped.shops ? `For ${plural(row.stopped.shops, "shop")} of theirs` : null, row.stopped.line ? "On the waiting list" : null].filter(Boolean).join(". ").concat(".").replace(/^\.$/, "They weren’t getting any."));
      return step("Stop it first", "They’re taken off for every shop of theirs, and on the waiting list. Emails about their account still go.", el("div", { className: "cr-card-actions" }, press("Stop their news", "primary", trying(said, async () => { await call("stop", { id: row.id }); say("Their news is stopped. Now tell them."); await again(row.id); }))));
    }
    if (row.what === "shopper") return step(`Tell ${row.shopName ?? "the shop"}`, "It answers for its own shoppers, and has the tools to do it.", el("div", { className: "cr-card-actions" }, press("Write to the shop", "secondary", () => writeTo({ shopId: row.shopId, name: row.shopName }, shopWords(row), () => detail(row)))));
    if (row.what !== "delete") return null;
    if (row.erased?.finished) return step("Deleted", `On ${day(row.erased.at)}: ${Object.entries(GONE).filter(([part]) => row.erased[part]).map(([, words]) => words).join(", ") || "nothing was left to delete"}.`);
    const about = el("div", {}, el("p", { textContent: "Reading what they have…" }));
    const kept = (words, items) => el("p", {}, el("strong", { textContent: `${words}: ` }), `${items.map((item, i) => (i ? item[0].toLowerCase() + item.slice(1) : item)).join("; ")}.`);
    const fill = async () => {
      try {
        const plan = await call("plan", { id: row.id });
        const { goes, stays, blockers } = plan;
        if (blockers.length) {
          about.replaceChildren(el("p", { textContent: "Something is in the way:" }), el("ul", {}, ...blockers.map((one) => el("li", { textContent: one.words }))), el("div", { className: "cr-card-actions" }, theirs));
          return;
        }
        const typed = el("input", { className: "rp-input", autocomplete: "off", placeholder: row.email });
        about.replaceChildren(row.erased ? el("p", { textContent: "It stopped partway. Delete them again to finish it." }) : "", kept("Goes", goes.length ? goes : ["Nothing more is held about them"]), kept("Stays", stays.map((id) => KEPT[id]?.[0] ?? id)),
          ...(goes.length || row.erased ? [field("Type their address to confirm", typed), el("div", { className: "cr-card-actions" }, press("Delete them", "danger", trying(said, async () => {
            if (!(await askYes(`Delete ${row.email} from Colophon? It can’t be undone.`, { yes: "Delete them" }))) return;
            await call("erase", { id: row.id, confirmEmail: typed.value });
            say("They’re deleted. Now tell them.");
            await again(row.id);
          })))] : []));
      } catch (failure) { about.replaceChildren(el("p", { textContent: failure.message }), press("Try again", "secondary", fill)); }
    };
    fill();
    return step("What goes, and what stays", null, about);
  }

  function detail(row) {
    const said = trouble();
    const done = row.state === "done";
    const [level, words] = done ? ["good", "Answered"] : leftWords(row.left);
    const about = facts({ el }, [["Asks for", askWords(row)], ["Asked", `${day(row.askedOn)}. ${WAYS[row.how]}`], done ? null : ["Answer by", day(row.dueOn)], row.shopName ? ["Shop", row.shopName] : null, row.note ? ["They wrote", row.note] : null].filter(Boolean));
    const head = chips({ el }, [{ words, tint: level === "bad" ? "alert" : level === "warn" ? "apricot" : level === "good" ? "mint" : "sky" }]);
    if (done) {
      openDrawer(who(row), null, [head, about, el("section", { className: "cr-fix-what" }, el("h3", { textContent: row.answer.told ? "What you answered" : "Answered another way" }), row.answer.words ? el("p", { className: "cr-pre", textContent: row.answer.words }) : null, row.answer.copy ? el("p", { textContent: "With a copy of everything you held." }) : null), said,
        row.email ? el("div", { className: "cr-card-actions" }, press("Open it again", "ghost", trying(said, async () => { await call("open", { id: row.id }); await again(row.id); }))) : ""]).classList.add("cr-fix");
      return;
    }
    let french = false;
    let own = false;
    const start = () => answerWords({ what: row.what, erased: row.erased, stopped: row.stopped, french, shop: row.shopName ?? "" });
    const letter = el("textarea", { className: "rp-textarea", rows: 6, maxLength: 5000, value: start(), placeholder: row.what === "delete" && !row.erased?.finished ? "Delete them first, and your answer is written here." : row.what === "stop" && !row.stopped ? "Stop their news first, and your answer is written here." : "" });
    letter.addEventListener("input", () => { own = true; });
    const copy = el("input", { type: "checkbox", checked: true });
    const speak = el("div", {});
    const drawSpeak = () => speak.replaceChildren(picks({ el }, [{ id: "en", words: "English" }, { id: "fr", words: "French" }], french ? "fr" : "en", (id) => { french = id === "fr"; if (!own) letter.value = start(); drawSpeak(); }, "Language of the answer"));
    drawSpeak();
    const send = (tell) => trying(said, async () => {
      if (!tell && !(await askYes("Mark it as answered without an email? Use it when you already answered them.", { yes: "It’s answered" }))) return;
      await call("close", { id: row.id, words: letter.value, tell, french, withCopy: tell && row.what === "copy" && copy.checked });
      closeDrawer();
      say(tell ? "Your answer is on its way." : "It’s marked as answered.");
      await read();
      changed?.();
    });
    openDrawer(who(row), null, [head, about, work(row, said),
      el("section", { className: "cr-write cr-fix-also" }, el("h3", { textContent: "Answer them" }), speak, field(`To ${row.email}`, letter), row.what === "copy" ? el("label", { className: "rp-check" }, copy, el("span", { textContent: "Put everything you hold about them at the end of this email" })) : null),
      said, el("div", { className: "cr-card-actions" }, press("Send the answer", "primary", send(true)), press("I answered another way", "secondary", send(false)), press("Change", "ghost", () => form(row)))].filter(Boolean)).classList.add("cr-fix");
  }

  addButton?.addEventListener("click", async () => { try { if (!view) await read(); form(); } catch (failure) { say(failure.message); } });
  return { open, /** From somebody's own page. */ async start(about) { try { if (!view) await read(); form(about); } catch (failure) { say(failure.message); } } };
}
