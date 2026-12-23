// The front door (code plan 18.4; design handoff "Colophon platform", 10 November 2026): email, the six-digit code, then
// three questions about the brand and the terms, and the store is made at once with a free trial of everything (shop
// and stockroom). word("Setting up your store…") follows the shop maker until the way into the store's admin is ready. New and returning presses come in the same way. Plain browser JavaScript with no
// framework (docs/decisions.md); Firebase's own browser library is loaded from Google for sign-in only. Every check the
// page makes, the server makes again (signup/frontDoor.js).
import { API_BASE, FIREBASE_SDK, PLATFORM_FIREBASE, SETUP_ADMIN_URL } from "../signup/config.js";
import { COUNTRIES, PUBLISHES, isServiceSells, SERVICE_SELLS, SERVICE_TYPES, SHOP_TYPES, countryFromTimeZone, shopZoneChoices, isEmail, shopTypeOf } from "../signup/form.js";
import { ROW_WORDS, makingView, nextCheckMs } from "../signup/making.js";
import { draftDifferences, clearOnboardingDraft, loadOnboardingDraft, normalizeCodeInput, resolveStoreEntry, syncSetupDraft, shouldFallbackFromPopup } from "../signup/signInAssist.js";
import { takeHandOff } from "../waitlist/frontPage.js";

import { starterGallery, previewPath } from "./gallery.js";
import { bringProducts, doneKeeping, drawKept, keptShop } from "./keep.js";
import { frenchWords, localizeJoin } from "./language.js";
import { ask } from "../signup/look/ask.js";

const french = localizeJoin(document, new URL(location.href), navigator.language);
const word = key => french && Object.hasOwn(frenchWords, key) ? frenchWords[key] : key;
const countryNames = french ? new Intl.DisplayNames(["fr-CA"], { type: "region" }) : null;
const countryName = code => french && /^[A-Z]{2}$/.test(code) ? countryNames.of(code) : COUNTRIES[code]?.name;

const { initializeApp } = await import(`${FIREBASE_SDK}/firebase-app.js`);
const { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithEmailLink, signOut } = await import(`${FIREBASE_SDK}/firebase-auth.js`);

const auth = getAuth(initializeApp(PLATFORM_FIREBASE));
const $ = (selector) => document.querySelector(selector);
const status = $("#status");
const browserAdvice = shouldFallbackFromPopup("", navigator.userAgent);
if (browserAdvice.fallback) {
  $("#browser-note").textContent = french ? "Si la fenêtre de connexion ne s’ouvre pas, utilisez votre courriel ou votre navigateur habituel." : browserAdvice.message + " You can also open this page in your usual browser.";
  $("#browser-note").hidden = false;
}
const STEP_OF = { email: "signin", code: "signin", pick: "brand", start: "brand", later: "brand", invite: "brand", soon: "brand" };
// A press whose shop is opening or open is run from its admin, reached from the account page.
const ACCOUNT_PAGE = "../account/";
const STATUS_WORDS = { setup: word("Not started"), opening: word("Being set up"), open: word("Open"), expired: word("Setup ran out") };
const STEPS = ["signin", "brand"];

// "Keep this shop" (keep.js): the shop they saw on see-your-shop/ before signing up, or null.
const KEPT = (() => { try { return keptShop(location.search, localStorage, sessionStorage); } catch { return null; } })();
const kept = KEPT && drawKept(document, KEPT, french);
/** Their products being read and kept while they answer the questions; the store waits for it a little before it is made. */
let bringing = null;

let email = "";
let press = null;
// Whether the person signed in on this visit. Coming back already signed in, the page doesn't move focus on its own.
let signedInHere = false;

// Pillar T4: Test-shop sign-up preview mode (?preview=<testShopId>).
// Walks through brand questions and word("Setting up your store…") safely without calling /api/signup or creating a real shop.
const PREVIEW_SHOP = (() => {
  const raw = new URLSearchParams(window.location.search).get("preview");
  return raw && /^[a-z0-9-]+$/.test(raw) ? raw : null;
})();
if (PREVIEW_SHOP) {
  const banner = document.createElement("div");
  banner.setAttribute("role", "status");
  banner.style.cssText = "background: var(--rp-accent-soft, #eef2ff); color: var(--rp-ink, #111); padding: 10px 16px; text-align: center; font-size: 0.9rem; border-bottom: 1px solid var(--rp-divider, #ddd);";
  banner.textContent = `Test shop preview (${PREVIEW_SHOP}) — no new shop or charge will be created.`;
  document.body.prepend(banner);
}

/** Shows one screen. Focus moves to its heading when the person moved there, not when the page first opens. */
function show(view, { focus = true } = {}) {
  for (const section of document.querySelectorAll("main section[id^='view-']")) section.hidden = section.id !== `view-${view}`;
  const at = STEPS.indexOf(STEP_OF[view]);
  for (const step of document.querySelectorAll("[data-step]")) {
    const index = STEPS.indexOf(step.dataset.step);
    if (index === at) step.setAttribute("aria-current", "step"); else step.removeAttribute("aria-current");
    step.toggleAttribute("data-done", index < at);
  }
  status.textContent = "";
  $("#main").dataset.at = STEP_OF[view];
  // Signed in, Sign out sits in the header.
  $("#sign-out").hidden = STEP_OF[view] !== "brand";
  if (focus) $(`#view-${view} [tabindex="-1"]`)?.focus?.();
}

async function api(method, path, body) {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(word("We couldn't reach Colophon. Check your connection and try again."));
  }
  const answer = await response.json().catch(() => ({ ok: false, message: word("We couldn't reach Colophon. Check your connection and try again.") }));
  if (!response.ok || answer.ok === false) {
    throw Object.assign(new Error(word(answer.message) || word("Something went wrong. Try again.")), { status: response.status, closed: answer.closed === true });
  }
  return answer;
}

