// A small form in the side panel: the choices, one line that says what will happen, and a button that names what it does.
// Used wherever the control room asks for something before it acts (a shop's bill, the launch sign-offs).

/**
 * `openDrawer`, `closeDrawer`, `askYes` and `say` are the page's; `again()` reads the page again afterwards.
 * form({ title, lead(), fields(show) -> nodes, label(), send() -> what to say, sure?() }): `show` writes the line and
 * the button again after a choice; `sure` asks once more, in the words it gives. A refusal stays in the form.
 */
export function createSideForm({ el, openDrawer, closeDrawer, askYes, say, again }) {
  return function form({ title, lead, fields, label, send, sure = null }) {
    const said = el("p", { className: "cr-fix-said", role: "alert" });
    const words = el("p", { className: "cr-write-lead" });
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary" });
    const show = () => { words.textContent = lead(); go.textContent = label(); };
    const node = el("form", { className: "cr-write", noValidate: true }, ...fields(show), words, said, el("div", { className: "cr-write-foot" }, go));
    node.addEventListener("submit", async (event) => {
      event.preventDefault();
      said.textContent = "";
      if (sure && !(await askYes(sure(), { yes: label() }))) return;
      go.disabled = true;
      try { const done = await send(); closeDrawer(); say(done); again(); } catch (failure) { said.textContent = failure.message; go.disabled = false; }
    });
    show();
    openDrawer(title, null, [node]).classList.add("cr-fix");
    return node;
  };
}
