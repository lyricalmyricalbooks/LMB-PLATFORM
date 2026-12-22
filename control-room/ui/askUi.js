// The Ask panel (control room, December 2026; control-room/README.md "Redesign four", step 4): what you asked, the answer
// with the shops it is about, and the buttons it suggests. It only looks things up and writes drafts (ask.js); nothing
// happens until you press a button. What was said stays while the page is open. Pure DOM through the `el` passed in.
import { shopPicture } from "../shopPicture.js";
import { icon } from "./todayUi.js";

/** What to offer before the first question. On a shop's own page the first one is about that shop. */
export const askIdeas = (shopName = "") => [
  ...(shopName ? [`What’s going on with ${shopName}?`] : []),
  "What should I do first today?", "Which shops haven’t sold anything this month?", ...(shopName ? [] : ["Which shops are doing best?"]),
];

/** The last few questions with their answers, for a follow-up like "write to both". */
export const askBefore = (turns) => turns.filter((t) => t.answer).slice(-3).map((t) => ({ question: t.question, words: [t.answer.words, ...t.answer.shops.map((s) => `${s.name}: ${s.line}`), t.answer.after].filter(Boolean).join(" ").slice(0, 900) }));

/**
 * The panel's body. `turns` is the list it adds to: { question, answer | problem }. `ask(question, before)` answers,
 * `press(button)` does what a button says, `openShop(shopId)` opens a shop from the grey tile.
 */
export function buildAsk({ el }, { turns, shopName = "", ask, press, openShop }) {
  const said = el("div", { className: "cr-ask-said", role: "log", ariaLabel: "What you asked" });
  const field = el("input", { type: "text", maxLength: 600, autocomplete: "off", ariaLabel: "Ask about any shop, or say what to do", placeholder: "Ask about any shop, or say what to do" });
  const go = el("button", { type: "submit", className: "cr-ask-go", ariaLabel: "Ask" }, icon("up", 20));
  let busy = false;

  const buttons = (list) => (list.length ? el("div", { className: "cr-ask-buttons" }, ...list.map((b, i) => {
    const node = el("button", { type: "button", className: `rp-btn ${i ? "rp-btn-secondary cr-outline" : "rp-btn-primary"}`, textContent: b.label });
    node.addEventListener("click", () => press(b));
    return node;
  })) : null);
  const answered = ({ words, shops, after, buttons: list }) => [
    el("p", { textContent: words }),
    shops.length ? el("ul", { className: "cr-ask-shops" }, ...shops.map((s) => {
      const open = el("button", { type: "button", className: "cr-row-open", textContent: s.name });
      open.addEventListener("click", () => openShop(s.shopId));
      return el("li", {}, shopPicture({ name: s.name, website: s.website }), el("div", {}, el("h3", {}, open), el("p", { textContent: s.line })));
    })) : null,
    after ? el("p", { textContent: after }) : null, buttons(list),
  ].filter(Boolean);

  const show = () => {
    said.replaceChildren(...turns.flatMap((turn) => [
      el("p", { className: "cr-ask-you", textContent: turn.question }),
      el("div", { className: "cr-ask-answer" }, ...(turn.answer ? answered(turn.answer)
        : turn.problem ? [el("p", { textContent: turn.problem }), buttons([])].filter(Boolean)
          : [el("p", { className: "cr-ask-wait" }, el("i"), el("i"), el("i"), el("span", { className: "rp-sr-only", textContent: "Looking it up" }))])),
    ]));
    if (!turns.length) {
      said.append(el("p", { className: "cr-ask-hello", textContent: "What would you like to know?" }), el("div", { className: "cr-ask-ideas" }, ...askIdeas(shopName).map((idea) => {
        const b = el("button", { type: "button", textContent: idea });
        b.addEventListener("click", () => send(idea));
        return b;
      })));
    }
    // The newest question at the top of what shows, so a long answer reads from its start.
    requestAnimationFrame(() => { const last = said.querySelector(".cr-ask-you:last-of-type"); if (last) said.scrollTop = last.offsetTop - said.offsetTop - 4; });
  };
  async function send(question) {
    if (busy || !question.trim()) return field.focus();
    busy = true;
    go.disabled = true;
    const before = askBefore(turns);
    const turn = { question: question.trim() };
    turns.push(turn);
    field.value = "";
    show();
    try { turn.answer = await ask(turn.question, before); } catch (failure) { turn.problem = failure.message; }
    busy = false;
    go.disabled = false;
    show();
    if (turn.problem) field.value = turn.question; // ready to send again
    field.focus();
  }
  const form = el("form", { className: "cr-ask-form" }, field, go);
  form.addEventListener("submit", (event) => { event.preventDefault(); send(field.value); });
  show();
  return { said, foot: el("div", { className: "cr-ask-foot" }, el("p", { textContent: "It can look things up and write drafts. You press the buttons." }), form), focus: () => field.focus(), send };
}