/** Runs `work` with the form's buttons off, showing any failure in the form's own error line. */
async function busy(form, errorLine, work) {
  const buttons = form.closest("section").querySelectorAll("button");
  buttons.forEach((b) => { b.disabled = true; });
  errorLine.hidden = true;
  try {
    await work();
  } catch (failure) {
    errorLine.textContent = failure.message;
    errorLine.hidden = false;
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
}

// ── 1. Email, or Google ──
$("#google").addEventListener("click", async () => {
  try {
    signedInHere = true;
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    if (error?.code === "auth/popup-blocked" || error?.code === "auth/operation-not-supported-in-this-environment") {
      status.textContent = word("Your browser blocked the Google window. Enter your email above to get a 6-digit code instead.");
      $("#email-form").email.focus();
    } else if (error?.code !== "auth/popup-closed-by-user") {
      status.textContent = word("Google sign-in didn't finish. Try again, or use your email.");
    }
  }
});

// After a code is sent, word("Send a new code") waits half a minute: the first email is usually on its way, and each send counts
// toward the five an hour.
const RESEND_WAIT_SECONDS = 30;
let resendTimer = 0;
function holdResend() {
  const again = $("#code-again");
  const wait = $("#code-wait");
  let left = RESEND_WAIT_SECONDS;
  clearInterval(resendTimer);
  const tick = () => {
    again.hidden = left > 0;
    wait.hidden = left <= 0;
    wait.textContent = (french ? `Vous pourrez demander un nouveau code dans ${left} s` : `You can ask for a new code in ${left}s`);
    if (left-- <= 0) clearInterval(resendTimer);
  };
  tick();
  resendTimer = setInterval(tick, 1000);
}

async function sendCode() {
  await api("POST", "/code/send", { email, ...(french ? { language: "fr" } : {}) });
  $("#code-email").textContent = email;
  $("#code-form").code.value = "";
  holdResend();
}

// The email typed on the front page (waitlist/frontPage.js) is filled in, so the person only presses Continue.
{
  let storage = null;
  try { storage = sessionStorage; } catch { /* blocked: the box starts empty */ }
  const handed = takeHandOff(storage);
  if (handed) $("#email-form").email.value = handed;
}

$("#email-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  const error = $("#email-error");
  const typed = form.email.value.trim();
  if (!isEmail(typed)) {
    error.textContent = word("Enter your email address.");
    error.hidden = false;
    form.email.focus();
    return;
  }
  busy(form, error, async () => {
    email = typed.toLowerCase();
    await sendCode();
    show("code");
  });
});

// ── 2. The code ──
const codeForm = $("#code-form");
codeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const error = $("#code-error");
  const { digits: code, valid } = normalizeCodeInput(codeForm.code.value);
  if (!valid) {
    error.textContent = word("Enter the six numbers from the email.");
    error.hidden = false;
    codeForm.code.focus();
    return;
  }
  busy(codeForm, error, async () => {
    const { link } = await api("POST", "/code/check", { email, code });
    signedInHere = true;
    // The link is a one-time Firebase sign-in for this address; signing in with it here is the same as opening it.
    await signInWithEmailLink(auth, email, link);
  });
});
// Six numbers typed or pasted: carry on without a click.
codeForm.code.addEventListener("input", () => {
  if (normalizeCodeInput(codeForm.code.value).valid) codeForm.requestSubmit();
});
$("#code-again").addEventListener("click", () => busy(codeForm, $("#code-error"), async () => {
  await sendCode();
  status.textContent = (french ? `Nouveau code envoyé à ${email}.` : `We sent a new code to ${email}.`);
}));
$("#code-other").addEventListener("click", () => show("email"));

// ── 3. About your brand: three questions, an optional fourth, the terms, then the store is made ──
function choice(name, value, title, line = "") {
  const label = document.createElement("label");
  label.className = "choice";
  label.append(Object.assign(document.createElement("input"), { type: "radio", name, value }), Object.assign(document.createElement("strong"), { textContent: title }));
  if (line) label.append(Object.assign(document.createElement("span"), { textContent: line }));
  return label;
}

// Every new store starts with the whole trial, shop and stockroom; the plan is picked later in the store's Billing.
const TRIAL_PLAN = "both";
let termsVersion = "";
// What /api/plans says: the fee in each billing currency, the founding offer and the countries open today. Until it
// answers (or if it can't), the preview keeps its plain words and the country note says nothing about opening.
let plans = null;
let pendingType = "";
api("GET", "/plans").then((answer) => {
  plans = answer;
  $("#closed-note").hidden = answer.signupOpen !== false;
  if (answer.openingAvailable === false) {
    document.title = word("Save your setup · Colophon");
    $(".cp-word small").textContent = word("setup");
    $(".fd-left > h1").textContent = word("Plan your shop");
    $("#story-lede").textContent = word("Shop creation is paused. You can save your answers now. Your free trial won’t start until your shop is created.");
    $(".fd-strip").hidden = true;
    $(".fd-new-top .pill").textContent = word("Setup only");
    $(".fd-next li b").textContent = word("Save your setup");
    $(".fd-next li small").textContent = word("Return to create your shop when opening resumes.");
  }
  showTypes(answer?.servicesOpen === true || servicesShown);
  pickWantedType();
  kept?.ticks({ trialDays: Number.isInteger(plans?.trialDays) ? plans.trialDays : 14, opening: answer.openingAvailable !== false });
  termsVersion = plans?.termsVersion ?? "";
  if (Number.isInteger(plans?.trialDays)) {
    $("#new-days").textContent = (french ? `${plans.trialDays} jours` : `${plans.trialDays} days`);
    $("#strip-days").textContent = (french ? `${plans.trialDays} jours gratuits` : `${plans.trialDays} days free`);
  }
  // Countries Colophon isn't open in yet say so in the list.
  if (Array.isArray(plans?.openCountries)) {
    for (const option of $("#country").options) if (option.value && !plans.openCountries.includes(option.value)) option.textContent = (french ? `${countryName(option.value)} (à venir)` : `${COUNTRIES[option.value].name} (opening later)`);
  }
  showCountry();
}, () => {});

