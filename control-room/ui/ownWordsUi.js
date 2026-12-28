// "Your own words" on one of Colophon's automatic emails (Emails › From Colophon): a subject where the email may have
// one, and a line of the owner's own near the end. What is typed is drawn in the real email beside it before anything is
// kept, French in its own boxes. The email's dates, amounts and buttons can't be changed here.

const EMPTY = Object.freeze({ subject: "", line: "", subjectFr: "", lineFr: "" });
const boxes = (words) => ({ subject: words?.subject ?? "", line: words?.line ?? "", subjectFr: words?.subjectFr ?? "", lineFr: words?.lineFr ?? "" });
const tidy = (words) => Object.fromEntries(Object.entries(words).map(([key, value]) => [key, value.replace(/\s+/g, " ").trim()]));
export const sameWords = (a, b) => JSON.stringify(tidy(boxes(a))) === JSON.stringify(tidy(boxes(b)));

/**
 * `row` is one email of GET /control/emails (its `own`: { subject, shop, words }). `typed` is what was left unkept in it
 * last time, if anything. `onType(words)` draws the email again; `save(words)` keeps them. Gives { node, words(),
 * unkept(), speak(language) }.
 */
export function ownWordsBox({ el, row, typed = null, onType, save, language = "en" }) {
  const kept = boxes(row.own.words);
  let now = boxes(typed ?? kept);
  let speaking = language;
  const id = (part) => `own-${row.kind}-${part}`;
  const key = (part) => (speaking === "fr" ? `${part}Fr` : part);

  const subject = el("input", { className: "rp-input", id: id("subject"), maxLength: 90, autocomplete: "off" });
  const line = el("textarea", { className: "rp-textarea", id: id("line"), rows: 3, maxLength: 280 });
  const lineLabel = el("label", { className: "rp-label", htmlFor: id("line") });
  const subjectLabel = el("label", { className: "rp-label", htmlFor: id("subject") });
  const hint = el("p", { className: "rp-hint", id: id("hint") });
  line.setAttribute("aria-describedby", id("hint"));
  const said = el("p", { className: "cr-own-said", role: "alert" });
  const keep = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Keep these words" });
  const usual = el("button", { type: "button", className: "rp-btn rp-btn-secondary", textContent: "Use the usual words" });

  const show = () => {
    const changed = !sameWords(now, kept);
    keep.disabled = !changed;
    usual.hidden = sameWords(kept, EMPTY) && sameWords(now, EMPTY);
    const other = now[speaking === "fr" ? "line" : "lineFr"].trim();
    hint.textContent = speaking === "fr"
      ? "Left empty, emails in French keep their usual words."
      : `It goes near the end, after the button.${row.own.shop ? " {shop} becomes the shop’s name." : ""}${row.french && now.line.trim() && !other ? " Emails in French won’t have it until you write it there too." : ""}`;
  };
  const draw = () => {
    subjectLabel.textContent = speaking === "fr" ? "Subject, in French" : "Subject";
    lineLabel.textContent = speaking === "fr" ? "A line of your own, in French" : "A line of your own";
    subject.value = now[key("subject")];
    line.value = now[key("line")];
    subject.placeholder = speaking === "fr" ? "The usual French subject" : "The usual subject";
    show();
  };
  let wait;
  const type = () => {
    now = { ...now, [key("subject")]: subject.value, [key("line")]: line.value };
    said.textContent = "";
    show();
    clearTimeout(wait);
    wait = setTimeout(() => onType(now), 350);
  };
  subject.addEventListener("input", type);
  line.addEventListener("input", type);
  const send = async (words) => {
    said.textContent = "";
    keep.disabled = true; usual.disabled = true;
    try { await save(words); } catch (failure) { said.textContent = failure.message; usual.disabled = false; show(); }
  };
  usual.addEventListener("click", () => {
    // Nothing kept yet: only the boxes are emptied.
    if (sameWords(kept, EMPTY)) { now = { ...EMPTY }; draw(); onType(now); return; }
    send(EMPTY);
  });
  const form = el("form", { className: "cr-own-form", noValidate: true },
    row.own.subject ? el("div", { className: "rp-field" }, subjectLabel, subject) : null,
    el("div", { className: "rp-field" }, lineLabel, line, hint),
    said, el("div", { className: "cr-actions" }, keep, usual));
  form.addEventListener("submit", (event) => { event.preventDefault(); if (!keep.disabled) send(now); });
  draw();
  const node = el("details", { className: "cr-own", open: !sameWords(now, EMPTY) },
    el("summary", {}, el("b", { textContent: sameWords(kept, EMPTY) ? "Add your own words" : "Your own words" }),
      el("span", { textContent: sameWords(kept, EMPTY) ? (row.own.subject ? "Your subject, or a line near the end" : "A line near the end") : "In every one of these from now on" })), form);
  return { node, words: () => now, unkept: () => !sameWords(now, kept), speak: (wanted) => { speaking = wanted; draw(); } };
}
