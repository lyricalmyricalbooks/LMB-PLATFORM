// Marketing, as pages: reads /control/marketing and shows Growth, Campaigns, one campaign, Posts and ads, Shop stories or
// People to reach, by the address (#growth, #campaigns/<id>, #posts/<campaign>, #shop-stories, #reach). app.js hands it
// the room's own helpers; what each page looks like is marketingUi.js and postMaker.js.
import { DEFAULT_LINE, FALLBACK, FOR, REACH_KINDS, REACH_STEPS, RUNS_ON, TRIALS, withDays } from "../marketingWords.js";
import { qrSvg } from "../qr.js";
import { letterButton as press } from "./lettersUi.js";
import { longDay, monthLine, renderCampaign, renderCampaigns, renderGrowthPage, renderReach, renderStories, short, sitePicture } from "./marketingUi.js";
import { buildPostMaker } from "./postMaker.js";

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** "CA$25.50", "25,5" or "25" as cents; null when it isn't an amount. */
export function centsOf(text) {
  const typed = String(text ?? "").replace(/[^\d.,]/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", ".");
  return /^\d+(\.\d{1,2})?$/.test(typed) ? Math.round(Number(typed) * 100) : null;
}

export function createMarketingPage({ el, api, money, askYes, openDrawer, closeDrawer, unread, say, hosts, writeTo, waiting }) {
  let view = null;
  let turn = 0;
  const sayMoney = (cents) => short(money, view.growth.currency)(cents);
  const post = (path, body) => api("POST", `/control/${path}`, body);
  const field = (words, control, hint = null) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), control, hint ? el("span", { className: "rp-hint", textContent: hint }) : null);
  const text = (value, more = {}) => el("input", { className: "rp-input", value: value ?? "", ...more });
  const select = (list, value) => { const s = el("select", { className: "rp-select" }, ...list.map(([id, words]) => el("option", { value: id, textContent: words }))); s.value = value; return s; };

  /** A drawer that saves: the fields, one button, and the problem said beside it. */
  function form(title, fields, label, save, more = null) {
    const said = el("p", { className: "cr-mk-said", role: "alert" });
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: label });
    const node = el("form", { className: "cr-mk-drawer", noValidate: true }, ...fields.filter(Boolean), said, el("div", { className: "cr-mk-acts" }, go, more));
    node.addEventListener("submit", async (event) => {
      event.preventDefault();
      go.disabled = true; said.textContent = "";
      try { await save(); closeDrawer(); } catch (failure) { said.textContent = failure.message; }
      go.disabled = false;
    });
    openDrawer(title, null, [node]);
    node.querySelector("input, textarea")?.focus({ preventScroll: true });
    return node;
  }
  /** Shows a field only while a pick-list says Other. */
  const otherOf = (list, input, words) => { const row = field(words, input); const turnOn = () => { row.hidden = list.value !== "other"; }; list.addEventListener("change", turnOn); turnOn(); return row; };

  function campaignForm(c = null, ready = {}) {
    const audience = select(FOR.map((a) => [a.id, a.words]), c?.audience ?? "makers");
    const start = FOR.find((a) => a.id === audience.value) ?? FALLBACK;
    const title = text(c?.title ?? ready.title, { maxLength: 60, placeholder: "Potters, on Instagram" });
    const where = select(RUNS_ON.map((p) => [p.id, p.words]), c?.place ?? ready.place ?? "instagram");
    const other = text(c?.placeOther, { maxLength: 40 });
    const headline = text(withDays(c?.headline ?? start.headline, Math.max(c?.trialDays ?? 0, view.trialDays ?? 0)), { maxLength: 70 });
    const line = el("textarea", { className: "rp-textarea", rows: 2, maxLength: 160, value: withDays(c?.line ?? DEFAULT_LINE, Math.max(c?.trialDays ?? 0, view.trialDays ?? 0)) });
    const offered = view.starters;
    const site = select(offered.map((s) => [s.id, s.name]), "");
    const style = el("select", { className: "rp-select" });
    const shot = el("div", { className: "cr-mk-shot" });
    const styleRow = field("In which colours", style);
    const drawShot = () => shot.replaceChildren(sitePicture({ el }, { starter: site.value, style: style.value }));
    const setSite = (id, wanted) => {
      const found = offered.find((s) => s.id === id) ?? offered[0];
      if (!found) return;
      site.value = found.id;
      style.replaceChildren(...found.styles.map((s) => el("option", { value: s.id, textContent: s.name })));
      if (found.styles.some((s) => s.id === wanted)) style.value = wanted;
      styleRow.hidden = found.styles.length < 2;
      drawShot();
    };
    setSite(c?.starter ?? start.starter, c?.style ?? start.style);
    site.addEventListener("change", () => setSite(site.value));
    style.addEventListener("change", drawShot);
    let was = start;
    audience.addEventListener("change", () => {
      const next = FOR.find((a) => a.id === audience.value) ?? FALLBACK;
      // Words the person changed stay theirs.
      if (headline.value.trim() === was.headline || !headline.value.trim()) headline.value = next.headline;
      setSite(next.starter, next.style);
      was = next;
    });
    const opens = select([["website", "A website to start from"], ["pricing", "The pricing page"]], c?.opens ?? ready.opens ?? "website");
    const pageOf = el("fieldset", { className: "cr-mk-group" }, el("legend", { textContent: "The page it opens" }), field("The big words", headline), field("The line under them", line), shot, field("Website to start from", site), styleRow);
    const showPage = () => { pageOf.hidden = opens.value === "pricing"; };
    opens.addEventListener("change", showPage);
    showPage();
    const trial = select(TRIALS, c?.trialDays ?? 0);
    trial.addEventListener("change", () => { for (const box of [headline, line]) box.value = withDays(box.value, Math.max(Number(trial.value), view.trialDays ?? 0)); });
    const until = text(c?.until ?? "", { type: "date", min: today() });
    const limit = text(c?.limitCents ? String(c.limitCents / 100) : "", { inputMode: "decimal", placeholder: "150" });
    return form(c ? "Change this campaign" : "New campaign", [
      field("Its name, for you", title), field("Where you’ll put it", where), otherOf(where, other, "Where is that?"), field("Who it’s for", audience),
      field("What it opens", opens), pageOf,
      field("Free trial for the shops it brings", trial, "A longer one is said on its page. Anyone who comes while it runs keeps it, even if they open later."),
      field("Last day, if it has one", until), field("Most you want to spend", limit, "You get an email when you reach it. Leave it empty if it’s free."),
    ], c ? "Save" : "Make its link", async () => {
      const limitCents = limit.value.trim() ? centsOf(limit.value) : 0;
      if (limitCents === null) throw new Error("Write the limit as an amount, like 150.");
      const { id } = await post("campaigns/save", { ...(c ? { id: c.id } : {}), title: title.value, ...(c ? {} : { link: ready.link }), opens: opens.value, place: where.value, placeOther: other.value, audience: audience.value, starter: site.value, style: style.value, headline: headline.value, line: line.value, trialDays: Number(trial.value), until: until.value || null, limitCents });
      say(c ? "Saved." : "Its link and page are ready.");
      if (ready.link) { location.hash = `posts/${id}`; return; }
      if (location.hash === `#campaigns/${id}`) await open(); else location.hash = `campaigns/${id}`;
    });
  }

  function spendForm(c) {
    const how = select([["once", "Once"], ["daily", "Every day"]], c.perDayCents ? "daily" : "once");
    const amount = text(c.perDayCents ? String(c.perDayCents / 100) : "", { inputMode: "decimal", placeholder: "25" });
    const on = text(today(), { type: "date", max: today() });
    const onRow = field("When", on);
    const note = el("p", { className: "rp-hint", textContent: "Counted by itself each day, until you stop the campaign or write 0 here." });
    const turnOn = () => { onRow.hidden = how.value === "daily"; note.hidden = !onRow.hidden; };
    how.addEventListener("change", () => { amount.value = how.value === "daily" && c.perDayCents ? String(c.perDayCents / 100) : ""; turnOn(); });
    turnOn();
    form("What you spent", [field("How you pay", how), field(`How much, in ${view.growth.currency === "USD" ? "US" : "Canadian"} dollars`, amount), onRow, note], "Add it", async () => {
      const cents = centsOf(amount.value);
      if (cents === null) throw new Error("Write it as an amount, like 25.");
      await post("campaigns/spend", how.value === "daily" ? { id: c.id, perDayCents: cents } : { id: c.id, cents, on: on.value });
      say("Added.");
      await open();
    });
  }
  function amounts(c) {
    const list = el("ul", { className: "cr-mk-amounts" }, c.perDayCents ? el("li", {}, el("b", { textContent: sayMoney(c.perDayCents) }), el("span", { textContent: `Every day since ${longDay(c.perDaySince)}` }), press({ el }, "Stop counting", "outline", () => act(async () => { await post("campaigns/spend", { id: c.id, perDayCents: 0 }); closeDrawer(); }))) : null,
      ...[...c.spent].reverse().map((one) => el("li", {}, el("b", { textContent: sayMoney(one.cents) }), el("span", { textContent: one.daily ? `Each day, up to ${longDay(one.on)}` : longDay(one.on) }), press({ el }, "Take it out", "outline", async () => { if (!(await askYes(`Take ${sayMoney(one.cents)} out?`, { yes: "Take it out" }))) return; await act(async () => { await post("campaigns/spend", { id: c.id, take: one.id }); closeDrawer(); }); }))));
    openDrawer("Every amount", null, [list]);
  }

  function personForm(p = null) {
    const name = text(p?.name, { maxLength: 80, placeholder: "Spring Makers Fair" });
    const kind = select(REACH_KINDS, p?.kind ?? "market");
    const other = text(p?.kindOther, { maxLength: 40 });
    const note = el("textarea", { className: "rp-textarea", rows: 3, maxLength: 240, value: p?.note ?? "", placeholder: "Tables open in January" });
    const step = select(REACH_STEPS.map((s) => [s.id, s.words]), p?.step ?? "write");
    const remind = text(p?.remindOn ?? "", { type: "date" });
    const run = view.campaigns.length ? select([["", "None"], ...view.campaigns.map((c) => [c.id, c.title])], p?.campaign ?? "") : null;
    form(p ? p.name : "Add someone", [field("Who", name), field("What they are", kind), otherOf(kind, other, "What is that?"), field("Anything to remember", note), field("How far you are", step), field("Remind me on", remind, "It shows up in Today that morning."), run ? field("Their campaign", run, "So you see how many shops they brought.") : null], p ? "Save" : "Add them", async () => {
      await post("reach/save", { ...(p ? { id: p.id } : {}), name: name.value, kind: kind.value, kindOther: other.value, note: note.value, step: step.value, remindOn: remind.value || null, campaign: run?.value ?? "" });
      say("Saved.");
      await open();
    }, p ? press({ el }, "Take off the list", "outline", async () => { if (!(await askYes(`Take ${p.name} off the list?`, { yes: "Take off", danger: true }))) return; try { await post("reach/remove", { id: p.id }); closeDrawer(); await open(); } catch (failure) { say(failure.message); } }) : null);
  }

  async function act(work, done) { try { await work(); if (done) say(done); await open(); } catch (failure) { say(failure.message); } }
  const onCampaign = (c) => ({
    edit: () => campaignForm(c), spend: () => spendForm(c), amounts: () => amounts(c),
    stop: async () => { if (await askYes(`Stop “${c.title}”? Its link keeps working, so nobody with a flyer meets a closed door.`, { yes: "Stop it" })) await act(() => post("campaigns/state", { id: c.id, state: "stopped" }), "Stopped."); },
    start: () => act(() => post("campaigns/state", { id: c.id, state: "running" }), "Running again."),
    remove: async () => { if (!(await askYes(`Throw away “${c.title}”?`, { yes: "Throw it away", danger: true }))) return; try { await post("campaigns/remove", { id: c.id }); say("Thrown away."); location.hash = "campaigns"; } catch (failure) { say(failure.message); } },
    write: () => writeTo(c.waiting),
    copy: async () => { try { await navigator.clipboard.writeText(c.link); say("Link copied."); } catch { say(c.link); } },
    code: () => { const link = el("a", { href: URL.createObjectURL(new Blob([qrSvg(c.link, { paper: "#ffffff", edge: 4 })], { type: "image/svg+xml" })), download: `${c.id}-code.svg` }); link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 20_000); },
  });
  const onStory = {
    ask: async (s, from) => { if (!(await askYes(`Email ${s.owner ?? "the owner"} of ${s.name} and ask? They say yes or no on a page of their own.`, { yes: "Ask them" }))) return; from.disabled = true; await act(() => post("stories/ask", { shopId: s.shopId }), "Asked."); from.disabled = false; },
    site: async (s, on) => { if (on || await askYes(`Take ${s.name} off the website?`, { yes: "Take it off" })) await act(() => post("stories/site", { shopId: s.shopId, on }), on ? "It’s on the website." : "It’s off the website."); },
  };

  const draw = (host, inside, nodes) => { for (const node of host.closest("[data-page]").children) if (node !== host) node.hidden = inside; host.replaceChildren(...nodes.filter(Boolean)); };
  async function open() {
    const mine = (turn += 1);
    const [place, id = ""] = decodeURIComponent(location.hash.slice(1)).split("/");
    const at = { campaigns: "campaigns", posts: "posts", "shop-stories": "shop-stories", reach: "reach" }[place] ?? "growth";
    const host = hosts[at];
    if (!host.childElementCount) draw(host, false, [waiting()]);
    try {
      view = await api("GET", "/control/marketing");
      if (mine !== turn) return;
      const now = Date.now();
      for (const line of document.querySelectorAll("[data-marketing-line]")) line.textContent = `${monthLine(view.growth.joined, now).replace(/[.]$/, "")}.`;
      const one = at === "campaigns" && id ? view.campaigns.find((c) => c.id === id) : null;
      if (at === "campaigns" && id && !one) { history.replaceState(null, "", "#campaigns"); }
      draw(host, Boolean(one), one ? renderCampaign({ el, view, campaign: one, money, now, on: onCampaign(one) })
        : at === "campaigns" ? renderCampaigns({ el, view, money, now, onNew: () => campaignForm() })
          : at === "posts" ? buildPostMaker({ el, view, start: id, say, onLink: (post) => campaignForm(null, { title: `Price post, ${post.name.toLowerCase()}`, link: post.id, opens: "pricing", place: post.card ? "market" : "instagram" }) })
            : at === "shop-stories" ? renderStories({ el, view, now, on: onStory })
              : at === "reach" ? renderReach({ el, view, now, onOpen: personForm, onAdd: () => personForm() })
                : renderGrowthPage({ el, view, money, now, onNew: () => campaignForm() }));
      // An empty page has the same button in its middle.
      const top = host.closest("[data-page]").querySelector(".rp-page-actions");
      if (top) top.hidden = !(at === "reach" ? view.people : view.campaigns).length;
    } catch (failure) {
      if (mine === turn) { draw(host, false, []); unread(host, "Marketing couldn’t be read", failure, open); }
    }
  }
  /** The buttons at the top of the pages: they need what the page has read. */
  const start = async (what) => { if (!view) await open(); if (view) (what === "person" ? personForm : campaignForm)(); };
  return { open, start };
}
