// Go through your day (control room, 28 December 2026): everything on Today's list, one thing at a time. This file turns
// the to-do items (todo.js) into cards and says what each one can do; ui/dayPage.js draws them and app.js does the work.
// Nothing here presses anything, so it is tested without a page. Plain browser JavaScript.
//
//   buildDeck({ items, starters }) -> [card]
//     card { key, kind, item, … }
//       kind "fix"       something wrong at a shop: options to tick, and a note to its owner
//       kind "question"  somebody wrote: `ticket` is the one to answer
//       kind "websites"  starter websites waiting for a yes: `starters`
//       kind "open"      something only its own page can settle: `href`, or a `step` that opens the shop
//
// A card keeps its item's key, and the page asks for the item again when it gets there: by then it may be settled.

/** Steps that open another page instead of doing something. */
const ELSEWHERE = new Set(["go", "open-shop"]);
/** Steps that only look. They are ticked by themselves when there is nothing better to do, and never ask first. */
const LOOKS = new Set(["check-shop", "address-check"]);
/** Steps whose tick is a clear enough yes: easy to undo, and no money moves. Every other one with a question still asks. */
const EASY = new Set(["address-free"]);

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
export const numberWord = (n) => NUMBERS[n] ?? String(n);

/** The note written for the owner about this item, or null. */
export const noteOf = (item) => item.parts.find((part) => part.note)?.note ?? null;

/** What can be done about an item from here: [{ id, step, title, words, on, asks }], ticked where it is the obvious thing. */
export function optionsOf(item) {
  const note = noteOf(item);
  const steps = item.parts.flatMap((part, p) => part.steps.filter((step) => !ELSEWHERE.has(step.do)).map((step, s) => ({ part, p, s, step })));
  const main = steps.some(({ step }) => step.main);
  const seen = new Set();
  return steps.filter(({ step }) => {
    // The same check offered for two problems of one shop is one check.
    const id = LOOKS.has(step.do) ? `${step.do}:${step.args?.domain ?? ""}` : null;
    if (id && seen.has(id)) return false;
    seen.add(id);
    return true;
  }).map(({ part, p, s, step }) => ({
    id: `${p}.${s}`, step, title: step.title, words: step.words, looks: LOOKS.has(step.do),
    about: p ? part.title : "",
    on: Boolean(step.main) || (LOOKS.has(step.do) && !main && !note && p === 0),
    asks: step.ask && !EASY.has(step.do) ? step.ask : "",
  }));
}

/** Whether an item with nothing but a note sent about it should rest for a week, so tomorrow isn't the same note again. */
export const restsAfterNote = (item, stepsDone) => stepsDone === 0 && !item.off && item.parts.length > 0;

/** The card for one question somebody asked. */
export const questionCard = (item, ticket) => ({ key: `question:${ticket.id}`, itemKey: item.key, kind: "question", ticketId: ticket.id });

function cardsOf(item) {
  const tickets = item.tickets ?? [];
  const questions = (list) => list.map((ticket) => questionCard(item, ticket));
  if (item.key.startsWith("ticket:")) return questions([{ id: item.key.slice("ticket:".length) }]);
  if (!item.parts.length) return tickets.length ? questions(tickets) : [{ key: item.key, itemKey: item.key, kind: "open", href: item.action.href }];
  const written = noteOf(item);
  // The note about their web address answers the question they asked about it. Any other question gets its own answer,
  // and so does this one when no note goes (ui/dayPage.js puts it back).
  const answered = item.about && written ? 1 : 0;
  const away = item.parts.flatMap((part) => part.steps).find((step) => ELSEWHERE.has(step.do)) ?? null;
  const first = optionsOf(item).length || written
    ? { key: item.key, itemKey: item.key, kind: "fix" }
    : { key: item.key, itemKey: item.key, kind: "open", step: away ?? { do: "open-shop" } };
  return [first, ...questions(tickets.slice(answered))];
}

/** Every card for today, in the order of the list. Websites waiting for a yes come last: nothing is wrong there. */
export function buildDeck({ items = [], starters = [] }) {
  const cards = items.flatMap(cardsOf);
  if (starters.length) cards.push({ key: "websites", kind: "websites", ids: starters.map((s) => s.id) });
  return cards;
}

/** The words on the main button: "Do both, then next". `steps` and `note` are what is ticked. */
export function goWords({ steps = 0, note = false, last = false }) {
  const then = last ? "then finish" : "then next";
  const n = steps + (note ? 1 : 0);
  if (!n) return last ? "Finish" : "Next";
  if (n === 1) return `${note ? "Send it" : "Do it"}, ${then}`;
  return n === 2 ? `Do both, ${then}` : `Do all ${n}, ${then}`;
}

/** The line at the end: "Seven done, two for later. It took 11 minutes." */
export function endLine({ done, later, minutes }) {
  if (!done && !later) return "Nothing needs you right now.";
  const parts = [done ? `${numberWord(done)} done` : "", later ? `${done ? numberWord(later).toLowerCase() : numberWord(later)} for later` : ""].filter(Boolean).join(", ");
  return `${parts}. It took ${minutes <= 1 ? "a minute" : plural(minutes, "minute")}.`;
}

/** "Moth Press and Kestrel Books", "Moth Press, Kestrel Books and 2 more". */
export function namesOf(names) {
  const list = [...new Set(names)];
  if (list.length <= 2) return list.join(" and ");
  if (list.length === 3) return `${list[0]}, ${list[1]} and ${list[2]}`;
  return `${list[0]}, ${list[1]} and ${list.length - 2} more`;
}
