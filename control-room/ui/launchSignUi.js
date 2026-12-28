// Behind the scenes › Launch: writing down that a launch review is done, that a kind of shop was tried, and Stripe's
// test key for the test shops (control-room/launchDesk.js). Each opens a small form that says what it covers, and what is
// signed can be taken back. Pure DOM through the `el` the page passes in.
import { createSideForm } from "./sideForm.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What each sign-off stands for, in the owner's words. */
export const SIGN_WORDS = Object.freeze({
  transactions: "In Canadian and in US dollars: a plan starts, a shop makes a sale, the receipt arrives, the money goes back, and it all matches what Stripe says.",
  journeys: "All twelve kinds of shop were tried from start to finish by people new to Colophon, and what they stumbled on is fixed.",
  recovery: "A backup was opened, a shop went back a version, trouble in one shop stayed in that shop, and nothing was lost.",
  reviews: "Someone who didn’t build Colophon looked at its safety, tax, privacy and terms, and at who can open the code and the live system.",
  monitoring: "Seven days in a row on this version with no serious trouble.",
  owner: "You’ve been through the list, and you’re ready for anyone to sign up with this version.",
});
/** For example: what somebody might write to find it again. */
const EXAMPLES = { transactions: "Refund check 3 January", journeys: "All twelve sessions", recovery: "Restore practice 3 January", reviews: "Outside look, January", monitoring: "Errors page, 1 to 8 January", owner: "Ready to open" };
const TITLES = { transactions: "Real money, tried in both currencies", journeys: "Every kind of shop was tried", recovery: "Getting a shop back was practised", reviews: "Someone else has checked it", monitoring: "Seven calm days", owner: "Your go-ahead" };
const dayOf = (at) => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;

