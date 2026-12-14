import { alertAmount, costSummary } from "./costView.js";
import { accountNavigation } from "./navigation.js";
// The Plan & billing page (accounts/billing.html, served at /account/billing?shop=<id>, code plan 6.5): the shop's
// plan and price, the trial's days left or the next payment, the card on file, changing plan with what changes and
// the prorated amount, invoices with their PDFs, and cancelling or keeping the plan. Plain browser JavaScript with no
// framework, like the account page; the server (accounts/billingRoutes.js) checks everything again and lets only the
// shop's owner in.
import { API_BASE, FIREBASE_SDK, PLATFORM_FIREBASE } from "../signup/config.js";
import { deviceId } from "../signup/device.js";
import { DROP_CHOICES, LEAVING_CHOICES, billingWords, day, emailLanguageWords, planChangeWords, shortDay } from "./billingWords.js";

const { initializeApp } = await import(`${FIREBASE_SDK}/firebase-app.js`);
const { getAuth, signOut, GoogleAuthProvider, onAuthStateChanged, signInWithPopup } = await import(`${FIREBASE_SDK}/firebase-auth.js`);

const auth = getAuth(initializeApp(PLATFORM_FIREBASE));
const $ = (selector) => document.querySelector(selector);
const status = $("#status");
const params = new URLSearchParams(location.search);
const shopId = params.get("shop") ?? "";
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

function show(view) {
  for (const section of document.querySelectorAll("main > section")) section.hidden = section.id !== `view-${view}`;
  $(`#view-${view} h2`)?.focus?.();
}

function fail(message) {
  $("#error-words").textContent = message;
  show("error");
}