// Use this starter (round three, 25 November 2026): a sample shop at /demo/ links here with ?starter=&style=&name=. The pick
// is kept for the tab (the email step can come back on a new page), shown on the new-store card, and saved with the
// answers as `look` and `lookStyle`, so the new shop's Choose your look opens on it. Only id-shaped values are kept; the
// name is shown as text only.
const STARTER_PICK = (() => {
  const q = new URLSearchParams(location.search);
  const id = (v) => (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v ?? "") && v.length <= 40 ? v : "");
  if (KEPT?.starter) return { look: KEPT.starter, lookStyle: KEPT.style, name: KEPT.starterName };
  let kept = null;
  try { kept = JSON.parse(sessionStorage.getItem("colophon-starter") || "null"); } catch { kept = null; }
  const pick = id(q.get("starter")) ? { look: id(q.get("starter")), lookStyle: id(q.get("style")), name: (q.get("name") ?? "").slice(0, 60) } : kept && id(kept.look) ? { look: id(kept.look), lookStyle: id(kept.lookStyle), name: String(kept.name ?? "").slice(0, 60) } : null;
  if (pick) try { sessionStorage.setItem("colophon-starter", JSON.stringify(pick)); } catch { /* still used on this page */ }
  return pick;
})();
let chosenStarter = STARTER_PICK;
let starters = [];
const galleryRoot = $("#starter-gallery");
function showStarter(type, catalogue, activity) {
  const item = starters.find(entry => entry.id === chosenStarter?.look);
  const visible = !!chosenStarter?.look && !press?.design && (!starters.length || !!item);
  for (const id of ["new-starter", "starter-pick"]) {
    $("#" + id).hidden = !visible;
    if (!visible) continue;
    $("#" + id + "-name").textContent = item?.name || chosenStarter.name || word("your starter");
    const link = $("#" + id + "-link");
    link.hidden = galleryRoot.dataset.demo !== "true";
    link.href = previewPath(chosenStarter, type, catalogue, activity, $("#country").value) + (french ? "&lang=fr" : "");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
}
showStarter();
const gallery = starterGallery(galleryRoot, french, pick => {
  if (startForm.pressName.disabled) return;
  chosenStarter = pick;
  gallery.select(pick);
  showStarter(pickedValue("shopType"), startForm.catalogue.value, pickedValue("does"));
  rememberStart();
});
function refreshGallery() {
  const type = pickedValue("shopType"), activity = pickedValue("does"), catalogue = startForm.catalogue.value;
  gallery.render({ starters, type, activity, catalogue, country: startForm.country.value, pick: chosenStarter, designed: !!press?.design, pressId: press?.pressId });
  showStarter(type, catalogue, activity);
}
api("GET", "/starters/gallery").then(answer => {
  starters = (answer.starters ?? []).filter(s => s.styles?.length);
  refreshGallery();
}).catch(() => { galleryRoot.hidden = true; });
const starterChange = () => chosenStarter && !press?.design
  ? { look: chosenStarter.look, lookStyle: chosenStarter.lookStyle || "" } : {};

// Product shop, Services or Both (shop types plan, 26 November 2026, Julian; signup/form.js SHOP_TYPES). What a product
// shop sells (and whether it sells books, which turns the book tools on) is asked after the shop exists, in its setup
// guide. Services and Both show only while the control room has them on (`plans.servicesOpen`), or for a press that
// already picked one; they then ask what the business does.
let servicesShown = false;
// The services page (/services) links here with ?type=services: that card starts picked, when it is shown and nothing
// else is picked yet. Runs once the plans answered, so the card is there.
const WANTED_TYPE = /^[a-z]{1,20}$/.test(new URLSearchParams(location.search).get("type") ?? "") ? new URLSearchParams(location.search).get("type") : "";
function pickWantedType() {
  if (pickedValue("shopType")) return;
  const choices = [...startForm.querySelectorAll("input[name=shopType]")];
  const input = choices.find((item) => item.value === pendingType) ?? choices.find((item) => item.value === WANTED_TYPE);
  if (!input) return;
  input.checked = true;
  showKind();
}
function showTypes(withServices) {
  if (withServices === servicesShown && $("#type-choices").childElementCount) return;
  servicesShown = withServices;
  const picked = startForm?.querySelector("input[name=shopType]:checked")?.value ?? "";
  const types = SHOP_TYPES.filter((t) => !SERVICE_TYPES.includes(t.id) || withServices);
  const box = $("#type-choices");
  box.dataset.count = String(types.length);
  box.replaceChildren(...types.map((t) => {
    const tile = choice("shopType", t.id, word(t.label), word(t.line));
    if (withServices) tile.append(Object.assign(document.createElement("span"), { className: "fd-tools", textContent: word(t.tools) }));
    if (t.id === picked) tile.querySelector("input").checked = true;
    return tile;
  }));
}
// What a product shop sells is asked after the shop exists (the look step's "What do you sell?"; Settings › What you sell).
$("#does-choices").replaceChildren(...SERVICE_SELLS.map((o) => choice("does", o.id, word(o.label))));
$("#country").replaceChildren(new Option(word("Choose a country"), ""), ...Object.keys(COUNTRIES).map((code) => new Option(countryName(code), code)));

$("#catalogue").replaceChildren(new Option(word("Choose later"), ""), ...PUBLISHES.options
  .filter(item => !isServiceSells(item.id)).map(item => new Option(item.id === "books" ? word("Books and small presses") : word(item.label), item.id)));
const startForm = $("#start-form");
showTypes(plans?.servicesOpen === true);
/** The web address a brand name would get, as the preview shows it (the server picks the real one). */
const addressFor = (name) => `${(name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "yourbrand")}.web.app`;
const showName = () => {
  const name = startForm.pressName.value.trim();
  $("#new-name").textContent = name || word("Your brand");
  $("#new-address").textContent = $("#form-address").textContent = addressFor(name);
};
const pickedValue = (name) => startForm.querySelector(`input[name=${name}]:checked`)?.value ?? "";
/** The preview's shop line, and word("What do you do?") only for a shop that takes bookings. */
const showKind = () => {
  refreshGallery();
  const type = pickedValue("shopType");
  const takesBookings = SERVICE_TYPES.includes(type);
  const does = SERVICE_SELLS.find((o) => o.id === pickedValue("does"));
  $("#catalogue-group").hidden = type !== "products";
  $("#does-group").hidden = !takesBookings;
  if (!takesBookings) $("#does-error").hidden = true;
  const doesLabel = does && does.id !== "services" ? word(does.label) : "";
  $("#new-kind").textContent = type === "products" ? ($("#catalogue").value === "books" ? word("Bookshop") : word("Product shop"))
    : type === "services" ? (doesLabel || "Services")
    : type === "both" ? (doesLabel ? (french ? `${doesLabel} + produits` : `${doesLabel} + products`) : word("Products and services")) : word("Your store");
  // A services shop's second side is its money, not a stockroom.
  $("#new-includes").textContent = type === "services" ? word("Bookings, website and bookkeeping") : type === "both" ? word("Bookings, shop and stockroom") : word("Shop and stockroom");
};
/** The note under the country, and the fee in the money that country's shops pay in. */
function showZones(saved) {
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { options, value } = shopZoneChoices(startForm.country.value, saved, browserZone);
  $("#shop-zone").replaceChildren(...options.map(zone => new Option(zone.split("/").slice(1).join(" / ").replaceAll("_", " "), zone)));
  $("#shop-zone").value = value;
  $("#zone-label").hidden = !options.length;
  showMore();
}
/** The folded row says the time zone it picked, so a wrong guess is seen without opening it. */
function showMore() {
  const zone = $("#shop-zone").selectedOptions[0]?.textContent;
  $("#more-now").textContent = !zone || $("#zone-label").hidden ? word("Time zone, email language and starting design")
    : french ? `Heure de ${zone}, langue des courriels et modèle` : `${zone} time, email language and starting design`;
}
// Update before the form's bubbling input event saves the draft.
startForm.country.addEventListener("input", () => showZones());
function showCountry() {
  const code = startForm.country.value;
  const country = COUNTRIES[code];
  const open = plans?.openCountries;
  const note = $("#country-note");
  if (country && Array.isArray(open) && !open.includes(code)) {
    const place = /^(United|Netherlands)/.test(country.name) ? `the ${country.name}` : country.name;
    note.textContent = (french ? `Colophon n’est pas encore offert dans ce pays. Nous réserverons votre place et vous écrirons dès l’ouverture.` : `Colophon isn't open in ${place} yet. We'll save your place and email you when it is.`);
  } else {
    note.textContent = country ? (french ? `Votre boutique utilisera la devise ${country.currency} et les taxes locales.` : `Sets your shop to ${country.currency} and local taxes.`) : word("Sets your shop's currency and taxes.");
  }
  // The fee is billed in US dollars for a US shop and Canadian dollars otherwise (services/billing/currencies.js).
  const fee = plans?.fees?.[code === "US" ? "USD" : "CAD"];
  if (!fee?.feeText) return;
  const monthly = french && Number.isSafeInteger(fee.feeCents)
    ? (fee.feeCents / 100).toLocaleString("fr-CA") + " $ " + (code === "US" ? "USD" : "CAD") : fee.feeText;
  const tax = plans.plusTax ? word(" + tax") : "";
  $("#new-after").textContent = (french ? `${monthly} par mois + utilisation${tax}` : `${fee.feeText} a month + running cost${tax}`);
  $("#strip-after").textContent = (french ? `Puis ${monthly} par mois + utilisation` : `Then ${fee.feeText} a month + running cost`);
  const founding = fee.foundingFeeText && plans.foundingOffer;
  $("#new-founding-row").hidden = !founding;
  if (founding) {
    const first = plans.foundingOffer.presses;
    $("#new-founding-label").textContent = first ? (french ? `${first} premières boutiques` : `First ${first} shops`) : word("Founding shops");
    $("#new-founding").textContent = (french ? `${fee.foundingFeeText} par mois` : `${fee.foundingFeeText} a month`);
  }
}
startForm.pressName.addEventListener("input", showName);
startForm.addEventListener("change", (event) => {
  if (["does", "shopType", "catalogue"].includes(event.target.name)) showKind();
  if (event.target.name === "timeZone") showMore();
  if (event.target.name === "country") { showZones($("#shop-zone").value); showCountry(); refreshGallery(); }
});
// An answer given clears its own error line.
startForm.addEventListener("change", (event) => {
  const field = event.target.name === "termsAccepted" ? "terms" : event.target.name;
  const line = $(`#${field}-error`);
  if (line && (event.target.type === "checkbox" ? event.target.checked : event.target.value)) line.hidden = true;
});

// Only editable setup answers travel between devices. Consent stays on this page.
let draftStore, draftSync;
try { draftStore = window.sessionStorage; } catch { /* private browsing */ }
const draftWords = {
  saving: word("Saving…"),
  saved: word("Saved. Come back within 24 hours, on any device, to carry on."),
  offline: word("Couldn’t save to your account. Keep this tab open and try again."),
  conflict: word("Setup changed on another device. Reload to compare your answers."),
};
function draftStatus(state) {
  $("#draft-status").textContent = draftWords[state] ?? "";
  $("#draft-retry").hidden = state !== "offline";
  $("#draft-reload").hidden = state !== "conflict";
}
function beginDraft(record) {
  draftSync?.stop();
  draftSync = record.status === "setup" && !PREVIEW_SHOP ? syncSetupDraft({
    pressId: record.pressId, version: record.draftVersion, storage: draftStore,
    send: body => api("POST", "/press/draft", body), notify: draftStatus,
  }) : null;
}
$("#draft-retry").onclick = () => draftSync?.flush();
$("#draft-reload").onclick = async () => {
  if (!loadOnboardingDraft(draftStore, press.pressId) && !await ask({
    title: french ? "Recharger et perdre vos modifications ?" : "Reload and lose your edits?",
    text: french ? "Cet onglet n’a pas pu les conserver." : "This tab couldn’t keep them.",
    ok: french ? "Recharger" : "Reload", mark: "reload",
  })) return;
  draftSync?.stop();
  location.reload();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) draftSync?.flush();
});
function rememberStart(event) {
  if (event?.target.name === "termsAccepted") return;
  draftSync?.edit({
    pressName: startForm.pressName.value, country: startForm.country.value,
    language: startForm.language.value, timeZone: $("#shop-zone").value, catalogue: startForm.catalogue.value,
    ...starterChange(),
    shopType: pickedValue("shopType") || (!plans ? pendingType : ""), does: pickedValue("does"),
  });
}
startForm.addEventListener("input", rememberStart);
function compareAnswers(record) {
  const panel = $("#draft-review");
  panel.hidden = true;
  startForm.hidden = false;
  if (PREVIEW_SHOP || record.status !== "setup") return false;
  const local = loadOnboardingDraft(draftStore, record.pressId);
  const differences = draftDifferences(local, record);
  if (!differences.length) return false;
  draftSync?.stop();
  draftSync = null;
  const labels = {
    pressName: ["Business name", "Nom de l’entreprise"], country: ["Country", "Pays"],
    language: ["Language", "Langue"], timeZone: ["Time zone", "Fuseau horaire"],
    shopType: ["Business type", "Type d’entreprise"], catalogue: ["Catalogue", "Catalogue"],
    does: ["Activity", "Activité"], look: ["Design", "Modèle"], lookStyle: ["Style", "Style"],
  };
  $("#draft-fields").replaceChildren(...differences.map(({ key, device, saved }) => {
    const row = document.createElement("p");
    const title = document.createElement("strong");
    title.textContent = labels[key][french ? 1 : 0];
    row.append(title, document.createElement("br"), (french ? "Enregistré : " : "Saved: ") + (saved || "—"),
      document.createElement("br"), (french ? "Cet onglet : " : "This tab: ") + (device || "—"));
    return row;
  }));
  const choose = restore => {
    if (press !== record || panel.hidden) return;
    panel.hidden = true;
    $("#draft-fields").replaceChildren();
    startForm.hidden = false;
    clearOnboardingDraft(draftStore);
    fillAnswers(restore ? local : null);
    startForm.pressName.focus();
  };
  $("#draft-saved").onclick = () => choose(false);
  $("#draft-device").onclick = () => choose(true);
  panel.hidden = false;
  startForm.hidden = true;
  return true;
}