/** `api`, `day(iso)`, `openDrawer`, `closeDrawer`, `askYes` and `say` are the page's; `again()` reads the page again. */
export function createLaunchSignUi({ el, api, day, openDrawer, closeDrawer, askYes, say, again, now = () => new Date() }) {
  const form = createSideForm({ el, openDrawer, closeDrawer, askYes, say, again });
  const act = (words, onPress, kind = "rp-btn-secondary") => { const b = el("button", { type: "button", className: `rp-btn ${kind} cr-row-btn`, textContent: words }); b.addEventListener("click", () => onPress(b)); return b; };
  const field = (words, input, hint = null) => el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: words }), input, hint ? el("span", { className: "rp-hint", textContent: hint }) : "");
  const input = (more) => el("input", { className: "rp-input", autocomplete: "off", ...more });
  const shows = (value = "", placeholder = "Session with a new shop") => input({ type: "text", maxLength: 60, value, placeholder });
  const SHOWS = ["What shows it was done", "A few words, so you can find it again. No names and no card details."];

  function signForm(id, revision) {
    const what = shows("", EXAMPLES[id]);
    const week = new Date(now().getTime() - 7 * 86_400_000);
    const from = input({ type: "date", max: dayOf(week), value: dayOf(week) });
    const calm = el("input", { type: "checkbox" });
    form({
      title: TITLES[id], label: () => (id === "owner" ? "Give your go-ahead" : "Sign it off"),
      lead: () => "It’s kept with your name, today’s date and this version of Colophon. You can take it back.",
      fields: () => [
        el("p", { textContent: SIGN_WORDS[id] }),
        ...(id === "monitoring" ? [field("The week started on", from), el("label", { className: "rp-check" }, calm, "Nothing serious went wrong")] : []),
        id === "owner" ? field("In a few words", what, "Like Ready to open.") : field(SHOWS[0], what, SHOWS[1]),
      ],
      send: async () => {
        await api("POST", "/control/launch/sign-off", { revision, id, reference: what.value, ...(id === "monitoring" ? { startedOn: from.value, calm: calm.checked } : {}) });
        return `${TITLES[id]}: signed off.`;
      },
    });
  }

  function journeyForm({ id, name, evidence }, revision) {
    const today = dayOf(now());
    const what = shows(evidence?.reference?.replaceAll("-", " ") ?? "");
    const on = input({ type: "date", max: today, value: evidence ? dayOf(new Date(evidence.verifiedAt)) : today });
    const number = (value) => input({ type: "number", min: "0", max: "1000", step: "1", inputMode: "numeric", value: value === undefined ? "" : String(value) });
    const [testers, independent, withinHour] = [number(evidence?.testers ?? 1), number(evidence?.independent), number(evidence?.withinHour)];
    form({
      title: name, label: () => "Write it down",
      lead: () => "Count everyone who tried, the ones who got stuck too. The totals decide when this is done.",
      fields: () => [
        field("The day it was tried", on),
        field("How many people tried it", testers),
        field("How many reached their shop alone", independent),
        field("How many made a test sale or booking within an hour", withinHour),
        field(SHOWS[0], what, SHOWS[1]),
      ],
      send: async () => {
        const count = (box) => (box.value.trim() === "" ? NaN : Number(box.value));
        if ([testers, independent, withinHour].some((box) => !Number.isInteger(count(box)))) throw new Error("Fill in all three numbers. Write 0 when it’s nobody.");
        await api("POST", "/control/launch/journey", { revision, id, reference: what.value, on: on.value, testers: count(testers), independent: count(independent), withinHour: count(withinHour) });
        return `${name}: written down.`;
      },
    });
  }

  const back = (body, words, goAhead) => act("Take it back", async (b) => {
    if (!(await askYes(`Take back “${words}”?${goAhead ? " Your go-ahead is taken back with it." : ""}`, { yes: "Take it back" }))) return;
    b.disabled = true;
    try { await api("POST", "/control/launch/take-back", body); say(`${words}: taken back.`); again(); } catch (failure) { say(failure.message); b.disabled = false; }
  }, "rp-btn-ghost");

  /** Under a sign-off: what it covers, and the button that signs it or takes it back. `launch` is GET /control/launch; `between` goes above the button. */
  function under(id, launch, between = []) {
    const signed = launch.reviews?.[id];
    const goAhead = id !== "owner" && Boolean(launch.reviews?.owner);
    return [
      el("p", { textContent: SIGN_WORDS[id] }),
      ...between,
      signed ? el("p", { className: "rp-hint", textContent: `Signed ${day(signed.verifiedAt)}. ${signed.reference.replaceAll("-", " ")}.` }) : null,
      launch.mode !== "live" ? el("p", { className: "rp-hint", textContent: "You can sign it once Colophon takes real payments. It counts for that version." })
        : el("div", { className: "cr-actions" }, signed ? back({ revision: launch.revision, id }, TITLES[id], goAhead) : act(id === "owner" ? "Give your go-ahead" : "Sign it off", () => signForm(id, launch.revision))),
    ].filter(Boolean);
  }

  /** One kind of shop's buttons. Nothing to press while the platform takes practice payments. */
  function journeyButtons({ id, name, evidence }, launch) {
    if (launch.mode !== "live") return null;
    return el("span", { className: "cr-walk-tools" },
      act(evidence ? "Change" : "Write it down", () => journeyForm({ id, name, evidence }, launch.revision)),
      evidence ? back({ revision: launch.revision, journey: id }, name, Boolean(launch.reviews?.owner)) : "");
  }

  /** Stripe's public test key: for the test shops that can't take a practice card yet, or in place of the one they have. */
  function cardKey(waiting) {
    const box = input({ type: "text", maxLength: 220, spellcheck: false, placeholder: "pk_test_…", ariaLabel: "Stripe’s test key" });
    const said = el("p", { className: "cr-fix-said", role: "alert" });
    const go = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Add it" });
    const node = el("form", { className: "cr-sign cr-key-form", noValidate: true },
      el("p", { textContent: !waiting.length ? "Paste another of Stripe’s publishable test keys here, and every test shop uses it from then on." : `${waiting.length === 1 ? `${waiting[0]} can’t` : `${plural(waiting.length, "test shop")} can’t`} take a practice card yet. Paste Stripe’s publishable test key here once. Every checkout page shows it, and it can’t move money.` }),
      el("ol", { className: "cr-how" },
        el("li", {}, el("span", { textContent: "In Stripe, turn on test mode and copy the Publishable key." }), el("a", { href: "https://dashboard.stripe.com/test/apikeys", target: "_blank", rel: "noopener", className: "cr-how-link", textContent: "Open Stripe ↗" })),
        el("li", {}, el("span", { textContent: "Paste it here:" }), el("span", { className: "cr-error-line" }, box, go))),
      said);
    node.addEventListener("submit", async (event) => {
      event.preventDefault();
      said.textContent = "";
      // A secret key never leaves this page, or stays on it.
      if (/^\s*(sk|rk|whsec)_/.test(box.value)) { box.value = ""; said.textContent = "That was a secret key, so it wasn’t sent. Copy the Publishable key instead. It starts with pk_test_."; return; }
      go.disabled = true;
      try {
        const { done, later } = await api("POST", "/control/launch/test-card", { key: box.value });
        say(`${done.length ? `${done.join(", ")} can take a practice card now.` : "The key is kept."}${later.length ? ` ${later.join(", ")} ${later.length === 1 ? "gets" : "get"} it when ${later.length === 1 ? "it’s" : "they’re"} next made.` : ""}`);
        again();
      } catch (failure) { said.textContent = failure.message; go.disabled = false; }
    });
    return node;
  }

  return { under, journeyButtons, cardKey };
}
