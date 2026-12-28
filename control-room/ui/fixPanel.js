// The Fix it panel (control room, December 2026): what happened at a shop in plain words, a button for each thing that
// can be done about it from here, and a note to the owner already written. The words and steps come from todo.js; `run`
// (app.js FIXES) does each step and says how it went. Pure DOM through the `el` the page passes in.
import { shopPicture } from "../shopPicture.js";
import { icon } from "./todayUi.js";

/**
 * A note to a shop's owner, ready to change and send. `written(owner, me, done)` drafts it and drafts it again as steps
 * are done, until a word is changed; without it the note starts empty. Without `foot` it has no Send button of its own:
 * the page sends it with `post()`, which says true once it has gone. Returns { box, write, focus, post }.
 */
export function buildNote({ el, button, item, me, written = null, ticket = null, done = new Set(), send, changed = () => {}, foot = true }) {
  const who = item.owner || "the owner";
  const subject = el("input", { className: "cr-note-subject", type: "text", maxLength: 200, ariaLabel: "Subject", placeholder: written ? "" : "Subject" });
  const body = el("textarea", { className: "cr-note-body", maxLength: 5000, rows: 7, ariaLabel: `Your note to ${who}`, placeholder: `Write to ${who}. It is emailed to them.` });
  let touched = false;
  const grow = () => { body.style.height = "auto"; if (body.scrollHeight) body.style.height = `${body.scrollHeight + 2}px`; };
  const write = () => {
    if (touched) return;
    const note = written?.(item.owner, me, done);
    subject.value = ticket ? ticket.subject : note?.subject ?? "";
    body.value = note?.body ?? `Hi${item.owner ? ` ${item.owner}` : ""},\n\n\n\n${me}`;
    grow();
    requestAnimationFrame(grow); // its height can only be measured once it is on the page
  };
  for (const field of [subject, body]) field.addEventListener("input", () => { touched = true; grow(); });
  const post = button(`Send to ${who}`, "primary");
  const said = el("p", { className: "cr-fix-said", role: "status" });
  const box = el("section", { className: "cr-note", ariaLabel: `Tell ${who}` },
    el("h3", { textContent: `Tell ${who}` }),
    el("div", { className: "cr-note-box" }, ticket ? el("p", { className: "cr-note-answers", textContent: `Answers their question “${ticket.subject}”.` }) : subject, body),
    foot && el("div", { className: "cr-note-foot" }, el("span", { textContent: written ? "Written for you. Change anything." : "It goes by email, from you." }), post), said);
  const sendIt = async () => {
    if (!body.value.trim() || (!ticket && !subject.value.trim())) { (body.value.trim() ? subject : body).focus(); said.textContent = body.value.trim() ? "Give it a subject first." : "Write something first."; return false; }
    post.disabled = true;
    post.textContent = "Sending…";
    try {
      const { to } = await send(item, { subject: subject.value, body: body.value, ticket });
      const sent = el("p", { className: "cr-fix-sent", role: "status", tabIndex: -1 }, icon("check"), el("span", { textContent: `Sent to ${to}. If they answer, it shows in your Inbox.` }));
      box.replaceChildren(sent);
      sent.focus(); // the button is gone: keep the keyboard (and Escape) inside the panel
      changed();
      return true;
    } catch (failure) {
      post.disabled = false;
      post.textContent = `Send to ${who}`;
      said.textContent = failure.message;
      return false;
    }
  };
  post.addEventListener("click", sendIt);
  return { box, write, post: sendIt, focus: () => (ticket || subject.value ? body : subject).focus() };
}

/**
 * The parts of the panel for one to-do item, for the panel itself and for the block on the shop's own page:
 * { what, steps, also, note }.
 *   run(step, item)          -> { done, words }     does the step; a thrown error's message is shown under it
 *   go(step, item)                                   for steps that only open another page
 *   ask(words)               -> true on yes
 *   send(item, { subject, body, ticket }) -> { to }  emails the note
 *   changed()                                        something was fixed or sent: Today reads again
 */
export function buildFixParts({ el, button, item, me, run, go, ask, send, changed }) {
  const done = new Set();
  const who = item.owner || "the owner";
  const [first] = item.parts;

  // ── The note: rewritten as steps are done, until you change a word of it. ──
  const written = item.parts.find((part) => part.note)?.note ?? null;
  // A note about something else is never sent as the answer to what they asked.
  const ticket = !written || item.about ? item.tickets[0] ?? null : null;
  const { box, write, focus } = buildNote({ el, button, item, me, written, ticket, done, send, changed });
  let note = box;
  if (written) {
    write();
  } else {
    // Nothing needs saying to the owner here, so the note waits behind a quiet button.
    const open = button(`Write to ${who}`, "ghost");
    note = el("div", { className: "cr-note-later" }, open);
    open.addEventListener("click", () => { note.replaceWith(box); write(); focus(); });
  }

  // ── What can be done here, each with its button. ──
  const stepRow = (step) => {
    const act = button(step.label, step.main ? "primary" : "secondary");
    if (!step.main) act.classList.add("cr-outline");
    const words = el("p", { className: "cr-todo-why", textContent: step.words });
    const answer = el("p", { className: "cr-fix-said", role: "status" });
    act.setAttribute("aria-label", `${step.label}: ${step.title}`);
    act.addEventListener("click", async () => {
      if (["go", "open-shop"].includes(step.do)) return go(step, item);
      if (step.ask && !(await ask(step.ask))) return;
      act.disabled = true;
      act.textContent = "Working…";
      answer.textContent = "";
      try {
        const result = await run(step, item);
        answer.textContent = result.words ?? "";
        answer.dataset.tone = result.done ? "good" : "warn";
        if (result.done) {
          done.add(step.do);
          const mark = el("span", { className: "cr-fix-done", tabIndex: -1 }, icon("check", 18), "Done");
          act.replaceWith(mark);
          mark.focus();
          words.hidden = true;
          if (written) write();
          changed();
          return;
        }
      } catch (failure) {
        answer.textContent = failure.message;
        answer.dataset.tone = "warn";
      }
      act.disabled = false;
      act.textContent = step.label;
    });
    return el("li", { className: "cr-fix-step" }, el("div", { className: "cr-todo-words" }, el("h4", { textContent: step.title }), words, answer), act);
  };
  const steps = (part) => (part.steps.length ? el("ul", { className: "cr-fix-steps" }, ...part.steps.map(stepRow)) : null);

  return {
    what: el("section", { className: "cr-fix-what" }, el("h3", { textContent: "What happened" }), el("p", { textContent: first.happened || first.why })),
    steps: steps(first),
    also: item.parts.slice(1).map((part) => el("section", { className: "cr-fix-also" }, el("h3", { textContent: part.title }), el("p", { textContent: part.happened || part.why }), steps(part))),
    note,
  };
}

/** The Fix it panel's body: the shop's picture, then its parts. */
export function buildFixPanel(context) {
  const { item } = context;
  const { what, steps, also, note } = buildFixParts(context);
  return [shopPicture({ name: item.name, website: item.website, off: item.off, size: "wide" }), what, steps, ...also, note];
}
