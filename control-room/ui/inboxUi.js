// The Inbox (control room, December 2026; control-room/README.md "Redesign four", step 4): who is waiting on the left,
// the conversation with its answer box in the middle, and the shop it came from at the right. Questions and Lost access
// both use it. On a phone the list comes first and a conversation opens over it. Pure DOM through the `el` passed in.
import { shopPicture } from "../shopPicture.js";
import { agoWords, planWords } from "./shopsUi.js";
import { blank } from "./rows.js";
import { icon } from "./todayUi.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** How long someone has waited: "Just now", "20 minutes", "3 hours", "Yesterday", "4 days". */
export function waitedWords(at, now = new Date()) {
  const from = Date.parse(at ?? "");
  if (Number.isNaN(from)) return "";
  const minutes = Math.max(0, Math.floor((now - from) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return plural(minutes, "minute");
  if (minutes < 1440) return plural(Math.floor(minutes / 60), "hour");
  const days = Math.max(1, Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / 86_400_000));
  return days === 1 ? "Yesterday" : plural(days, "day");
}
/** The same in a sentence: "just now", "3 hours ago", "yesterday". */
export function sinceWords(at, now = new Date()) {
  const words = waitedWords(at, now);
  return !words ? "" : /^(Just now|Yesterday)$/.test(words) ? words.toLowerCase() : `${words} ago`;
}

/** The line under "Inbox" on each of its pages. */
export const waitingLine = (n) => (n ? `${n === 1 ? "1 person is" : `${n} people are`} waiting for you` : "Nobody is waiting for you");

/** " You usually answer in 3 hours.", or nothing before the first answer (services/support/speed.js). */
export function speedWords(speed) {
  if (!speed) return "";
  const { minutes } = speed;
  const took = minutes < 60 ? plural(Math.max(1, minutes), "minute") : minutes < 2880 ? plural(Math.round(minutes / 60), "hour") : plural(Math.round(minutes / 1440), "day");
  return `. You usually answer in ${took}`;
}

/** "On trial, 9 days left. 4 orders this week." for the card beside a conversation. */
export function aboutShop(shop, now = new Date()) {
  const orders = shop.sales?.thisWeek?.orders;
  const joined = agoWords(shop.createdAt, now);
  return [planWords(shop, now), joined ? `Joined ${joined}` : "", shop.status !== "live" ? "Still being set up" : orders === undefined ? "" : orders ? `${plural(orders, "order")} this week` : "No orders this week"]
    .filter(Boolean).map((part) => `${part}.`).join(" ");
}

/**
 * The page. `items` are the lines on the left: { id, name, website, at, line, unread }. `chosen` is the open one's id,
 * `top` what narrows the list, `middle` and `side` what is open, `empty` { title, words } when there is nothing.
 * `reading` opens the conversation over the list on a phone.
 */
export function renderInbox({ el }, { items, chosen, top = null, middle = null, side = null, empty, label, reading = false, onPick, onBack, now = new Date() }) {
  const list = items.length ? el("ul", { className: "cr-mail-list", ariaLabel: label }, ...items.map((item) => {
    const row = el("button", { type: "button", className: "cr-mail-row" }, shopPicture({ name: item.name, website: item.website }),
      el("span", { className: "cr-mail-words" },
        el("span", { className: "cr-mail-top" }, el("b", { textContent: item.name }), el("time", { dateTime: item.at ?? "", textContent: waitedWords(item.at, now) })),
        el("span", { className: "cr-mail-line", textContent: item.line })));
    if (item.id === chosen) row.setAttribute("aria-current", "true");
    row.addEventListener("click", () => onPick(item.id));
    return el("li", {}, row);
  })) : null;
  const back = el("button", { type: "button", className: "cr-back-link cr-mail-back" }, icon("back", 18), "All of them");
  back.addEventListener("click", onBack);
  return el("div", { className: "cr-mail", dataset: { ...(reading && middle ? { reading: "" } : {}), ...(items.length ? {} : { empty: "" }) } },
    el("div", { className: "cr-tile cr-mail-side" }, top,
      list ?? blank({ el }, { art: "letterbox", tint: "mint", title: empty.title, words: empty.words, samples: false })),
    middle ? el("div", { className: "cr-mail-open" }, back, middle) : null,
    side);
}

/** One conversation: its title, who and when, what was said, and the box to answer in. */
export function renderTalk({ el }, { title, by, notes = [], menu = null, said, extra = null, foot = null }) {
  return el("article", { className: "cr-tile cr-talk", ariaLabel: title },
    el("header", { className: "cr-talk-head" }, el("div", {}, el("h2", { tabIndex: -1, textContent: title }), el("p", { textContent: by }), ...notes.filter(Boolean).map((note) => el("p", { textContent: note }))), menu),
    el("ol", { className: "cr-talk-said" }, ...said.map((m) => el("li", { dataset: { from: m.from } }, m.by ? el("p", { className: "cr-talk-by", textContent: m.by }) : null, el("p", { textContent: m.words })))),
    extra, foot);
}

/** The answer box: it grows as you type. `hint` sits at the left under it, `actions` at the right. */
export function answerBox({ el }, { label, placeholder, value = "", hint = "", actions, onType = () => {} }) {
  const field = el("textarea", { rows: 4, maxLength: 5000, ariaLabel: label, placeholder });
  const words = el("p", { className: "cr-answer-hint", role: "status", textContent: hint });
  const grow = () => { field.style.height = "auto"; if (field.scrollHeight) field.style.height = `${field.scrollHeight + 2}px`; };
  field.value = value;
  field.addEventListener("input", () => { grow(); onType(field.value); });
  requestAnimationFrame(grow);
  return {
    field, hint: words, set: (text) => { field.value = text; grow(); },
    box: el("div", { className: "cr-answer" }, field, el("div", { className: "cr-answer-foot" }, words, el("div", { className: "cr-answer-actions" }, ...actions.filter(Boolean)))),
  };
}

/** The shop beside the conversation, or a line saying there isn't one yet. */
export function renderAsker({ el }, { shop = null, name, none, lines = [], actions = [] }) {
  return el("aside", { className: "cr-tile cr-asker", ariaLabel: "The shop" },
    shop ? shopPicture({ name, website: shop.website, size: "wide" }) : null,
    el("div", { className: "cr-asker-words" }, el("h3", { textContent: name }), el("p", { textContent: shop ? aboutShop(shop) : none }), ...lines.map((line) => el("p", { textContent: line }))),
    actions.length ? el("div", { className: "cr-asker-actions" }, ...actions) : null);
}
