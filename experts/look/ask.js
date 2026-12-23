// GENERATED from shared/admin-look/ask.js by shared/admin-look/sync.mjs. Edit the source, never this copy.
// A question in the page's own pop-up, instead of the browser's grey box (23 December 2026). Plain browser JavaScript on
// the native <dialog>, so Escape, focus and the page behind are handled by the browser. Styles: `.cp-ask` in
// platform-pages.css. Some in-app browsers (mail apps on a phone) block the grey box altogether; this always shows.
//   if (!await ask({ title: "Remove Ada?", text: "They lose access straight away.", ok: "Remove", mark: "bin" })) return;
//   const email = await ask({ title: "Which address did you use?", ok: "Sign in", input: { type: "email", label: "Email" } });
const MARKS = {
  bin: ["alert", "M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 11v6M14 11v6"],
  plug: ["apricot", "M12 22v-5M9 8V2M15 8V2M18 8v5a6 6 0 0 1-12 0V8z"],
  reload: ["apricot", "M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"],
  mail: ["sky", "M3 5h18v14H3zM3 7l9 6 9-6"],
};

/** Yes or no: resolves true or false. With `input`: resolves the words typed, or null when closed. */
export function ask({ title, text = "", ok, cancel, mark = "mail", input = null }) {
  const french = document.documentElement.lang.startsWith("fr");
  const make = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  };
  const [tone, path] = MARKS[mark] ?? MARKS.mail;
  const picture = make("span", { className: "cp-ask-mark" });
  picture.dataset.tone = tone;
  picture.setAttribute("aria-hidden", "true");
  picture.innerHTML = `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  const heading = make("h2", { textContent: title, id: "cp-ask-title" });
  const field = input && make("input", { type: input.type ?? "text", required: true, value: input.value ?? "", autocomplete: input.type === "email" ? "email" : "off" });
  const no = make("button", { type: "button", textContent: cancel ?? (french ? "Annuler" : "Cancel") });
  const yes = make("button", { type: "submit", className: tone === "alert" ? "danger cp-final" : "primary", textContent: ok });
  const form = make("form", {}, picture, heading, text && make("p", { textContent: text }),
    field && make("label", {}, make("span", { textContent: input.label }), field), make("div", { className: "cp-ask-actions" }, no, yes));
  const box = make("dialog", { className: "cp-ask" }, form);
  box.setAttribute("aria-labelledby", "cp-ask-title");
  return new Promise((resolve) => {
    let answer = input ? null : false;
    form.addEventListener("submit", (event) => { event.preventDefault(); answer = input ? field.value.trim() : true; box.close(); });
    no.addEventListener("click", () => box.close());
    // A click on the page behind closes it, as "no".
    box.addEventListener("click", (event) => { if (event.target === box) box.close(); });
    box.addEventListener("close", () => { box.remove(); resolve(answer); });
    document.body.append(box);
    box.showModal();
    // The safe answer is ready under Enter; a typed answer starts in its box.
    (field || no).focus();
  });
}