function fillAnswers(restored = null) {
  beginDraft(press);
  const canOpen = press.openingAvailable !== false;
  startForm.querySelector("button[type=submit]").textContent = canOpen ? word("Start my free trial") : word("Save my setup");
  $("#start-note").textContent = canOpen ? word("No card needed. We'll remind you before the trial ends.")
    : word("New shops can’t open yet. You can save your answers now. Your trial won’t start today.");
  const local = draftSync && loadOnboardingDraft(draftStore, press.pressId);
  const matching = local && (local.draftVersion ?? 0) === (press.draftVersion ?? 0);
  const draft = restored ?? (matching ? local : press.setupDraft);
  chosenStarter = press.design ? null : draft?.look !== undefined ? { look: draft.look, lookStyle: draft.lookStyle }
    : press.look ? { look: press.look, lookStyle: press.lookStyle } : STARTER_PICK;
  draftStatus("");
  startForm.pressName.value = (draft?.pressName ?? press.pressName ?? "") || (KEPT?.name ?? "");
  // A saved answer picks its shop type, and for Services or Both what the business does.
  const savedType = shopTypeOf(press.sells, press.sellsProducts);
  const type = draft?.shopType ?? savedType;
  pendingType = type;
  startForm.language.value = draft?.language ?? press.language ?? "";
  const requestedBooks = new URLSearchParams(location.search).get("catalogue") === "books";
  startForm.catalogue.value = draft?.catalogue ?? (savedType === "products" ? press.sells : requestedBooks ? "books" : KEPT?.catalogue ?? "");
  if (!startForm.catalogue.value) startForm.catalogue.value = "";
  startForm.termsAccepted.checked = false;
  // A press that already picked Services or Both keeps its card, even when new sign-ups no longer see it.
  showTypes(plans?.servicesOpen === true || SERVICE_TYPES.includes(savedType));
  for (const input of startForm.querySelectorAll("input[name=shopType]")) input.checked = input.value === type;
  for (const input of startForm.querySelectorAll("input[name=does]")) input.checked = SERVICE_TYPES.includes(type) && input.value === (draft?.does ?? press.sells);
  if (plans) pickWantedType();
  showKind();
  // Not answered yet: start from the country the computer's clock is set to, when we can tell and serve it.
  startForm.country.value = Object.hasOwn(COUNTRIES, draft?.country) ? draft.country : press.country in COUNTRIES ? press.country : countryFromTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  showZones(draft?.timeZone ?? press.timeZone);
  showName();
  showCountry();
  if (restored || matching || (!draft && chosenStarter?.look && !press.look)) rememberStart();
  else if (press.setupDraft) $("#draft-status").textContent = word("Restored your saved answers.");
  // A press that set up before stores were made at sign-up can carry on in its setup guide instead.
  const keep = $("#keep-setup");
  keep.hidden = !(SETUP_ADMIN_URL && press.pressName);
  if (!keep.hidden) keep.querySelector("a").href = setupGuideUrl();
  // A shop designed before the store was made: the tile says so and leads back to the designer.
  const designed = $("#new-design");
  designed.hidden = !press.design;
  // A design made in the designer wins over a starter picked on a sample shop, so only one of the two shows.
  refreshGallery();
  designed.querySelector("a").href = designerUrl();
}

