// A shop's Money tab › Look after its bill (control-room/billCare.js): a longer free trial, free months, keeping a plan its
// owner cancelled, ending a plan, money back on a paid bill, and trying or cancelling one that hasn't been paid. Each opens a small form that says what will happen, and the button says
// what it does. Pure DOM through the `el` the page passes in.
import { ownerOf } from "../todo.js";
import { picks, rows } from "./rows.js";
import { centsOf } from "./marketingPage.js";

const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

/** `api`, `money(cents, currency)`, `day(iso)`, `openDrawer`, `closeDrawer`, `askYes` and `say` are the page's; `again()` reads the tab again. */
export function createBillCareUi({ el, api, money, day, openDrawer, closeDrawer, askYes, say, again }) {
  const act = (words, onPress) => { const b = el("button", { type: "button", className: "rp-btn rp-btn-secondary cr-row-btn", textContent: words }); b.addEventListener("click", () => onPress(b)); return b; };

  /** A form in the side panel: one line that says what happens, the choices, and a button that names the thing. */
  function form({ title, lead, fields, label, send, sure = null }) {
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
  }
  const choose = (list, start, onPick, label) => picks({ el }, list.map(([id, words]) => ({ id, words })), start, onPick, label);

  function trialForm({ shopId, name, trialEnd, daysLeft }) {
    let days = 14;
    const until = () => day(new Date(Math.max(Date.parse(trialEnd), Date.now()) + days * 86_400_000).toISOString());
    form({
      title: "Make its free trial longer", label: () => `Give ${plural(days, "more day")}`,
      lead: () => `${ownerOf(name)} trial would end on ${until()} instead of ${day(trialEnd)}. Nothing is charged before then, and its owner gets a short email.`,
      fields: (show) => [choose([[7, "1 week"], [14, "2 weeks"], [30, "1 month"], [60, "2 months"]].filter(([n]) => n + daysLeft <= 90), days, (n) => { days = n; show(); }, "How much longer")],
      send: async () => { const done = await api("POST", "/control/bill-care/trial", { shopId, days }); return `${ownerOf(name)} free trial now ends on ${day(done.trialEnd)}. Its owner has an email.`; },
    });
  }

  function monthsForm({ shopId, name }) {
    let months = 1;
    form({
      title: "Give free months", label: () => `Give ${plural(months, "free month")}`,
      lead: () => `The monthly fee comes off ${months === 1 ? "its next bill" : `its next ${months} bills`}. What the shop costs to run is still billed, and its owner gets a short email.`,
      fields: (show) => [el("span", { className: "rp-label", textContent: "How many months" }), choose([1, 2, 3, 6, 12].map((n) => [n, String(n)]), months, (n) => { months = n; show(); }, "How many months")],
      send: async () => { const done = await api("POST", "/control/bill-care/free-months", { shopId, months }); return `${name} has ${plural(months, "free month")}, ${money(done.cents, done.currency)} in all. Its owner has an email.`; },
    });
  }

  function endForm({ shopId, name, paidUntil, trialEnd, canEnd, canEndToday, closedByUs, planOver }) {
    let when = canEnd && !closedByUs ? "period" : "today";
    const until = trialEnd ?? paidUntil;
    form({
      title: planOver ? "Close the shop" : "End its plan", label: () => (planOver ? "Close it now" : when === "today" ? "End it today" : `End it on ${day(until)}`),
      lead: () => (when === "today"
        ? `${name} closes now and its card isn’t charged again. Its owner gets an email, and has 90 days to download everything or come back. No money goes back by itself.`
        : `${name} stays open until ${day(until)}, ${trialEnd ? "when its free trial ends" : "the end of what it has paid for"}. Its card isn’t charged again. Its owner gets an email, and can keep the plan until then.`),
      fields: (show) => [choose([canEnd ? ["period", trialEnd ? "When the trial ends" : "When the paid month ends"] : null, canEndToday ? ["today", "Today"] : null].filter(Boolean), when, (id) => { when = id; show(); }, "When it ends")],
      sure: () => (planOver ? `Close ${name} now?` : when === "today" ? `End ${ownerOf(name)} plan and close the shop today?` : `End ${ownerOf(name)} plan on ${day(until)}?`),
      send: async () => { const done = await api("POST", "/control/bill-care/end", { shopId, when }); return when === "today" ? `${name} is closed, and its plan has ended.` : `${ownerOf(name)} plan ends on ${day(done.endsAt ?? until)}.`; },
    });
  }

  /** A bill still waiting: the card once more, or nothing owed on it. */
  function owedButtons({ shopId, name, bill }) {
    const owed = money(bill.owedCents, bill.currency);
    const go = async (b, path, done) => { b.disabled = true; try { say(done(await api("POST", path, { shopId, invoiceId: bill.id }))); again(); } catch (failure) { say(failure.message); b.disabled = false; } };
    return [
      el("p", { className: "rp-hint", textContent: `${owed} is still owed on it.` }),
      el("div", { className: "cr-actions" },
        bill.status === "open" && bill.card ? act("Try the card again", async (b) => {
          if (await askYes(`Charge ${ownerOf(name)} card ${owed} now? If it’s declined again, its owner gets the usual email${bill.backup ? ", and their backup card is tried" : ""}.`, { yes: "Try it" })) go(b, "/control/bill-care/try-card", (done) => (done.paid ? `It went through. ${name} paid ${done.amount}.` : `The card didn’t go through. ${done.why}`));
        }) : "",
        act("Cancel this bill", async (b) => {
          if (await askYes(`Cancel this bill? ${name} won’t owe the ${owed}, and its owner gets an email that says so. That goes for everything on the bill, and can’t be undone.`, { yes: "Cancel the bill", danger: true })) go(b, "/control/bill-care/let-go", (done) => `${name} owes nothing on that bill.${done.access === "paused" ? " The shop is still paused." : ""}`);
        })),
    ];
  }

  /** What folds out under one bill. Nothing once all of it has gone back. */
  const under = (bill) => (bill.bill.owedCents > 0 ? owedButtons(bill) : bill.bill.canGoBackCents > 0 ? [el("p", { className: "rp-hint", textContent: `${money(bill.bill.canGoBackCents, bill.bill.currency)} ${bill.bill.backCents ? "more " : ""}could go back to the card that paid it.` }), backButton(bill)] : []);
  function backButton({ shopId, name, bill }) {
    const left = bill.canGoBackCents;
    return act("Send money back", () => {
      let whole = true;
      const typed = el("input", { className: "rp-input", inputMode: "decimal", placeholder: (left / 200).toFixed(2) });
      const amount = () => (whole ? left : centsOf(typed.value));
      const box = el("label", { className: "rp-field", hidden: true }, el("span", { className: "rp-label", textContent: `How much, up to ${money(left, bill.currency)}` }), typed);
      form({
        title: "Send money back", label: () => (amount() ? `Send back ${money(amount(), bill.currency)}` : "Send it back"),
        lead: () => `It goes to the card that paid the bill of ${day(bill.date)}. Banks usually take 5 to 10 days to show it. Tax is worked out by itself, and its owner gets a short email.`,
        fields: (show) => { typed.addEventListener("input", show); return [choose([["all", `All of it, ${money(left, bill.currency)}`], ["part", "Part of it"]], "all", (id) => { whole = id === "all"; box.hidden = whole; show(); if (!whole) typed.focus(); }, "How much"), box]; },
        sure: () => `Send ${amount() ? money(amount(), bill.currency) : "this"} back to ${name}? It can’t be undone.`,
        send: async () => {
          if (!amount() || amount() > left) throw new Error(`Write an amount up to ${money(left, bill.currency)}.`);
          const done = await api("POST", "/control/bill-care/money-back", { shopId, invoiceId: bill.id, ...(whole ? {} : { cents: amount() }) });
          return `${money(done.cents, done.currency)} is on its way back to ${name}. Its owner has an email.`;
        },
      });
    });
  }

  /** The rows of the tile. Null when the shop has no plan, or nothing here would work. */
  async function care({ shopId, name }) {
    const now = await api("POST", "/control/bill-care", { shopId });
    if (!now.plan) return null;
    const list = [
      now.closedByUs && now.canEndToday && !now.leavesOn && !now.planOver ? { mark: "alert", tint: "apricot", title: "You closed this shop, and its plan still runs", sub: "Its card is still charged until the plan ends.", action: act("End its plan", () => endForm({ shopId, name, ...now })) } : null,
      now.canKeep ? { mark: "heart", tint: "apricot", title: `${now.endsByUs ? "You set its plan to end" : "Its owner cancelled"}${now.leavesOn ? `, it closes ${day(now.leavesOn)}` : ""}`, sub: now.endsByUs ? "You can keep it going until then." : "If they changed their mind, you can keep it going for them.", action: act("Keep it", async (b) => {
        if (!(await askYes(`Keep ${ownerOf(name)} plan going? It’s billed as before, and its owner gets an email that says so.`, { yes: "Keep it" }))) return;
        b.disabled = true;
        try { await api("POST", "/control/bill-care/keep", { shopId }); say(`${name} stays open.`); again(); } catch (failure) { say(failure.message); b.disabled = false; }
      }) } : null,
      now.canTrial ? { mark: "clock", tint: "mint", title: `${now.daysLeft === 0 ? "Its free trial ends today" : `${plural(now.daysLeft, "day")} of free trial left`}`, sub: `It ends ${day(now.trialEnd)}.`, action: now.daysLeft < 83 ? act("Make it longer", () => trialForm({ shopId, name, ...now })) : null } : null,
      now.canMonths ? { mark: "gift", tint: "lilac", title: "Free months", sub: now.freeCents ? `${money(now.freeCents, now.currency)} still to come off its bills.` : "The fee off, for a mishap or a thank-you.", action: act("Give some", () => monthsForm({ shopId, name })) } : null,
      !(now.closedByUs && now.canEndToday && !now.leavesOn && !now.planOver) && (now.canEnd || now.canEndToday) ? { mark: "pause", tint: "paper", title: now.planOver ? "Its plan has ended, and the shop isn’t closed yet" : now.leavesOn ? "Close it sooner" : "End its plan", sub: now.planOver ? "It closes by itself tonight, or you can do it now." : now.leavesOn ? "Today, instead of on its last paid day." : "For a shop that asked to stop, or can’t stay.", action: act(now.planOver ? "Close it now" : "Choose when", () => endForm({ shopId, name, ...now })) } : null,
    ].filter(Boolean);
    return list.length ? rows({ el }, list, { label: "Look after its bill" }) : null;
  }

  return { care, under };
}
