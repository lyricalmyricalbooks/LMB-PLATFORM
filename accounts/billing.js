import { alertAmount, costSummary, costMoney, monthLabel, groupLabel, usageHistory, usageExport, readInvoicePages, invoiceReview, invoiceExport } from "./costView.js";
import { accountNavigation } from "./navigation.js";
import { billingChoices, billingDestination } from "./billingNavigation.js";
// The Plan & billing page (accounts/billing.html, served at /account/billing?shop=<id>, code plan 6.5): the shop's
// plan and price, the trial's days left or the next payment, the card on file, changing plan with what changes and
// the prorated amount, invoices with their PDFs, and cancelling or keeping the plan. Plain browser JavaScript with no
// framework, like the account page; the server (accounts/billingRoutes.js) checks everything again and lets only the
// shop's owner in.
import { API_BASE, FIREBASE_SDK, PLATFORM_FIREBASE } from "../signup/config.js";
import { deviceId } from "../signup/device.js";
import { DROP_CHOICES, LEAVING_CHOICES, billingWords, billingWordsFr, planDateFr, day, emailLanguageWords, planChangeWords, shortDay } from "./billingWords.js";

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
  if (!response.ok || answer.ok === false) throw Object.assign(new Error(answer.message || "Something went wrong."), { status: response.status });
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
let preference;
try { preference = localStorage.getItem("colophon.day.language"); } catch { /* private browsing */ }
let french = (params.get("lang") || preference || navigator.language || "en").startsWith("fr");
const t = (en, fr) => french ? fr : en;
const businessPicker = $("#billing-business");
businessPicker.addEventListener("change", () => {
  if (!businessPicker.value || businessPicker.value === shopId) return;
  location.assign(billingDestination(businessPicker.value, location.hash, french));
});
const languageButton = $("#cost-language");
let invoiceVersion = 0;
const planCopy = billing => french ? billingWordsFr(billing) : billingWords(billing);
const reasonsFr = {
  price: "Le prix est trop élevé", "missing-feature": "Il manque une fonction importante",
  "closed-press": "Mon entreprise ferme", moving: "Je change de service", other: "Autre raison",
};
function exportLanguage() {
  $("#export-review summary").textContent = t("Get a copy of your data", "Obtenir une copie de vos données");
  $("#export-check").textContent = t("Check export status", "Vérifier l’état de l’exportation");
  $("#export-request").textContent = t("Email the download link", "Envoyer le lien par courriel");
  $("#export-help").textContent = t("Ask about exporting data", "Obtenir de l’aide pour l’exportation");
  const query = new URLSearchParams({ shop: shopId, subject: t("Data export", "Exportation des données"), supportLanguage: t("en", "fr") });
  $("#export-help").href = "/account/?" + query + "#get-help";
  $("#export-terms").textContent = $("#press").textContent + " · " + t(
    "We’ll email the download link to the shop owner. It works for seven days. You can request one copy per day. This does not cancel the plan.",
    "Nous enverrons le lien de téléchargement au propriétaire de la boutique. Il sera valide sept jours. Une copie par jour est permise. Cette demande n’annule pas votre forfait.");
}
function exportTime(value) {
  return new Intl.DateTimeFormat(t("en-CA", "fr-CA"), {
    dateStyle: "medium", timeStyle: "short",
  }).format(new Date(value));
}

$("#export-check").addEventListener("click", async event => {
  const check = event.currentTarget;
  const user = auth.currentUser;
  if (!user || check.disabled || $("#export-review").hidden) return;
  const request = $("#export-request");
  const result = $("#export-result");
  const wasDisabled = request.disabled;
  request.disabled = check.disabled = true;
  result.textContent = t("Checking your request…", "Vérification de votre demande…");
  try {
    const state = await api("/account/export/status");
    if (user !== auth.currentUser) return;
    if (state.status === "available") {
      result.textContent = t("You can request a new copy.", "Vous pouvez demander une nouvelle copie.");
      request.disabled = false;
    } else if (state.status === "making") {
      result.textContent = t("Your copy is being prepared. Check again after ", "Votre copie est en préparation. Vérifiez de nouveau après ") + exportTime(state.retryAt) + ".";
    } else if (state.status === "ready") {
      result.textContent = t("Check the shop owner’s inbox and spam folder.", "Vérifiez la boîte de réception et les courriels indésirables du propriétaire.")
        + (state.expiresAt ? t(" Link expires ", " Le lien expire le ") + exportTime(state.expiresAt) + "." : "")
        + t(" Next request available ", " Prochaine demande possible le ") + exportTime(state.retryAt) + ".";
    } else throw new Error();
  } catch {
    if (user !== auth.currentUser) return;
    request.disabled = wasDisabled;
    result.textContent = t("Couldn’t check the request. Try again or contact support.", "Impossible de vérifier la demande. Réessayez ou contactez le soutien.");
  } finally {
    if (user === auth.currentUser) check.disabled = false;
  }
});