/** The designer that runs before the store exists (built from apps/shop, served at /design/). */
const designerUrl = () => `/design/studio?press=${encodeURIComponent(press.pressId)}`;

const setupGuideUrl = () => `${SETUP_ADMIN_URL}?press=${encodeURIComponent(press.pressId)}`;

/** The questions' own checks (the server checks again); returns true when every required answer is there. */
function checkAnswers(answers, { terms = true } = {}) {
  const problems = {
    pressName: answers.pressName ? "" : "Enter your brand's name.",
    shopType: answers.shopType ? "" : "Pick the kind of shop.",
    does: !SERVICE_TYPES.includes(answers.shopType) || answers.sells ? "" : "Pick what you do.",
    country: answers.country ? "" : "Choose where your brand is based.",
    terms: !terms || answers.termsAccepted ? "" : "Tick the box to agree to the terms.",
  };
  for (const [field, words] of Object.entries(problems)) {
    const line = $(`#${field}-error`);
    line.textContent = words;
    line.hidden = !words;
  }
  const first = Object.entries(problems).find(([, words]) => words)?.[0];
  if (first) startForm.querySelector(first === "terms" ? "[name=termsAccepted]" : `[name=${first}]`)?.focus();
  return !first;
}

// Send one catalogue choice for product shops, and the booking category for services and mixed shops.
const readAnswers = () => {
  const shopType = pickedValue("shopType");
  const sells = shopType === "products" ? (startForm.catalogue.value || "other") : SERVICE_TYPES.includes(shopType) ? pickedValue("does") : "";
  return { pressName: startForm.pressName.value.trim(), language: startForm.language.value, timeZone: $("#shop-zone").value, shopType, sells, sellsProducts: shopType === "both", country: startForm.country.value, termsAccepted: startForm.termsAccepted.checked };
};

startForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const answers = readAnswers();
  if (!checkAnswers(answers)) return;
  if (PREVIEW_SHOP) {
    press = { pressId: "preview", shopId: PREVIEW_SHOP, pressName: answers.pressName, status: "opening" };
    overlay.hidden = false;
    drawMaking({
      phase: "working",
      percent: 45,
      message: "Previewing store setup…",
      slow: false,
      canRetry: false,
      openUrl: null,
      rows: [
        { label: "Saving your shop's name", state: "done" },
        { label: "Giving your shop its web address", state: "working" },
        { label: "Adding your starter pages", state: "waiting" },
      ],
    });
    $("#making-title").focus();
    setTimeout(() => {
      drawMaking({
        phase: "ready",
        percent: 100,
        message: "Preview ready.",
        slow: false,
        canRetry: false,
        openUrl: `${ACCOUNT_PAGE}?shop=${encodeURIComponent(PREVIEW_SHOP)}`,
        rows: [
          { label: "Saving your shop's name", state: "done" },
          { label: "Giving your shop its web address", state: "done" },
          { label: "Adding your starter pages", state: "done" },
        ],
      });
    }, 900);
    return;
  }
  busy(startForm, $("#start-error"), async () => {
    const { termsAccepted, shopType: _type, ...change } = answers;
    const sync = draftSync;
    const inputs = [...startForm.querySelectorAll("input,select")].filter(input => !input.disabled);
    for (const input of inputs) input.disabled = true;
    try {
      const draftVersion = await sync?.prepare();
      const { press: saved } = await api("POST", "/press/setup", { pressId: press.pressId, draftVersion, plan: TRIAL_PLAN, ...starterChange(), ...change });
      if (sync !== draftSync) return;
      press = saved;
      beginDraft(saved);
      draftStatus("");
    } catch (error) {
      if (error.status === 409) draftStatus("conflict");
      throw error;
    } finally {
      for (const input of inputs) input.disabled = false;
    }
    clearOnboardingDraft(draftStore);
    // A slow old shop doesn't hold up the new one for long: its products can be brought in from the setup guide.
    if (bringing) {
      status.textContent = french ? "Nous apportons vos produits…" : "Bringing your products with you…";
      await Promise.race([bringing, new Promise((done) => setTimeout(done, 25_000))]);
      status.textContent = "";
    }
    let opened;
    try {
      opened = await api("POST", "/press/open", { pressId: press.pressId, draftVersion: press.draftVersion, plan: TRIAL_PLAN, termsAccepted, termsVersion });
    } catch (failure) {
      // Sign-up is by invite and this email has none: the answers are already saved, so the person joins the waitlist
      // and starts from here when the invite comes (25 November 2026: this used to be a red error under the button).
      if (failure.status === 409) draftStatus("conflict");
      if (failure.status === 403 && failure.closed) return showInvite();
      throw failure;
    }
    press = opened.press;
    if (KEPT) doneKeeping(localStorage, sessionStorage);
    // Its country hasn't opened yet: nothing is made and the place is kept. A calm page says so, not an error.
    if (opened.shop?.status === "later") return showLater();
    // Nothing makes stores yet: no trial started, the answers are kept, and a calm page says so (3 December 2026).
    if (opened.shop?.status === "soon") return showSoon(opened.shop.message);
    making();
  });
});

