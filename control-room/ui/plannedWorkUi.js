// Behind the scenes › Emergency › Planned work (control-room/plannedWork.js): what is coming or under way, and the form
// that tells shops ahead. Pure DOM through the `el` the page passes in.
import { NOTICE_WORDS } from "../plannedWords.js";
import { board, picks, rows } from "./rows.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const LONG = [[15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [120, "2 hours"], [240, "4 hours"], [480, "8 hours"], [1440, "A whole day"]];
const pad = (n) => String(n).padStart(2, "0");

/** "Tuesday, December 29, 6:00 AM to 7:00 AM", on this computer's clock. */
export function workTime({ startsAt, endsAt }) {
  const [from, to] = [new Date(startsAt), new Date(endsAt)];
  const clock = (d) => d.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
  return `${from.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}, ${clock(from)} to ${clock(to)}`;
}

export function createPlannedWorkBoard({ el, api, host, unread, say, askYes, openDrawer, closeDrawer }) {
  const press = (words, tone, onPress) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words }); b.addEventListener("click", () => onPress(b)); return b; };

  async function open() {
    try { draw(await api("GET", "/control/planned-work")); } catch (failure) { unread(host, "Planned work couldn’t be read", failure, open); }
  }
  const act = (path, body, words) => async (b) => { b.disabled = true; try { const done = await api("POST", `/control/planned-work/${path}`, body); say(words(done)); await open(); } catch (failure) { say(failure.message); b.disabled = false; } };

  function draw({ items, shops }) {
    const now = Date.now();
    host.replaceChildren(board({ el }, { title: "Planned work", aside: press("Plan some work", "secondary", () => form(shops)), lead: "Tell shops before something will be slow or closed. It’s on the status page until it’s over." },
      items.length ? rows({ el }, items.map((item) => {
        const on = Date.parse(item.startsAt) <= now;
        return {
          mark: "clock", tint: on ? "apricot" : "sky", title: workTime(item), sub: `${item.words}${item.told.length ? ` ${plural(item.told.length, "shop")} emailed.` : ""}`, level: on ? "warn" : "none", words: on ? "Under way" : "Coming", unfolded: on,
          more: [el("div", { className: "cr-card-actions" }, ...(on
            ? [press("It’s done", "primary", act("done", { id: item.id }, () => "It’s off the status page.")), press("30 minutes more", "secondary", act("longer", { id: item.id, minutes: 30 }, () => "The status page says 30 minutes more."))]
            : [press("Call it off", "secondary", async (b) => {
              if (item.told.length && !(await askYes(`Call it off, and email the ${plural(item.told.length, "shop")} you told?`, { yes: "Call it off" }))) return;
              await act("off", { id: item.id }, (done) => `It’s called off.${done.told ? ` ${plural(done.told, "shop")} told.` : ""}`)(b);
            })]))],
        };
      }), { label: "Planned work" }) : null));
  }

  function form(shops) {
    const tomorrow = new Date(Date.now() + 86_400_000);
    let what = "admin";
    const other = el("input", { className: "rp-input", maxLength: 300, placeholder: "New photos may take a while to show." });
    const otherField = el("label", { className: "rp-field", hidden: true }, el("span", { className: "rp-label", textContent: "What shops will notice" }), other);
    const field = (words, control) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control);
    const day = el("input", { className: "rp-input", type: "date", value: `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}` });
    const time = el("input", { className: "rp-input", type: "time", value: "06:00" });
    const long = el("select", { className: "rp-select" }, ...LONG.map(([value, textContent]) => el("option", { value: String(value), textContent, selected: value === 60 })));
    const note = el("input", { className: "rp-input", maxLength: 300 });
    const tell = el("input", { type: "checkbox", checked: shops > 0 });
    const said = el("p", { className: "cr-fix-said", role: "alert" });
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary" });
    const show = () => { otherField.hidden = what !== "other"; go.textContent = tell.checked ? "Tell shops" : "Put it up"; };
    tell.addEventListener("change", show);
    const box = el("form", { className: "cr-write", noValidate: true },
      el("div", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "What will shops notice?" }), picks({ el }, Object.entries(NOTICE_WORDS).map(([id, [words]]) => ({ id, words })), what, (id) => { what = id; show(); }, "What will shops notice?")),
      otherField, el("div", { className: "cr-form-grid" }, field("Which day", day), field("From, on your clock", time), field("For how long", long)), field("One more line for shops, if you like", note),
      shops ? el("label", { className: "rp-check" }, tell, el("span", { textContent: `Email ${shops === 1 ? "your open shop" : `all ${shops} open shops`}, each in its own time` })) : null, said, el("div", { className: "cr-write-foot" }, go));
    box.addEventListener("submit", async (event) => {
      event.preventDefault();
      go.disabled = true; said.textContent = "";
      try {
        const starts = new Date(`${day.value}T${time.value}`);
        if (Number.isNaN(starts.getTime())) throw new Error("Pick a day and a time.");
        if (!tell.checked || (await askYes(`Email ${plural(shops, "open shop")} about work on ${starts.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}?`, { yes: "Email them" }))) {
          const done = await api("POST", "/control/planned-work/save", { what, other: other.value, note: note.value, startsAt: starts.toISOString(), minutes: Number(long.value), tell: tell.checked });
          closeDrawer(); say(`It’s on the status page.${done.told ? ` ${plural(done.told, "shop")} emailed.` : ""}`); await open();
          return;
        }
      } catch (failure) { said.textContent = failure.message; }
      go.disabled = false;
    });
    show();
    openDrawer("Plan some work", null, [box]).classList.add("cr-fix");
  }
  return { open };
}