async function api(path, body = {}) {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}`, "X-Device-Id": deviceId() } : {}) },
    body: JSON.stringify({ shopId, ...body }),
  });
  const answer = await response.json().catch(() => ({ ok: false, message: "We couldn't reach Colophon. Check your connection and try again." }));
  if (!response.ok || answer.ok === false) throw new Error(answer.message || "Something went wrong.");
  return answer;
}

// Back from Stripe's card page: the card is saved there; it can take a moment to show here.
if (params.get("card") === "added") {
  status.textContent = "Thanks, your card is saved. It can take a minute to show here.";
  params.delete("card");
  history.replaceState(null, "", `${location.pathname}?${params}`);
}

$("#google").addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    if (error?.code !== "auth/popup-closed-by-user") status.textContent = "Google sign-in didn't finish. Try again, or use an email link from your shops page.";
  }
});
$("#retry").addEventListener("click", () => load());

let current = null;

async function load() {
  if (!shopId) return fail("This page needs a shop. Open it from your shops page.");
  show("loading");
  const user = auth.currentUser;
  loadPressName();
  try {
    const { billing } = await api("/billing/status");
    if (user !== auth.currentUser) return;
    current = billing;
    if (!billing) return show("none");
    render(billing);
    show("billing");
    readyToKeep();
    loadInvoices();
    loadPaymentWay();
    loadUsage();
  } catch (failure) {
    if (user === auth.currentUser) fail(failure.message);
  }
}

let usageVersion = 0;
async function loadUsage() {
  const version = ++usageVersion;
  const user = auth.currentUser;
  const body = $("#usage-body");
  const stillHere = () => version === usageVersion && user === auth.currentUser;
  const text = (words, className = "hint") => el("p", { className, textContent: words });
  const line = (label, amount, hint) => el("div", { className: "usage-line" },
    el("div", {}, el("span", { textContent: label }), hint ? text(hint) : null),
    el("strong", { textContent: amount ?? "Pending" }));
  body.replaceChildren(text("Loading costs…"));
  try {
    const { costs } = await api("/billing/costs");
    if (!stillHere()) return;
    const summary = costSummary(costs);
    if (!summary) throw new Error("No usage record");
    const { estimate, alert } = costs;
    const breakdown = el("div", { className: "usage-lines" },
      line("Monthly plan", estimate.fee?.text),
      estimate.discount ? line("Plan discount", "−" + estimate.discount.text) : null,
      line("Usage so far", costs.soFar?.text),
      line("Projected usage for the month", costs.monthEnd?.text),
      estimate.running && estimate.running.cents !== costs.monthEnd?.cents ? line("Usage after trial adjustment", estimate.running.text) : null,
      costs.texts ? line("Text messages · separate charge", costs.texts.text, costs.texts.count + " messages") : null);
    const usage = el("details", {}, el("summary", { textContent: "Usage breakdown and history" }));
    for (const group of costs.groups ?? []) usage.append(line(group.words, group.text, group.used));
    const previous = (costs.trend ?? []).filter(m => !m.now && m.cents !== null);
    if (previous.length) {
      usage.append(el("h4", { textContent: "Past usage charges" }));
      for (const month of previous) usage.append(line(month.month, month.text));
    }
    if (!previous.length && !costs.groups?.length) usage.append(text("No measured usage or billing history yet."));
    const amount = el("input", { type: "text", inputMode: "decimal", maxLength: 8, value: (alert.cents / 100).toFixed(2) });
    const save = el("button", { type: "submit", textContent: "Save alert" });
    const notice = el("p", { className: "hint", role: "status" });
    const form = el("form", { className: "stack usage-alert" },
      el("label", {}, "Monthly email alert (" + costs.currency + ")", amount),
      text("Set the amount that triggers an email when the monthly plan and usage forecast passes it. Enter 0 to turn alerts off. This does not cap usage."),
      save, notice);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!stillHere() || save.disabled) return;
      const cents = alertAmount(amount.value);
      if (cents === null) {
        notice.textContent = "Enter an amount from 0 to 10000 with up to two decimal places.";
        amount.focus();
        return;
      }
      amount.disabled = save.disabled = true;
      try {
        const { costAlert } = await api("/billing/cost-alert", { cents });
        if (!stillHere()) return;
        amount.value = (costAlert.cents / 100).toFixed(2);
        notice.textContent = costAlert.cents ? "Alert saved at " + costAlert.text + "." : "Monthly alert turned off.";
        warning.hidden = !(cents && alert.watched && alert.watched.cents > cents);
      } catch (error) {
        if (stillHere()) notice.textContent = error.message;
      } finally { amount.disabled = save.disabled = false; }
    });
    const warning = text("The full-month forecast is above your alert amount.", "pill");
    warning.hidden = !alert.passing;
    body.replaceChildren(el("div", { className: "usage-total" }, text(summary.label),
      el("strong", { textContent: summary.amount }), text(summary.explanation)), breakdown, usage, warning, form);
    if (location.hash === "#usage") $("#usage-title").focus();
  } catch {
    if (!stillHere()) return;
    const again = el("button", { type: "button", textContent: "Retry costs" });
    again.addEventListener("click", loadUsage);
    body.replaceChildren(text("We couldn't load this shop’s usage. Your plan and invoices are still available."), again);
  }
}

// From the reminder email a week before a dropped app closes (`keep=closing`): the Keep it button, ready to press. Once.
function readyToKeep() {
  if (params.get("keep") !== "closing") return;
  params.delete("keep");
  history.replaceState(null, "", `${location.pathname}?${params}`);
  const keep = $("#keep-closing");
  if (keep.hidden) {
    status.textContent = "Nothing on your plan is closing now, so there's nothing to keep.";
    return;
  }
  status.textContent = `To keep it, press "${keep.textContent}". Your plan goes back to what it was, at the same price as before.`;
  keep.scrollIntoView({ block: "center" });
  keep.focus();
}

// The shop's name over the page, from the shops page's list (the billing status doesn't carry it).
async function loadPressName() {
  try {
    const user = auth.currentUser;
    const token = await user.getIdToken();
    const response = await fetch(`${API_BASE}/accounts/shops`, { headers: { Authorization: `Bearer ${token}`, "X-Device-Id": deviceId() } });
    const shop = (await response.json()).shops?.find((one) => one.shopId === shopId);
    if (shop && user === auth.currentUser) {
      $("#press").textContent = shop.pressName;
      document.title = `Plan & billing · ${shop.pressName} · Colophon`;
      const back = $("#back-to-admin");
      if (back && typeof shop.adminUrl === "string" && /^https?:\/\//i.test(shop.adminUrl)) {
        back.href = shop.adminUrl;
        back.hidden = false;
      }
    }
  } catch {
    // The name is a nicety; the page works without it.
  }
}

/** The strip over the page: the price, the trial or the next bill, the card and where the plan stands. */
// A tile's big date: "Dec 26", so it fits one line ("December 26" broke over two at the tile's size).
const tileDay = (at) => shortDay(at, { year: false });

function renderLedger(billing, words) {
  const tax = billing.plusTax ? " + tax" : "";
  const cells = [["Plan", billing.price, `${billing.planName}, monthly${tax}`]];
  if (billing.access === "paused" || billing.access === "closed") cells.push(["Shop", words.state, billing.access === "paused" ? "kept for 60 days" : "90 days to download", "danger"]);
  else if (billing.status === "trialing") cells.push(["Free trial", `${billing.trialDaysLeft ?? 0} days`, `until ${day(billing.trialEnd)}`, "trial"]);
  else if (billing.cancelAtPeriodEnd) cells.push(["Open until", tileDay(billing.cancelEndsAt ?? billing.currentPeriodEnd), "then the plan ends", "warning"]);
  else cells.push(["Status", words.state, billing.status === "past_due" ? "update your card" : "all paid up", billing.status === "past_due" ? "danger" : undefined]);
  cells.push(billing.nextPaymentAt ? ["Next bill", tileDay(billing.nextPaymentAt), `${billing.price}${tax}`] : ["Next bill", "None", billing.hasCard ? "nothing due" : "until a card is added"]);
  cells.push(billing.card ? ["Card", `•••• ${billing.card.last4}`, `runs out ${String(billing.card.expMonth).padStart(2, "0")}/${billing.card.expYear}`] : billing.hasCard ? ["Card", "On file", ""] : ["Card", "None", billing.status === "trialing" ? `needed before ${day(billing.trialEnd).replace(/, \d{4}$/, "")}` : "add one to keep the shop open", billing.status === "trialing" ? undefined : "danger"]);
  $("#plan-ledger").replaceChildren(...cells.map(([label, value, foot, tone]) => {
    const cell = el("div", {}, el("span", { className: "cp-kicker", textContent: label }), el("b", { textContent: value }), el("em", { textContent: foot }));
    if (tone) cell.dataset.tone = tone;
    // The trial's tile has a bar that runs down with the days left.
    if (tone === "trial") cell.append(el("div", { className: "cp-bar", ariaHidden: "true" }, el("i", { style: `width:${Math.round((Math.max(0, Math.min(14, billing.trialDaysLeft ?? 0)) / 14) * 100)}%` })));
    return cell;
  }));
  const trouble = billing.access === "paused" || billing.status === "past_due";
  $("#plan-alert").hidden = !trouble;
  if (trouble) {
    // The first sentence in bold: what happened. The rest: what to do.
    const [first, ...rest] = words.when.split(/(?<=\.) /);
    $("#plan-alert-words").replaceChildren(el("b", { textContent: first }), rest.length ? ` ${rest.join(" ")}` : "");
    $("#plan-alert-button").textContent = billing.hasCard ? "Change card" : "Add a card";
  }
}

const TONES = { "Free trial": "info", Active: "success", Paused: "danger", Closed: "neutral", Cancelled: "warning", "Payment problem": "danger" };

function render(billing) {
  const words = billingWords(billing, new Date());
  renderLedger(billing, words);
  $("#plan-state").dataset.tone = TONES[words.state] ?? "";
  $("#plan-state").textContent = words.state;
  $("#plan-price").textContent = billing.price;
  $("#plan-per").textContent = billing.plusTax ? "a month, plus tax" : "a month";
  $("#plan-name").textContent = `${billing.planName} plan`;
  $("#plan-when").textContent = words.when;
  // The red line over the page already says it word for word, so the plan card doesn't repeat it.
  $("#plan-when").hidden = !words.when || billing.access === "paused" || billing.status === "past_due";
  $("#plan-closing").textContent = words.closing;
  $("#plan-closing").hidden = !words.closing;
  $("#keep-closing").textContent = words.keepClosing;
  $("#keep-closing").hidden = !words.keepClosing;
  $("#plan-card").classList.toggle("warning", billing.access !== "open");
  $("#card-words").textContent = words.card;
  $("#card-button").textContent = billing.hasCard ? "Change card" : "Add a card";
  $("#cancel-title").textContent = billing.cancelAtPeriodEnd ? "Your plan is cancelled" : "Cancel plan";
  $("#cancel-words").textContent = words.cancel;
  const ended = billing.access === "closed";
  if (billing.cancelAtPeriodEnd || ended) $("#cancel-form").hidden = true;
  $("#cancel-button").hidden = billing.cancelAtPeriodEnd || ended || !$("#cancel-form").hidden;
  $("#keep-button").hidden = !billing.cancelAtPeriodEnd || ended;
  // One plan for every shop (10 November 2026): the form shows only for a shop still on an older plan, to move now.
  $("#change-form").hidden = ended || billing.plan === "both";
  $("#plan-choices").replaceChildren(el("legend", { className: "rp-sr-only", textContent: "Choose a plan" }), ...billing.plans.map((plan) => {
    const input = el("input", { type: "radio", name: "plan", value: plan.plan, checked: plan.plan === billing.plan });
    return el("label", { className: "choice" }, input, el("strong", { textContent: plan.name }), el("strong", { textContent: `${plan.price}${billing.plusTax ? " + tax" : ""}` }));
  }));
  renderLanguage(billing.emailLanguage);
  resetPreview();
}

function renderLanguage(emailLanguage) {
  const choice = emailLanguage?.choice ?? "auto";
  for (const input of $("#language-form").querySelectorAll("input[name=language]")) input.checked = input.value === choice;
  $("#language-words").textContent = emailLanguageWords(emailLanguage);
}

function resetPreview() {
  $("#change-preview").hidden = true;
  $("#change-preview").replaceChildren();
  $("#change-confirm").hidden = true;
  $("#change-error").hidden = true;
  $("#drop-choices").hidden = true;
}
$("#plan-choices").addEventListener("change", resetPreview);

const INVOICE_WORDS = { paid: ["Paid", "success"], open: ["Due", "warning"], uncollectible: ["Not paid", "danger"], void: ["Cancelled", "neutral"], draft: ["Coming up", "neutral"] };

async function loadInvoices() {
  const list = $("#invoices");
  try {
    const { invoices } = await api("/billing/invoices");
    const rows = invoices.map((invoice) => {
      const date = invoice.date ? shortDay(invoice.date) : "";
      const pdf = invoice.pdfUrl ? el("a", { href: invoice.pdfUrl, textContent: "PDF", target: "_blank", rel: "noopener" }) : null;
      if (pdf) pdf.setAttribute("aria-label", `Invoice ${invoice.number || date} as a PDF`);
      const [word, tone] = INVOICE_WORDS[invoice.status] ?? [invoice.status, "neutral"];
      const pill = el("span", { className: "pill", textContent: word });
      pill.dataset.tone = tone;
      return el("tr", {}, el("td", { textContent: date }), el("td", { textContent: invoice.number || "—" }), el("td", { className: "cp-amount", textContent: invoice.amount }), el("td", {}, pill), el("td", {}, pdf));
    });
    // The bill that's coming, so a new shop sees when its first one lands instead of an empty box.
    const coming = current?.nextPaymentAt ?? (current?.status === "trialing" && !current?.cancelAtPeriodEnd ? current.trialEnd : null);
    if (coming) {
      const pill = el("span", { className: "pill", textContent: current.hasCard ? "Coming up" : "Needs a card" });
      pill.dataset.tone = current.hasCard ? "neutral" : "warning";
      rows.unshift(el("tr", {}, el("td", { textContent: shortDay(coming) }), el("td", { textContent: "Next bill" }), el("td", { className: "cp-amount", textContent: current.price }), el("td", {}, pill), el("td")));
    }
    if (!rows.length) {
      list.replaceChildren(el("p", { className: "empty", textContent: "No invoices yet. Your first one comes with your first payment." }));
      return;
    }
    const head = el("tr", {}, ...["Date", "Invoice", "Amount", "State", ""].map((word, i) => el("th", { scope: "col", textContent: word, className: i === 2 ? "cp-amount" : "" })));
    list.replaceChildren(el("div", { className: "cp-table-wrap" }, el("table", { className: "cp-table" }, el("caption", { className: "rp-sr-only", textContent: "Your invoices" }), el("thead", {}, head), el("tbody", {}, ...rows))),
      ...(invoices.length ? [] : [el("p", { className: "hint", textContent: "Every invoice is emailed to you as well." })]));
  } catch (failure) {
    list.replaceChildren(el("p", { className: "error", textContent: `We couldn't load your invoices: ${failure.message}` }));
  }
}