/** The country isn't open yet: the place and the answers are kept, and the person can pick another country. */
function showLater() {
  // "the United Kingdom", "the Netherlands": a country's name as it reads inside a sentence.
  const inSentence = (code) => { if (french) return countryName(code); const name = COUNTRIES[code]?.name; return name && /^(United |Netherlands)/.test(name) ? `the ${name}` : name; };
  $("#later-country").textContent = inSentence(press.country) ?? word("your country");
  const open = (plans?.openCountries ?? []).map(inSentence).filter(Boolean);
  if (open.length) $("#later-open").textContent = open.length > 1 ? (french ? `${open.slice(0, -1).join(", ")} et ${open.at(-1)}` : `${open.slice(0, -1).join(", ")} and ${open.at(-1)}`) : open[0];
  for (const spot of document.querySelectorAll(".fd-email-again")) spot.textContent = signedInEmail();
  show("later");
}
$("#later-change").addEventListener("click", () => {
  show("start");
  startForm.country.focus();
});

/** Stores aren't being made yet: the answers are kept and the trial hasn't started. */
function showSoon(message) {
  if (message) $("#soon-words").textContent = message;
  for (const spot of document.querySelectorAll(".fd-email-again")) spot.textContent = signedInEmail();
  show("soon");
}

/** Sign-up is by invite and this email has none yet: it joins the waitlist with the starter it picked. */
async function showInvite() {
  for (const spot of document.querySelectorAll(".fd-email-again")) spot.textContent = signedInEmail();
  show("invite");
  try {
    const { joinWaitlist } = await import("./waitlist.js");
    await joinWaitlist({ email: signedInEmail(), starter: chosenStarter?.look ?? "" });
  } catch {
    // The press and its answers are saved on the platform either way; the invite list reads those too.
    $("#invite-note").textContent = word("Your answers are saved. We'll be in touch.");
  }
}
const signedInEmail = () => auth.currentUser?.email || email || press?.ownerEmail || word("your email");

// ── 4. Setting up your store: the shop maker's progress, until the way in is ready ──
const overlay = $("#making");
let following = 0;
let followRun = 0;

function drawMaking(view) {
  $("#making-rows").replaceChildren(...view.rows.map((row) => {
    const item = document.createElement("li");
    const tone = { done: "success", working: "info", waiting: "" }[row.state];
    const pill = Object.assign(document.createElement("span"), { className: "pill", textContent: ROW_WORDS[row.state] });
    if (tone) pill.dataset.tone = tone;
    item.append(Object.assign(document.createElement("span"), { textContent: row.label }), pill);
    return item;
  }));
  $("#making-bar").style.width = `${view.percent}%`;
  // "soon": nothing is being made yet, so no rows or bar that look like work, just what happens next and a way out.
  const soon = view.phase === "soon";
  $("#making-rows").hidden = soon;
  $("#making-bar").parentElement.hidden = soon;
  const go = $("#making-go");
  // Stalled in line: Try again is the one thing to do, so the disabled way in steps aside.
  go.hidden = soon || view.slow;
  $("#making-close").hidden = !soon;
  if (view.openUrl) { go.href = view.openUrl; go.removeAttribute("aria-disabled"); } else { go.removeAttribute("href"); go.setAttribute("aria-disabled", "true"); }
  const securing = view.phase === "securing";
  $("#making-title").textContent = view.phase === "ready"
    ? word("Your store is ready.")
    : soon
      ? word("Your store is saved.")
      : securing
        ? word("Securing your web address…")
        : view.phase === "stuck"
          ? word("Your store is taking a while")
          : word("Setting up your store…");
  $("#making-hint").textContent = view.phase === "ready" ? word("Your setup guide is waiting inside.")
    : french && view.phase !== "stuck" ? (soon || view.slow ? "Nous vous écrirons dès que votre boutique sera prête."
      : securing ? "Votre boutique est créée. Nous sécurisons son adresse Web."
        : view.phase === "queued" ? "Votre boutique est en attente. Vous recevrez un courriel pour y accéder."
          : "La création prend environ une minute. Vous recevrez aussi un courriel pour accéder au guide.")
    : soon || view.slow ? view.message
      : securing ? (view.message || word("Your store is built. We're securing its padlock now, and we'll email you the moment it opens."))
        : view.phase === "stuck" ? ""
          : view.phase === "queued" ? (view.message || "Your store is next in line. You can close this page: we'll email you the way in.")
            : "About a minute. You'll land in your store's setup guide. We'll email you the way in too.";
  const error = $("#making-error");
  // A real stop is an error; a store that is only slow in line or securing is told calmly in the hint above.
  error.textContent = view.phase === "stuck" && !view.slow ? view.message : "";
  error.hidden = !error.textContent;
  $("#making-retry").hidden = !view.canRetry;
  $("#making-retry").className = view.slow ? "primary" : "ghost";
}