$("#export-request").addEventListener("click", async event => {
  const button = event.currentTarget;
  if (button.disabled || !auth.currentUser || $("#export-review").hidden) return;
  const user = auth.currentUser;
  const result = $("#export-result");
  button.disabled = true;
  $("#export-check").disabled = true;
  result.textContent = t("Preparing your copy…", "Préparation de votre copie…");
  try {
    const { emailedTo, expiresAt } = await api("/account/export");
    if (user !== auth.currentUser) return;
    result.textContent = t("Link sent to ", "Lien envoyé à ") + emailedTo
      + (expiresAt ? t(". Expires on ", ". Expiration le ") + invoiceDate(expiresAt) : "") + ".";
  } catch (error) {
    if (user !== auth.currentUser) return;
    result.textContent = error.status === 429
      ? t(error.message, "Une copie a déjà été demandée. Vérifiez les courriels du propriétaire de la boutique.")
      : t(error.message, "Impossible de préparer la copie. Réessayez ou demandez de l’aide.");
    button.disabled = error.status === 429;
  } finally {
    if (user === auth.currentUser) $("#export-check").disabled = false;
  }
});

function planLabels() {
  exportLanguage();
  const labels = [
    [".return-link", "← Your shops", "← Vos boutiques"],
    ["#back-to-admin", "Back to shop admin", "Retour à l’administration"],
    [".cp-page-head h1", "Plan & billing", "Forfait et facturation"],
    ["#plan-title", "Your plan", "Votre forfait"], ["#plan-card h3", "Your plan", "Votre forfait"],
    ["#card-card h3", "Card", "Carte"],
    ["#card-card .note", "Cards are kept by our payment company. We never see the number.", "Notre fournisseur de paiement conserve les cartes. Nous ne voyons jamais le numéro complet."],
    ["#language-title", "Language of our emails", "Langue de nos courriels"],
    ["#language-choices legend", "Language of our emails", "Langue de nos courriels"],
    ["#language-choices label span", "Automatic", "Automatique"], ["#language-save", "Save", "Enregistrer"],
    ["#cancel-button", "Cancel plan", "Annuler le forfait"], ["#keep-button", "Keep my plan", "Conserver mon forfait"],
    ["#cancel-confirm", "Cancel my plan", "Annuler mon forfait"], ["#cancel-back", "Go back", "Retour"],
    ["#download-reminder", "Before leaving, download your data in shop admin under Settings › Close shop.",
      "Avant de partir, téléchargez vos données dans l’administration sous Paramètres › Fermer la boutique."],
    ["#leaving-choices legend", "Why are you leaving? (optional)", "Pourquoi partez-vous? (facultatif)"],
    ['label[for="leaving-words"]', "Anything else to tell us? (optional)", "Avez-vous un commentaire? (facultatif)"],
  ];
  for (const [selector, en, fr] of labels) {
    const node = $(selector);
    node.textContent = t(en, fr);
    node.lang = t("en-CA", "fr-CA");
  }
  for (const selector of ["#plan-ledger", "#plan-alert", "#plan-card", "#card-card", "#cancel-card", "#language-card"]) {
    $(selector).lang = t("en-CA", "fr-CA");
  }
  for (const input of $("#leaving-choices").querySelectorAll("input")) {
    const en = LEAVING_CHOICES.find(([key]) => key === input.value)?.[1];
    input.nextElementSibling.textContent = t(en, reasonsFr[input.value]);
  }
}
function costHeadings() {
  planLabels();
  $(".billing-switch").lang = $(".billing-jumps").lang = t("en-CA", "fr-CA");
  $(".billing-switch label").textContent = t("Business", "Entreprise");
  $(".billing-jumps").setAttribute("aria-label", t("Billing sections", "Sections de facturation"));
  const titles = t(["Plan", "Payment method", "Usage", "Invoices"], ["Forfait", "Mode de paiement", "Utilisation", "Factures"]);
  $(".billing-jumps").querySelectorAll("a").forEach((link, i) => { link.textContent = titles[i]; });
  $("#usage").lang = $("#invoice-title").parentElement.lang = t("en-CA", "fr-CA");
  $("#usage-title").textContent = t("Usage and costs", "Utilisation et coûts");
  $("#invoice-title").textContent = t("Invoices", "Factures");
  languageButton.lang = t("fr-CA", "en");
  languageButton.textContent = t("Français", "English");
  languageButton.setAttribute("aria-label", t("Afficher les coûts et les factures en français", "Show costs and invoices in English"));
}
costHeadings();
languageButton.addEventListener("click", () => {
  const draft = $(".usage-alert input")?.value;
  french = !french;
  try { localStorage.setItem("colophon.day.language", t("en", "fr")); } catch { /* private browsing */ }
  costHeadings();
  if (!current) return;
  renderPlan(current);
  $("#cancel-ask").textContent = planCopy(current).cancelAsk;
  $("#language-words").textContent = languageNote(current.emailLanguage);
  loadUsage(draft);
  loadInvoices();
});