// How the shop pays (6.19): monthly, or a share of website sales up to the plan's price. Stays hidden when the door
// doesn't offer it or can't answer; the rest of the page doesn't depend on it.
function renderPaymentWay(view) {
  const section = $("#payment-way");
  const button = view.button ? el("button", { type: "button", textContent: view.button.label }) : null;
  if (button) button.addEventListener("click", () => act(button, async () => {
    const answer = await api("/billing/payment-way/switch", { to: view.button.to });
    status.textContent = answer.changed ? "Done. The lines above say when the change starts." : "Nothing to change.";
    renderPaymentWay(answer.view);
  }));
  // replaceChildren would write an empty part as the word "null", so only real parts go in.
  section.replaceChildren(...[
    el("h3", { textContent: view.title }),
    ...view.lines.filter(Boolean).map((line) => el("p", { textContent: line })),
    view.note ? el("p", { className: "hint", textContent: view.note }) : null,
    button,
  ].filter(Boolean));
  section.hidden = false;
}

async function loadPaymentWay() {
  try {
    const { view } = await api("/billing/payment-way");
    if (view) renderPaymentWay(view);
  } catch {
    $("#payment-way").hidden = true;
  }
}

async function act(button, run) {
  button.disabled = true;
  try {
    await run();
  } catch (failure) {
    status.textContent = failure.message;
  } finally {
    button.disabled = false;
  }
}

