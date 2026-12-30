// Behind the scenes › Set up › Your team (control-room/helpers.js): who can open the control room and what each may do.
// Adding somebody sends nothing: they open the same address and sign in with Google. Pure DOM through the page's `el`.
import { board, rows } from "./rows.js";
import { face } from "./tiles.js";

export const JOBS = Object.freeze({
  viewer: ["Can look", "Sees the pages here, money too. Changes nothing."],
  support: ["Answers shops", "Answers questions, writes help pages, keeps notes and sends an email again. Can’t touch money, prices or updates."],
  billing: ["Looks after money", "Gives money back or free months, lengthens a trial, settles a bill and keeps the books. Can’t end a plan, change prices or write to every shop."],
  owner: ["Owner", "Does everything here: money, prices, updates and adding people."],
  backup: ["Backup person", "Opens only the Emergency page, if you can’t."],
});

export function createTeamPage({ el, api, host, day, unread, waiting, say, askYes, address }) {
  let view = null;
  const press = (words, tone, onPress, more = {}) => { const b = el("button", { type: "button", className: `rp-btn rp-btn-${tone}`, textContent: words, ...more }); b.addEventListener("click", () => onPress(b)); return b; };
  const trouble = () => el("p", { className: "cr-fix-said", role: "alert" });
  const trying = (said, work) => async (b) => { b.disabled = true; said.textContent = ""; try { await work(); } catch (failure) { said.textContent = failure.message; } finally { b.disabled = false; } };
  const field = (words, control, hint = null) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control, hint ? el("span", { className: "rp-hint", textContent: hint }) : null);

  async function open() {
    if (!view) host.replaceChildren(waiting());
    try { view = await api("GET", "/control/team"); draw(); } catch (failure) { unread(host, "The people couldn’t be read", failure, open); }
  }
  const choices = (picked) => ["viewer", "support", "billing", "owner"].map((job) => el("option", { value: job, textContent: JOBS[job][0], selected: job === picked }));

  function draw() {
    const said = trouble();
    const list = rows({ el }, view.members.map((m) => {
      const mine = m.email === view.you;
      const pick = view.canChange && !m.fixed && !mine ? el("select", { className: "rp-select cr-team-job", ariaLabel: `What ${m.email} can do` }, ...choices(m.job)) : null;
      pick?.addEventListener("change", async () => {
        const job = pick.value;
        // An owner can add and take off people, so that one is asked about.
        if (job === "owner" && !(await askYes(`Make ${m.email} an owner? They can do everything you can: money, prices, updates and adding people.`, { yes: "Make them an owner" }))) { pick.value = m.job; return; }
        said.textContent = "";
        try { view = await api("POST", "/control/team/save", { email: m.email, role: job }); say(`${m.email}: ${JOBS[job][0].toLowerCase()}.`); } catch (failure) { said.textContent = failure.message; }
        draw();
      });
      return {
        picture: face({ el }, m.email), title: mine ? `${m.email} (you)` : m.email,
        sub: [JOBS[m.job][1], m.lastDidAt ? `Last did something ${day(m.lastDidAt)}.` : m.addedAt ? `Added ${day(m.addedAt)}, nothing done yet.` : null].filter(Boolean).join(" "),
        ...(pick ? { action: el("span", { className: "cr-team-tools" }, pick, press("Take off", "ghost", async (b) => {
          if (await askYes(`Take ${m.email} off? They can’t open the control room any more, starting now.`, { yes: "Take them off" })) await trying(said, async () => { view = await api("POST", "/control/team/remove", { email: m.email }); draw(); say(`${m.email} is off your team.`); })(b);
        })) } : { tag: el("span", { className: "cr-fact-chip", textContent: JOBS[m.job][0] }) }),
      };
    }), { label: "Who can open the control room" });
    host.replaceChildren(...[
      board({ el }, { title: "Who can come in", lead: view.canChange ? "Everything anybody does here is in History, under their name." : "You can look at this. An owner changes it." }, said, list),
      view.canChange ? addTile() : null,
    ].filter(Boolean));
  }

  function addTile() {
    const said = trouble();
    const email = el("input", { className: "rp-input", type: "email", autocomplete: "off", placeholder: "name@example.com", required: true });
    let job = "viewer";
    const box = el("div", { className: "cr-team-jobs", role: "radiogroup", ariaLabel: "What they can do" }, ...["viewer", "support", "billing", "owner"].map((id) => {
      const radio = el("input", { type: "radio", name: "team-job", value: id, checked: id === job });
      radio.addEventListener("change", () => { job = id; });
      return el("label", {}, radio, el("span", {}, el("strong", { textContent: JOBS[id][0] }), el("span", { textContent: JOBS[id][1] })));
    }));
    const form = el("form", { className: "cr-write", noValidate: true }, field("Their Google address", email), box, said, el("div", { className: "cr-actions" }, el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Add them" })));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const who = email.value.trim().toLowerCase();
      if (job === "owner" && !(await askYes(`Make ${who} an owner? They can do everything you can: money, prices, updates and adding people.`, { yes: "Make them an owner" }))) return;
      await trying(said, async () => { view = await api("POST", "/control/team/save", { email: who, role: job }); draw(); say(`${who} can come in now. Tell them to open ${address()} and sign in with Google.`); })(form.querySelector("[type=submit]"));
    });
    return board({ el }, { title: "Add somebody", lead: `Nothing is sent. Tell them to open ${address()} and sign in with Google.` }, form);
  }
  return { open };
}
