// Marketing › Refer a shop (referralDesk.js): how many paying shops came from other shops, the offer, and who brought whom. Pure
// DOM through the `el` the page passes in.
import { board, nothing, pair } from "./rows.js";
import { figureTile } from "./tiles.js";

const OTHER = "amount";
const MONTHS = { 1: "One month’s fee free", 2: "Two months’ fee free", 3: "Three months’ fee free" };
const CAPS = [3, 6, 12, 24];
const say = (money, totals) => Object.entries(totals).map(([code, cents]) => money(cents, code)).join(" and ");
const monthOf = (at, now) => new Date(at).toLocaleDateString("en", { month: "long", ...(new Date(at).getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });

/** What came of one referral, in a line. */
export function pairWords(one, day, now = new Date()) {
  if (one.state === "paying") return `Paying since ${monthOf(one.payingSince, now)}`;
  if (one.state === "trial") return one.trialEnd ? `On trial until ${day(one.trialEnd)}` : "On trial";
  if (one.state === "first-month") return "Trial over, first paid bill still to come";
  if (one.state === "waiting") return "Trial over, no card yet";
  return "Left";
}

function countTile({ el, money, data }) {
  const { paying, costs, paid } = data.totals;
  const cost = say(money, costs), earned = say(money, paid);
  return figureTile({ el }, {
    title: "New paying shops from referrals", figure: String(paying), tint: "mint", className: "cr-refer-count",
    lead: cost ? `${paying === 1 ? "It" : "They"} cost you ${cost} in free months.${earned ? ` ${paying === 1 ? "It has" : "They have"} paid you ${earned} in fees since.` : ""}`
      : data.pairs.length ? "Nothing spent yet. A free month costs you its fee only when a bill goes out." : "Nothing spent yet.",
  });
}

const field = (el, id, label, control, hint = "") => el("div", { className: "rp-field" }, el("label", { className: "rp-label", htmlFor: id, textContent: label }), control,
  hint ? el("p", { className: "rp-help", id: `${id}-hint`, textContent: hint }) : null);
const select = (el, id, list, picked) => el("select", { id, className: "rp-input rp-select" }, ...list.map(([value, words]) => el("option", { value: String(value), textContent: words, selected: String(value) === String(picked) })));

/** The offer, with Save only once something changed. `onSave(values)` keeps it and answers with the words to show. */
function offerTile({ el, offer, onSave }) {
  const months = Object.entries(MONTHS);
  if (!MONTHS[offer.months]) months.push([offer.months, `${offer.months} months’ fee free`]);
  const gets = select(el, "refer-gets", [...months, [OTHER, "Another amount"]], offer.cents > 0 ? OTHER : offer.months);
  const cap = select(el, "refer-cap", [...new Set([...CAPS, offer.yearlyCap])].sort((a, b) => a - b).map((n) => [n, String(n)]), offer.yearlyCap);
  const amount = el("input", { id: "refer-amount", className: "rp-input", type: "number", inputMode: "decimal", min: "1", max: "100", step: "0.01", value: offer.cents > 0 ? String(offer.cents / 100) : "" });
  amount.setAttribute("aria-describedby", "refer-amount-hint");
  const amountField = field(el, "refer-amount", "Amount off, $", amount, "In each shop’s own dollars. Spread over bills when it’s more than one month’s fee.");
  const save = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Save the offer" });
  const line = el("p", { className: "cr-board-lead", role: "status" });
  const values = () => ({
    "referrals.months": gets.value === OTHER ? offer.months : Number(gets.value),
    "referrals.cents": gets.value === OTHER ? Math.round(Number(amount.value) * 100) : 0,
    "referrals.yearlyCap": Number(cap.value),
  });
  const draw = () => {
    amountField.hidden = gets.value !== OTHER;
    amount.required = gets.value === OTHER;
    const now = values();
    save.hidden = now["referrals.months"] === offer.months && now["referrals.cents"] === offer.cents && now["referrals.yearlyCap"] === offer.yearlyCap && gets.value !== OTHER
      || (gets.value === OTHER && now["referrals.cents"] === offer.cents && now["referrals.yearlyCap"] === offer.yearlyCap);
    line.textContent = save.hidden ? "" : "For shops that join from now on.";
  };
  const form = el("form", { className: "cr-refer-form" }, field(el, "refer-gets", "Each shop gets", gets), amountField, field(el, "refer-cap", "Most free months one shop can earn in a year", cap), save, line);
  form.addEventListener("input", draw);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    save.disabled = true;
    try { await onSave(values()); } catch (failure) { line.textContent = failure.message; }
    save.disabled = false;
  });
  draw();
  return board({ el }, { title: "The offer" }, form);
}

export function renderReferrals({ el, money, day, data, onOpen, onSave }) {
  const list = data.pairs.map((one) => {
    const open = (id, name) => { const b = el("button", { type: "button", className: "cr-row-open", textContent: name }); b.addEventListener("click", () => onOpen(id)); return b; };
    return el("li", {}, el("div", { className: "cr-row-line" },
      el("div", { className: "cr-row-words" }, el("h3", {}, open(one.fromId, one.from), el("span", { className: "cr-brought", textContent: " brought " }), open(one.shopId, one.name)), el("p", { textContent: pairWords(one, day) })),
      el("span", { className: "cr-row-end", textContent: say(money, one.costs) || "Nothing yet" })));
  });
  return [
    pair({ el }, "wide-first", countTile({ el, money, data }), offerTile({ el, offer: data.offer, onSave })),
    board({ el }, { title: "Who brought whom", ...(list.length ? { aside: "What it cost you" } : {}) }, list.length ? el("ul", { className: "cr-rows", ariaLabel: "Who brought whom" }, ...list)
      : nothing({ el }, "No shop has brought another yet", "Every shop has its own invite link under Settings › Refer a shop. The first shop to join through one shows here.")),
  ];
}