const addCard = (event) => act(event.currentTarget, async () => {
  const { url } = await api("/billing/card");
  location.assign(url);
});
$("#card-button").addEventListener("click", addCard);
$("#plan-alert-button").addEventListener("click", addCard);

// Cancelling (19.8): the confirmation says what happens and asks one optional question, why; no answer is fine.
function closeCancelForm() {
  $("#cancel-form").hidden = true;
  $("#cancel-button").hidden = false;
  $("#cancel-button").focus();
}

$("#cancel-button").addEventListener("click", () => {
  $("#cancel-ask").textContent = billingWords(current, new Date()).cancelAsk;
  $("#leaving-choices").replaceChildren($("#leaving-choices legend"), ...LEAVING_CHOICES.map(([value, words]) =>
    el("label", { className: "choice" }, el("input", { type: "radio", name: "reason", value }), el("span", { textContent: words }))));
  $("#leaving-words").value = "";
  $("#cancel-error").hidden = true;
  $("#cancel-button").hidden = true;
  $("#cancel-form").hidden = false;
  $("#leaving-choices input")?.focus();
});

$("#cancel-back").addEventListener("click", closeCancelForm);
$("#cancel-form").addEventListener("keydown", (event) => { if (event.key === "Escape") closeCancelForm(); });

$("#cancel-form").addEventListener("submit", (event) => {
  event.preventDefault();
  act($("#cancel-confirm"), async () => {
    const reason = $("#cancel-form").querySelector("input[name=reason]:checked")?.value ?? null;
    const words = $("#leaving-words").value.trim();
    try {
      await api("/billing/cancel", { ...(reason ? { reason } : {}), ...(words ? { words } : {}) });
    } catch (failure) {
      $("#cancel-error").textContent = failure.message;
      $("#cancel-error").hidden = false;
      return;
    }
    $("#cancel-form").hidden = true;
    status.textContent = reason || words
      ? "Your plan is cancelled. Thank you for telling us why. Your shop stays open until the date below, and you can keep your plan until then."
      : "Your plan is cancelled. Your shop stays open until the date below, and you can keep your plan until then.";
    await load();
  });
});