/** Shows the overlay and follows the press's store until it is ready (or the person leaves). */
function making() {
  overlay.hidden = false;
  drawMaking(makingView(press));
  $("#making-title").focus();
  follow();
}

/** Looks at the store again and again (less often as time goes on, never while the tab is hidden) until it is ready. */
function follow() {
  clearTimeout(following);
  const run = ++followRun;
  let checks = 0;
  const check = async () => {
    // A newer follow (after Try again) replaces this one.
    if (run !== followRun) return;
    if (document.hidden) {
      document.addEventListener("visibilitychange", check, { once: true });
      return;
    }
    try {
      const { presses } = await api("GET", "/press");
      press = presses.find((p) => p.pressId === press.pressId) ?? press;
    } catch {
      // A missed check is tried again on the next tick.
    }
    const view = makingView(press);
    drawMaking(view);
    const wait = nextCheckMs(view, ++checks);
    if (wait !== null) following = setTimeout(check, wait);
  };
  following = setTimeout(check, 1000);
}
$("#making-retry").addEventListener("click", async () => {
  const retry = $("#making-retry");
  retry.disabled = true;
  retry.textContent = word("Trying again…");
  try {
    await api("POST", "/signup/retry", { shopId: press.shopId });
    // A fresh start: the slow-queue clock counts from this press, not the first one.
    press = { ...press, openedAt: new Date().toISOString() };
    drawMaking(makingView(press));
    follow();
  } catch (failure) {
    const error = $("#making-error");
    error.textContent = failure.message;
    error.hidden = false;
  } finally {
    retry.disabled = false;
    retry.textContent = word("Try again");
  }
});

$("#sign-out")?.addEventListener("click", async () => {
  await draftSync?.flush();
  draftSync?.stop();
  draftSync = null;
  await signOut(auth);
  press = null;
  show("email");
});

// Signed in (just now, or from an earlier visit): back to where the press left off. One press carries on; several get a
// short picker; a first visit makes the press's setup record.
// "Email me a sign-in code" on a shop's admin sign-in page comes here as ?open=<shop>: once signed in, the person goes
// straight into that shop's admin as themselves (sign-up plan move 3). The account page's switcher checks they are on
// its team; if they aren't, they land on their account page.
const OPEN_SHOP = /^[a-z][a-z0-9-]{2,62}$/.test(new URLSearchParams(location.search).get("open") ?? "") ? new URLSearchParams(location.search).get("open") : "";
if (OPEN_SHOP) $("#email-title").textContent = "Sign in to your shop";

async function arrive() {
  if (PREVIEW_SHOP) return carryOn({ pressId: "preview", shopId: PREVIEW_SHOP, status: "setup", pressName: PREVIEW_SHOP, country: "CA" });
  if (OPEN_SHOP) return goInside(OPEN_SHOP, ACCOUNT_PAGE);
  // "Start another shop" on the account page: a fresh press, once, then the address forgets the ask.
  if (new URLSearchParams(location.search).get("another") === "1") {
    const url = new URL(location.href);
    url.searchParams.delete("another");
    history.replaceState(null, "", url);
    return carryOn((await api("POST", "/press", { another: true })).press);
  }
  const { presses } = await api("GET", "/press");
  if (presses.length > 1) return pick(presses);
  if (presses.length === 1) return carryOn(presses[0]);
  return carryOn((await api("POST", "/press", {})).press);
}

// Into the store's admin already signed in, as the person who just signed in here (sign-up plan move 3: one sign-in).
// The account page's switcher makes the way in (accounts/shopSignIn.js); when it can't, the plain admin address.
async function goInside(shopId, fallback) {
  const { url } = await resolveStoreEntry({
    shopId, openUrl: fallback || ACCOUNT_PAGE,
    switchFn: (id) => api("POST", "/accounts/switch", { shopId: id }),
  });
  location.assign(url);
}

// "Go to my store" goes in signed in too; the link's own address stays for a new tab or a press that fails.
$("#making-go").addEventListener("click", (event) => {
  const href = event.currentTarget.getAttribute("href");
  if (!href || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  goInside(press?.shopId, href);
});

function carryOn(chosen) {
  press = chosen;
  // An open store is run from its admin; one being made shows how far it has got.
  if (press.status === "open") {
    goInside(press.shopId, press.openUrl);
    return;
  }
  if (press.status === "opening") {
    fillAnswers();
    show("start", { focus: false });
    making();
    return;
  }
  if (press.status !== "setup") {
    location.assign(ACCOUNT_PAGE);
    return;
  }
  bringing ??= KEPT && !PREVIEW_SHOP ? bringProducts({ look: KEPT, press, api }) : null;
  const reviewing = compareAnswers(press);
  if (!reviewing) fillAnswers();
  show("start", { focus: signedInHere });
  if (reviewing) $("#draft-heading").focus();
}

function pick(presses) {
  $("#pick-list").replaceChildren(...presses.map((p) => {
    const button = Object.assign(document.createElement("button"), { type: "button", className: "choice" });
    button.append(Object.assign(document.createElement("strong"), { textContent: p.pressName || "Brand not named yet" }),
      Object.assign(document.createElement("span"), { textContent: STATUS_WORDS[p.status] ?? "" }));
    button.addEventListener("click", () => { signedInHere = true; carryOn(p); });
    return button;
  }));
  show("pick", { focus: signedInHere });
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    if (!press) show("email", { focus: false });
    return;
  }
  try {
    await arrive();
  } catch (failure) {
    show("email");
    status.textContent = failure.message;
  }
});