function downloadReport(name, data) {
  const url = URL.createObjectURL(new Blob([data], { type: "text/csv;charset=utf-8" }));
  const link = el("a", { href: url, download: "colophon-" + shopId + "-" + name + ".csv" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function historyPanel(costs, money) {
  const months = usageHistory(costs);
  if (!months.length && !costs.groups?.length) return null;
  const box = el("section", { className: "usage-history" },
    el("h4", { textContent: t("Monthly usage", "Utilisation mensuelle") }));
  const max = Math.max(1, ...months.map(m => m.cents));
  for (const month of months) {
    const name = monthLabel(month.month, french);
    const bar = el("meter", { min: 0, max, value: month.cents });
    bar.setAttribute("aria-hidden", "true");
    box.append(el("div", { className: "usage-month" + (month.now ? " projected" : "") },
      el("span", { textContent: name + (month.now ? t(" · forecast", " · prévision") : "") }),
      bar, el("strong", { textContent: money(month) })));
  }
  box.append(el("p", { className: "hint", textContent: t(
    "Available months only. Usage excludes the plan and taxes. The forecast is an estimate.",
    "Seuls les mois disponibles sont affichés. L’utilisation exclut le forfait et les taxes. La prévision est une estimation.") }));
  const download = el("button", { type: "button", textContent: t("Download usage CSV", "Télécharger l’utilisation en CSV") });
  download.addEventListener("click", () => {
    downloadReport(costs.month, usageExport(costs, french));
  });
  box.append(download);
  return box;
}

async function load() {
  if (!shopId) {
    show("loading");
    await loadPressName();
    if (!auth.currentUser) return;
    if (businessPicker.options.length > 1) {
      $("#view-choose").lang = t("en-CA", "fr-CA");
      $("#view-choose h2").textContent = t("Choose a business", "Choisir une entreprise");
      $("#view-choose p").textContent = t("Select a business above to review its plan, usage and invoices.",
        "Sélectionnez une entreprise pour consulter son forfait, son utilisation et ses factures.");
      show("choose");
    } else fail(t("Open billing from your shops page.", "Ouvrez la facturation à partir de vos boutiques."));
    return;
  }
  show("loading");
  const user = auth.currentUser;
  loadPressName();
  $("#press").textContent = shopId;
  exportLanguage();
  try {
    const { billing } = await api("/billing/status");
    if (user !== auth.currentUser) return;
    current = billing;
    if (!billing) return show("none");
    render(billing);
    show("billing");
    readyToKeep();
    if (location.hash === "#export-review" && !$("#export-options").hidden) {
      $($("#export-review").hidden ? "#export-help" : "#export-check").focus();
    }
    if (location.hash === "#invoice-title") $("#invoice-title").focus();
    if (["#card-button", "#plan-card", "#language-card"].includes(location.hash)) $(location.hash).scrollIntoView();
    loadInvoices();
    loadPaymentWay();
    loadUsage();
  } catch (failure) {
    if (user === auth.currentUser) fail(failure.message);
  }
}

let usageVersion = 0;
async function loadUsage(draft) {
  const version = ++usageVersion;
  const user = auth.currentUser;
  const body = $("#usage-body");
  const stillHere = () => version === usageVersion && user === auth.currentUser;
  const text = (words, className = "hint") => el("p", { className, textContent: words });
  const line = (label, amount, hint) => el("div", { className: "usage-line" },
    el("div", {}, el("span", { textContent: label }), hint ? text(hint) : null),
    el("strong", { textContent: amount ?? t("Pending", "En attente") }));
  body.replaceChildren(text(t("Loading costs…", "Chargement des coûts…")));
  try {
    const { costs } = await api("/billing/costs");
    if (!stillHere()) return;
    const summary = costSummary(costs, french);
    const money = value => costMoney(value, costs.currency, french);
    if (!summary) throw new Error("No usage record");
    const { estimate, alert } = costs;
    const breakdown = el("div", { className: "usage-lines" },
      line(t("Monthly plan", "Forfait mensuel"), money(estimate.fee)),
      estimate.discount ? line(t("Plan discount", "Réduction sur le forfait"), "−" + money(estimate.discount)) : null,
      line(t("Usage so far", "Utilisation à ce jour"), money(costs.soFar)),
      line(t("Projected usage for the month", "Utilisation prévue pour le mois"), money(costs.monthEnd)),
      estimate.running && estimate.running.cents !== costs.monthEnd?.cents ? line(t("Usage after trial adjustment", "Utilisation après ajustement pour l’essai"), money(estimate.running)) : null,
      costs.texts ? line(t("Text messages · separate charge", "Messages texte · frais distincts"), money(costs.texts), costs.texts.count + " messages") : null);
    const usage = el("details", {}, el("summary", { textContent: t("Usage breakdown", "Détail de l’utilisation") }));
    for (const group of costs.groups ?? []) usage.append(line(groupLabel(group, french), money(group), french ? group.usedFr : group.used));
    if (!costs.groups?.length) usage.append(text(t("No measured usage yet.", "Aucune utilisation mesurée pour le moment.")));
    const amount = el("input", { type: "text", inputMode: "decimal", maxLength: 8, value: draft ?? (alert.cents / 100).toFixed(2).replace(".", t(".", ",")) });
    const save = el("button", { type: "submit", textContent: t("Save alert", "Enregistrer l’alerte") });
    const notice = el("p", { className: "hint", role: "status" });
    const form = el("form", { className: "stack usage-alert" },
      el("label", {}, t("Monthly email alert (", "Alerte mensuelle par courriel (") + costs.currency + ")", amount),
      text(t("Set the amount that triggers an email when the monthly plan and usage forecast passes it. Enter 0 to turn alerts off. This does not cap usage.", "Recevez un courriel si le coût prévu du forfait et de l’utilisation dépasse ce montant. Entrez 0 pour désactiver les alertes. L’utilisation ne sera pas limitée.")),
      save, notice);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!stillHere() || save.disabled) return;
      const cents = alertAmount(amount.value);
      if (cents === null) {
        notice.textContent = t("Enter an amount from 0 to 10000 with up to two decimal places.", "Entrez un montant de 0 à 10 000 avec au plus deux décimales.");
        amount.focus();
        return;
      }
      amount.disabled = save.disabled = languageButton.disabled = true;
      try {
        const { costAlert } = await api("/billing/cost-alert", { cents });
        if (!stillHere()) return;
        amount.value = (costAlert.cents / 100).toFixed(2).replace(".", t(".", ","));
        notice.textContent = costAlert.cents ? t("Alert saved at ", "Alerte enregistrée à ") + money(costAlert) + "." : t("Monthly alert turned off.", "Alerte mensuelle désactivée.");
        warning.hidden = !(cents && alert.watched && alert.watched.cents > cents);
      } catch (error) {
        if (stillHere()) notice.textContent = t(error.message, "Impossible d’enregistrer l’alerte. Réessayez.");
      } finally { amount.disabled = save.disabled = languageButton.disabled = false; }
    });
    const comparison = el("p", { className: "hint", role: "status" });
    const compare = () => {
      const limit = alertAmount(amount.value);
      const watch = alert.watched?.cents;
      comparison.textContent = "";
      if (!limit || !Number.isSafeInteger(watch)) return;
      const difference = money({ cents: Math.abs(limit - watch) });
      comparison.textContent = watch > limit
        ? t("Forecast exceeds this amount by ", "La prévision dépasse ce montant de ") + difference
        : t("Room below this amount at the current pace · ", "Marge prévue sous ce montant · ") + difference;
    };
    amount.addEventListener("input", compare);
    compare();
    form.insertBefore(comparison, save);
    const warning = text(t("The full-month forecast is above your alert amount.", "La prévision mensuelle dépasse le seuil de votre alerte."), "pill");
    warning.hidden = !alert.passing;
    body.replaceChildren(el("div", { className: "usage-total" }, text(summary.label),
      el("strong", { textContent: summary.amount }), text(summary.explanation)), breakdown, usage, ...[historyPanel(costs, money)].filter(Boolean), warning, form);
    if (draft === undefined && location.hash === "#usage") $("#usage-title").focus();
  } catch {
    if (!stillHere()) return;
    const again = el("button", { type: "button", textContent: t("Retry costs", "Réessayer") });
    again.addEventListener("click", () => loadUsage(draft));
    body.replaceChildren(text(t("We couldn't load this shop’s usage. Your plan and invoices are still available.", "Impossible de charger l’utilisation. Votre forfait et vos factures restent accessibles.")), again);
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
    const { shops = [], exportAvailable } = await response.json();
    if (user !== auth.currentUser) return;
    const choices = billingChoices(shops);
    const shop = shops.find(one => one.shopId === shopId && one.role === "owner");
    businessPicker.replaceChildren(...choices.map(choice => new Option(choice.label, choice.id)));
    if (!shop) businessPicker.prepend(new Option(t("Choose a business", "Choisir une entreprise"), ""));
    businessPicker.value = shop?.shopId || "";
    $(".billing-switch").hidden = choices.length <= (shop ? 1 : 0);
    if (shop) $(".return-link").href = "/account/?shop=" + encodeURIComponent(shop.shopId);
    if (shop && user === auth.currentUser) {
      $("#press").textContent = shop.pressName;
      $("#export-options").hidden = false;
      $("#download-reminder").hidden = true;
      $("#export-review").hidden = exportAvailable !== true;
      exportLanguage();
      if (location.hash === "#export-review") {
        $("#export-review").open = exportAvailable === true;
        if (!$("#view-billing").hidden) $(exportAvailable ? "#export-check" : "#export-help").focus();
      }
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
  const tax = billing.plusTax ? t(" + tax", " + taxes") : "";
  const cells = [["Plan", billing.price, `${billing.planName}, monthly${tax}`]];
  if (billing.access === "paused" || billing.access === "closed") cells.push(["Shop", words.state, billing.access === "paused" ? "kept for 60 days" : "90 days to download", "danger"]);
  else if (billing.status === "trialing") cells.push(["Free trial", `${billing.trialDaysLeft ?? 0} days`, `until ${day(billing.trialEnd)}`, "trial"]);
  else if (billing.cancelAtPeriodEnd) cells.push(["Open until", tileDay(billing.cancelEndsAt ?? billing.currentPeriodEnd), "then the plan ends", "warning"]);
  else cells.push(["Status", words.state, billing.status === "past_due" ? "update your card" : "all paid up", billing.status === "past_due" ? "danger" : undefined]);
  cells.push(billing.nextPaymentAt ? ["Next bill", tileDay(billing.nextPaymentAt), `${billing.price}${tax}`] : ["Next bill", "None", billing.hasCard ? "nothing due" : "until a card is added"]);
  cells.push(billing.card ? ["Card", `•••• ${billing.card.last4}`, `runs out ${String(billing.card.expMonth).padStart(2, "0")}/${billing.card.expYear}`] : billing.hasCard ? ["Card", "On file", ""] : ["Card", "None", billing.status === "trialing" ? `needed before ${day(billing.trialEnd).replace(/, \d{4}$/, "")}` : "add one to keep the shop open", billing.status === "trialing" ? undefined : "danger"]);
  if (french) {
    const until = billing.cancelEndsAt ?? (billing.status === "trialing" ? billing.trialEnd : billing.currentPeriodEnd);
    cells.length = 0;
    cells.push(["Forfait", billing.price, "par mois" + tax]);
    if (billing.access === "paused" || billing.access === "closed") cells.push(["Boutique", words.state, billing.access === "paused" ? "conservée 60 jours" : "90 jours pour télécharger", "danger"]);
    else if (billing.cancelAtPeriodEnd) cells.push(["Fin du forfait", planDateFr(until, true), "annulation prévue", "warning"]);
    else if (billing.status === "trialing") cells.push(["Essai gratuit", (billing.trialDaysLeft ?? 0) + (billing.trialDaysLeft === 1 ? " jour" : " jours"), "jusqu’au " + planDateFr(billing.trialEnd), "trial"]);
    else cells.push(["État", words.state, billing.status === "past_due" ? "carte à mettre à jour" : "à jour", billing.status === "past_due" ? "danger" : undefined]);
    cells.push(billing.nextPaymentAt && !billing.cancelAtPeriodEnd
      ? ["Facture", planDateFr(billing.nextPaymentAt, true), billing.price + tax]
      : ["Facture", "Aucune", billing.hasCard ? "" : "sans carte"]);
    cells.push(billing.card ? ["Carte", "•••• " + billing.card.last4, "expire le " + String(billing.card.expMonth).padStart(2, "0") + "/" + billing.card.expYear]
      : ["Carte", billing.hasCard ? "Enregistrée" : "Aucune", billing.hasCard || billing.cancelAtPeriodEnd ? "" : "ajoutez une carte"]);
  }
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
    $("#plan-alert-button").textContent = billing.hasCard ? t("Change card", "Changer de carte") : t("Add a card", "Ajouter une carte");
  }
}

const TONES = { "Free trial": "info", Active: "success", Paused: "danger", Closed: "neutral", Cancelled: "warning", "Payment problem": "danger" };

function renderPlan(billing) {
  const words = planCopy(billing);
  renderLedger(billing, words);
  $("#plan-state").dataset.tone = TONES[billingWords(billing).state] ?? "";
  $("#plan-state").textContent = words.state;
  $("#plan-price").textContent = billing.price;
  $("#plan-per").textContent = billing.plusTax ? t("a month, plus tax", "par mois, taxes en sus") : t("a month", "par mois");
  $("#plan-name").textContent = french ? ({ both: "Boutique et gestion des stocks", shop: "Boutique", stockroom: "Gestion des stocks" }[billing.plan] || billing.planName) : `${billing.planName} plan`;
  $("#plan-when").textContent = words.when;
  // The red line over the page already says it word for word, so the plan card doesn't repeat it.
  $("#plan-when").hidden = !words.when || billing.access === "paused" || billing.status === "past_due";
  $("#plan-closing").textContent = words.closing;
  $("#plan-closing").hidden = !words.closing;
  $("#keep-closing").textContent = words.keepClosing;
  $("#keep-closing").hidden = !words.keepClosing;
  $("#plan-card").classList.toggle("warning", billing.access !== "open");
  $("#card-words").textContent = words.card;
  $("#card-button").textContent = billing.hasCard ? t("Change card", "Changer de carte") : t("Add a card", "Ajouter une carte");
  $("#cancel-title").textContent = billing.cancelAtPeriodEnd ? t("Your plan is cancelled", "Votre forfait est annulé") : t("Cancel plan", "Annuler le forfait");
  $("#cancel-words").textContent = words.cancel;
  const ended = billing.access === "closed";
  if (billing.cancelAtPeriodEnd || ended) $("#cancel-form").hidden = true;
  $("#cancel-button").hidden = billing.cancelAtPeriodEnd || ended || !$("#cancel-form").hidden;
  $("#keep-button").hidden = !billing.cancelAtPeriodEnd || ended;
}

function render(billing) {
  renderPlan(billing);
  const ended = billing.access === "closed";
  // One plan for every shop (10 November 2026): the form shows only for a shop still on an older plan, to move now.
  $("#change-form").hidden = ended || billing.plan === "both";
  $("#plan-choices").replaceChildren(el("legend", { className: "rp-sr-only", textContent: "Choose a plan" }), ...billing.plans.map((plan) => {
    const input = el("input", { type: "radio", name: "plan", value: plan.plan, checked: plan.plan === billing.plan });
    return el("label", { className: "choice" }, input, el("strong", { textContent: plan.name }), el("strong", { textContent: `${plan.price}${billing.plusTax ? " + tax" : ""}` }));
  }));
  renderLanguage(billing.emailLanguage);
  resetPreview();
}

function languageNote(language) {
  if (!french) return emailLanguageWords(language);
  if (language?.choice === "fr") return "Vous et votre équipe recevrez nos courriels en français.";
  if (language?.choice === "en") return "Vous et votre équipe recevrez nos courriels en anglais.";
  return language?.sends === "fr+en" ? "Votre adresse de facturation est au Québec. Nos courriels seront en français, puis en anglais."
    : "Nos courriels sont en anglais, ou en français et en anglais pour les adresses de facturation au Québec.";
}

function renderLanguage(emailLanguage) {
  if (current) current.emailLanguage = emailLanguage;
  const choice = emailLanguage?.choice ?? "auto";
  for (const input of $("#language-form").querySelectorAll("input[name=language]")) input.checked = input.value === choice;
  $("#language-words").textContent = languageNote(emailLanguage);
}

function resetPreview() {
  $("#change-preview").hidden = true;
  $("#change-preview").replaceChildren();
  $("#change-confirm").hidden = true;
  $("#change-error").hidden = true;
  $("#drop-choices").hidden = true;
}
$("#plan-choices").addEventListener("change", resetPreview);

const INVOICE_WORDS = {
  paid: ["Paid", "Payée", "success"], open: ["Due", "À payer", "warning"],
  uncollectible: ["Not paid", "Impayée", "danger"], void: ["Cancelled", "Annulée", "neutral"],
  draft: ["Coming up", "À venir", "neutral"],
};

function invoiceDate(value) {
  return value ? new Intl.DateTimeFormat(t("en-CA", "fr-CA"), {
    timeZone: "America/Toronto", day: "numeric", month: "short", year: "numeric",
  }).format(new Date(value)) : "";
}

function invoiceCard(invoice) {
  const [en, fr, tone] = INVOICE_WORDS[invoice.status] ?? [invoice.status, invoice.status, "neutral"];
  const label = invoice.number || invoiceDate(invoice.date) || t("Invoice", "Facture");
  const pill = el("span", { className: "pill", textContent: t(en, fr) });
  pill.dataset.tone = tone;
  const card = el("article", { className: "bill-record" },
    el("div", { className: "bill-row" }, el("h4", { textContent: label }), pill),
    el("div", { className: "bill-row" }, el("span", { textContent: invoiceDate(invoice.date) }),
      el("strong", { textContent: invoice.amount })));
  if (invoice.covers?.from && invoice.covers?.to) {
    card.append(el("p", { className: "hint", textContent: invoiceDate(invoice.covers.from) + " – " + invoiceDate(invoice.covers.to) }));
  }
  if (invoice.status === "open" && Number.isSafeInteger(invoice.remainingCents)
    && ["CAD", "USD"].includes(invoice.currency)) {
    card.append(el("p", { className: "bill-next", textContent: t("Balance due", "Solde à payer")
      + " · " + costMoney({ cents: invoice.remainingCents }, invoice.currency, french) }));
  }
  const paper = invoice.paper;
  if (paper?.lines?.length) {
    const details = el("details", {}, el("summary", { textContent: t("View charges", "Voir les frais") }));
    const line = (name, amount) => details.append(el("div", { className: "usage-line" },
      el("span", { textContent: name }), el("strong", { textContent: amount })));
    for (const item of paper.lines) line(item.words, item.amount);
    line(t("Subtotal", "Sous-total"), paper.subtotal);
    if (paper.discount) line(t("Discount", "Réduction"), "−" + paper.discount);
    for (const tax of paper.taxes ?? []) line(tax.words === "Tax" ? t("Tax", "Taxe") : tax.words, tax.amount);
    line(t("Total", "Total") + " · " + paper.currency, paper.total);
    line(t("Paid", "Montant payé") + (paper.paidAt ? " · " + invoiceDate(paper.paidAt) : ""), paper.paid);
    line(t("Balance due", "Solde à payer"), paper.due);
    card.append(details);
  }
  const links = el("div", { className: "bill-links" });
  for (const [href, title] of [[invoice.pdfUrl, t("Download PDF", "Télécharger le PDF")],
    [invoice.pageUrl, t("Open invoice", "Ouvrir la facture")]]) {
    if (!/^https:\/\//i.test(href ?? "")) continue;
    const link = el("a", { href, textContent: title, target: "_blank", rel: "noopener noreferrer" });
    link.setAttribute("aria-label", title + " · " + label);
    links.append(link);
  }
  if (links.childElementCount) card.append(links);
  return card;
}

async function loadInvoices() {
  const version = ++invoiceVersion;
  const user = auth.currentUser;
  const active = () => user === auth.currentUser && version === invoiceVersion;
  const list = $("#invoices");
  const filter = el("select");
  filter.setAttribute("aria-label", t("Filter invoices", "Filtrer les factures"));
  filter.append(new Option(t("All invoices", "Toutes les factures"), ""));
  for (const [value, [en, fr]] of Object.entries(INVOICE_WORDS)) filter.append(new Option(t(en, fr), value));
  const records = el("div", { className: "stack" });
  const note = el("p", { className: "hint", role: "status" });
  const older = el("button", { type: "button" });
  let invoices = new Map();
  let pages = 0;
  const refresh = el("button", { type: "button", textContent: t("Refresh invoices", "Actualiser les factures") });
  const feedback = el("p", { className: "hint", role: "status" });
  let after = null;
  const coming = current?.cancelAtPeriodEnd || current?.access === "closed" ? null
    : current?.nextPaymentAt ?? (current?.status === "trialing" ? current.trialEnd : null);
  list.replaceChildren();
  if (coming) list.append(el("p", { className: "bill-next", textContent:
    t("Next bill", "Prochaine facture") + " · " + invoiceDate(coming) + " · " +
    (current.hasCard ? t("Plan", "Forfait") : t("Needs a card", "Carte requise")) + " · " + current.price }));
  const search = el("input", { type: "search", placeholder: t("Invoice number", "Numéro de facture") });
  search.setAttribute("aria-label", search.placeholder);
  const download = el("button", { type: "button", hidden: true });
  const month = el("input", { type: "month", placeholder: t("YYYY-MM", "AAAA-MM") });
  const monthLabel = el("label", {}, el("span", { textContent: t("Issue month", "Mois de facturation") }), month);
  const reset = el("button", { type: "button", textContent: t("Clear filters", "Effacer les filtres") });
  const due = el("button", { type: "button", textContent: t("Show all open invoices in loaded history", "Voir toutes les factures à payer de l’historique chargé") });
  const summary = el("div", { className: "stack", role: "status" });
  const tools = el("div", { className: "bill-tools", hidden: true }, search, filter, monthLabel, reset, due, refresh, download);
  list.append(tools, feedback, summary, records, note, older);
  const review = () => invoiceReview([...invoices.values()], {
    search: search.value, status: filter.value, month: month.value,
  });
  function show(status) {
    search.value = month.value = "";
    filter.value = status;
    draw();
    filter.focus();
  }
  reset.addEventListener("click", () => show(""));
  due.addEventListener("click", () => show("open"));
  month.addEventListener("input", draw);
  download.addEventListener("click", () => {
    if (active()) downloadReport("invoices", invoiceExport(review().matches, french));
  });
  search.addEventListener("input", draw);
  function draw() {
    const { matches, balances, unknown } = review();
    reset.hidden = !search.value && !month.value && !filter.value;
    due.hidden = ![...invoices.values()].some(row => row.status === "open")
      || (filter.value === "open" && !month.value && !search.value);
    summary.replaceChildren();
    if (invoices.size) {
      summary.append(el("p", { className: "hint", textContent:
        t("Displayed invoices", "Factures affichées") + " · " + matches.length + " / " + invoices.size +
        (after ? t(" · Older invoices available", " · Factures précédentes disponibles") : "") }));
      for (const [currency, cents] of balances) {
        summary.append(el("strong", { textContent: t("Known balance on displayed open invoices", "Solde connu des factures à payer affichées")
          + " · " + costMoney({ cents }, currency, french) }));
      }
      if (unknown) summary.append(el("p", { className: "hint", textContent:
        t("Balance unavailable. Check individual invoices.", "Solde non disponible. Consultez chaque facture.") + " (" + unknown + ")" }));
    }
    tools.hidden = !invoices.size;
    download.hidden = !matches.length || matches.some(item => !Number.isSafeInteger(item.totalCents));
    download.textContent = t("Download displayed invoices", "Télécharger les factures affichées") + " · CSV (" + matches.length + ")";
    records.replaceChildren(...matches.map(invoiceCard));
    filter.hidden = !invoices.size;
    note.textContent = matches.length ? "" : invoices.size || after
      ? t("No matching invoices in the loaded history.", "Aucune facture correspondante dans l’historique chargé.")
      : t("No invoices yet. Your first one comes with your first payment.", "Votre première facture sera disponible lors de votre premier paiement.");
  }
  filter.addEventListener("change", draw);
  async function more(reload = false) {
    if (!active() || older.disabled) return;
    older.disabled = refresh.disabled = download.disabled = true;
    feedback.textContent = t("Loading invoices…", "Chargement des factures…");
    try {
      const result = await readInvoicePages(cursor => api("/billing/invoices", cursor ? { after: cursor } : {}),
        active, reload ? pages : 1, reload ? new Map() : invoices, reload ? null : after);
      if (!result || !active()) return;
      invoices = result.invoices;
      after = result.after;
      pages = reload ? result.pages : pages + result.pages;
      feedback.textContent = reload ? t("Invoices refreshed.", "Factures actualisées.") : "";
      older.hidden = !after;
      older.textContent = t("Load older invoices", "Charger les factures précédentes");
      draw();
    } catch {
      if (!active()) return;
      if (reload) {
        feedback.textContent = t("Refresh failed. Previous invoices are still displayed.",
          "Échec de l’actualisation. Les factures précédentes restent affichées.");
        return;
      }
      feedback.textContent = t("We couldn’t load these invoices.", "Impossible de charger ces factures.");
      older.textContent = t("Try again", "Réessayer");
    } finally { older.disabled = refresh.disabled = download.disabled = false; }
  }
  refresh.addEventListener("click", () => more(true));
  older.addEventListener("click", () => more());
  older.textContent = t("Loading invoices…", "Chargement des factures…");
  await more();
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
  $("#cancel-ask").textContent = planCopy(current).cancelAsk;
  $("#leaving-choices").replaceChildren($("#leaving-choices legend"), ...LEAVING_CHOICES.map(([value, words]) =>
    el("label", { className: "choice" }, el("input", { type: "radio", name: "reason", value }), el("span", { textContent: t(words, reasonsFr[value]) }))));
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
    status.textContent = french ? "Votre forfait est annulé. Consultez la date de fin ci-dessous." : reason || words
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
    status.textContent = t("Saved. Our emails to you and your team, for every shop on your account, use this language.", "Langue enregistrée pour les courriels de toutes les boutiques de votre compte.");
  });
});

$("#keep-button").addEventListener("click", (event) => act(event.currentTarget, async () => {
  await api("/billing/keep");
  status.textContent = t("Your plan carries on as before.", "Votre forfait est maintenu.");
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
  invoiceVersion++;
  $("#invoices").replaceChildren();
  $("#export-options").hidden = true;
  $("#export-review").hidden = true;
  $("#export-review").open = false;
  $("#export-check").disabled = false;
  $("#export-request").disabled = false;
  $("#export-result").textContent = "";
  $("#download-reminder").hidden = false;
  businessPicker.replaceChildren();
  $(".billing-switch").hidden = true;
  $(".return-link").href = "/account/";
  $("#press").textContent = "Your shop";
  current = null;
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