$("#language-form").addEventListener("submit", (event) => {
  event.preventDefault();
  act($("#language-save"), async () => {
    const language = $("#language-form").querySelector("input[name=language]:checked")?.value ?? "auto";
    const { emailLanguage } = await api("/billing/email-language", { language });
    renderLanguage(emailLanguage);
    status.textContent = "Saved. Our emails to you and your team, for every shop on your account, use this language.";
  });
});

$("#keep-button").addEventListener("click", (event) => act(event.currentTarget, async () => {
  await api("/billing/keep");
  status.textContent = "Your plan carries on as before.";
  await load();
}));

$("#keep-closing").addEventListener("click", (event) => act(event.currentTarget, async () => {
  await api("/billing/keep-closing-apps");
  status.textContent = "Kept. Nothing closes, and your plan is back to what it was.";
  await load();
}));

const chosen = () => $("#change-form").querySelector("input[name=plan]:checked")?.value;

$("#change-form").addEventListener("submit", (event) => {
  event.preventDefault();
  act($("#change-look"), async () => {
    const plan = chosen();
    $("#change-error").hidden = true;
    if (!plan || plan === current.plan) {
      $("#change-error").textContent = "Choose a different plan first.";
      $("#change-error").hidden = false;
      return;
    }
    const { preview } = await api("/billing/change-plan", { plan, preview: true });
    $("#change-preview").replaceChildren(...planChangeWords(preview, current).map((line) => el("p", { textContent: line })));
    $("#change-preview").hidden = false;
    $("#drop-choices").replaceChildren($("#drop-choices legend"), ...DROP_CHOICES.map(([value, words]) =>
      el("label", { className: "choice" }, el("input", { type: "radio", name: "drop-reason", value }), el("span", { textContent: words }))));
    $("#drop-choices").hidden = !preview.closes?.length;
    $("#change-confirm").hidden = false;
  });
});

$("#change-confirm").addEventListener("click", (event) => act(event.currentTarget, async () => {
  const plan = chosen();
  const reason = $("#drop-choices").hidden ? null : $("#change-form").querySelector("input[name=drop-reason]:checked")?.value ?? null;
  await api("/billing/change-plan", { plan, ...(reason ? { reason } : {}) });
  status.textContent = "Your plan is changed. We've emailed you the details.";
  await load();
}));

onAuthStateChanged(auth, (user) => {
  usageVersion++;
  $("#usage-body").replaceChildren();
  accountNavigation(user, () => signOut(auth), shopId);
  $("#back-to-admin").hidden = true;
  $("#back-to-admin").href = "/account/";
  if (user) load();
  else {
    $("#press").textContent = "Your shop";
    document.title = "Plan & billing · Colophon";
    show("signin");
  }
});
