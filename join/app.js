// Sign-up (the new path to creating a shop, approved 23 December 2026): sign in, what you sell, its name, and the shop is
// made with a free trial of everything. One question on a screen; the shop's own Home beside it (home.js). New and returning
// owners come in the same way. Plain browser JavaScript with no framework (docs/decisions.md); Firebase's own browser
// library is loaded from Google for sign-in only. Every check here, the server makes again (signup/frontDoor.js).
import { API_BASE, FIREBASE_SDK, PLATFORM_FIREBASE, SETUP_ADMIN_URL } from "../signup/config.js";
import { COUNTRIES, UNNAMED_SHOP, countryFromTimeZone, isEmail, isServiceSells, shopZoneChoices } from "../signup/form.js";
import { KINDS, SECOND, anyBooked, answersFor, kindText, kindsOf } from "../signup/kinds.js";
import { MAKING_ROWS, makingView, nextCheckMs, ROW_WORDS, SLOW_WORDS } from "../signup/making.js";
import { clearOnboardingDraft, loadOnboardingDraft, normalizeCodeInput, resolveStoreEntry, shouldFallbackFromPopup, syncSetupDraft } from "../signup/signInAssist.js";
import { takeHandOff } from "../waitlist/frontPage.js";
import { MAX_FILE_BYTES, MAX_ROWS, keepFile, parseCsv, productsIn, withoutProducts } from "./bring.js";
import { drawHome } from "./home.js";
import { drawFront, drawNewMaking, siteOf, turnOn } from "./start.js";
import { drawInvited, forgetInvite, invitedFrom, inviteWords } from "./invite.js";
import { bringProducts, doneKeeping, drawKept, keptShop } from "./keep.js";
import { campaignIn, countVisit } from "../waitlist/visit.js";
import { frenchWords, localizeJoin } from "./language.js";

const query = new URLSearchParams(location.search);
const french = localizeJoin(document, new URL(location.href), navigator.language);
/** The page's words in French, or as they are. */
const word = (key) => (french && Object.hasOwn(frenchWords, key) ? frenchWords[key] : key);
/** A sentence with something in it, in both languages. */
const say = (en, fr) => (french ? fr : en);
const countryNames = french ? new Intl.DisplayNames(["fr-CA"], { type: "region" }) : null;
const countryName = (code) => (french && /^[A-Z]{2}$/.test(code) ? countryNames.of(code) : COUNTRIES[code]?.name);
/** "the United Kingdom", "the Netherlands": a country's name as it reads inside a sentence. */
const inSentence = (code) => { const name = countryName(code); return !french && name && /^(United |Netherlands)/.test(name) ? `the ${name}` : name; };

const { initializeApp } = await import(`${FIREBASE_SDK}/firebase-app.js`);
const { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithEmailLink, signOut } = await import(`${FIREBASE_SDK}/firebase-auth.js`);
const auth = getAuth(initializeApp(PLATFORM_FIREBASE));
const $ = (selector) => document.querySelector(selector);
const main = $("#main"), status = $("#status");

const ACCOUNT_PAGE = "../account/";
// Every new shop starts with the whole trial; the plan is picked later, in the shop's Billing.
const TRIAL_PLAN = "both";
const STATUS_WORDS = { setup: word("Not started"), opening: word("Being set up"), open: word("Open"), expired: word("Setup ran out") };
/** The progress line: which of the three steps each screen is on. */
const STEP_OF = { in: 1, code: 1, pick: 1, closed: 1, saved: 1, ask: 2, bring: 2, found: 2, name: 3, making: 3, later: 3, soon: 3 };

let email = "";
let press = null;
// Whether the person signed in on this visit. Coming back already signed in, the page doesn't move focus on its own.
let signedInHere = false;
let plans = null;
/** The new way to start a shop (start.js): on once the control room gives it to every shop; `&start=new` shows it on a preview. */
let fresh = false;
/** The website this shop starts with there, once the ones on offer are known: { id, name, style }. */
let offeredSites = [];
// The answers so far. Consent stays on this page and is never saved with them.
const answers = { kinds: [], other: "", name: "", country: "" };
let bookedOpen = false;
/** What comes along from an old shop, in words for the name step. */
let coming = "";

// "Keep this shop" (keep.js): the shop they saw on see-your-shop/ before signing up, or null.
const KEPT = (() => { try { return keptShop(location.search, localStorage, sessionStorage); } catch { return null; } })();
const kept = KEPT && drawKept(document, KEPT, french);
/** Their products being read and kept while they answer; the shop waits for it a little before it is made. */
let bringing = null;

// A website picked on a sample shop ("Use this starter", ?starter=&style=&name=): kept for the tab, saved with the answers
// as `look` and `lookStyle`, so the new shop's Choose your website opens on it. Only id-shaped values are kept.
const WEBSITE = (() => {
  const id = (v) => (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v ?? "") && v.length <= 40 ? v : "");
  if (KEPT?.starter) return { look: KEPT.starter, lookStyle: KEPT.style, name: KEPT.starterName };
  let was = null;
  try { was = JSON.parse(sessionStorage.getItem("colophon-starter") || "null"); } catch { was = null; }
  const from = id(query.get("starter")) ? { look: query.get("starter"), lookStyle: query.get("style"), name: query.get("name") } : was;
  if (!id(from?.look)) return null;
  const picked = { look: from.look, lookStyle: id(from.lookStyle), name: String(from.name ?? "").slice(0, 60) };
  try { sessionStorage.setItem("colophon-starter", JSON.stringify(picked)); } catch { /* still used on this page */ }
  return picked;
})();

// Opened from a shop's invite link (invite.js): who it is, once the platform has said, and `null` when it isn't a shop.
const FROM = (() => { try { return invitedFrom(location.search, localStorage); } catch { return invitedFrom(location.search, null); } })();
const CAME_BY = countVisit();
const CAMPAIGN = campaignIn(location.search);
let invite;
const inviteChange = () => (FROM && invite !== null ? { from: FROM } : {});
const inviteRead = FROM ? api("GET", `/invite?from=${encodeURIComponent(FROM)}`).then((answer) => {
  invite = answer.invite;
  if (!invite) return;
  drawInvited(document, invite.name, french);
  drawSignIn();
}).catch(() => { /* sign-up goes on; the invite is still saved with the answers */ }) : Promise.resolve();
/** The website that fits their answers, for the new start: never over one they picked themselves. */
const fittingSite = () => (fresh && !WEBSITE && !press?.design && !pickedBefore() ? siteOf(answers.kinds, offeredSites) : null);
/** A website saved with their answers that isn't the one we would have given them: they picked it, maybe on another device. */
const pickedBefore = () => Boolean(press?.look) && press.look !== siteOf(kindsOf(press), offeredSites)?.id && offeredSites.length > 0;
/** The website the new shop will have, to show while it is made. */
const comingSite = () => {
  if (WEBSITE) return { id: WEBSITE.look, style: WEBSITE.lookStyle || "", name: WEBSITE.name ?? "" };
  if (press?.design) return null;
  const site = offeredSites.find((s) => s.id === press?.look);
  return site ? { id: site.id, name: site.name, style: press.lookStyle || site.styles?.[0]?.id || "" } : fittingSite();
};
const websiteChange = () => {
  if (WEBSITE && !press?.design) return { look: WEBSITE.look, lookStyle: WEBSITE.lookStyle || "" };
  const site = fittingSite();
  return site ? { look: site.id, lookStyle: site.style } : {};
};

// Test-shop preview (?preview=<testShopId>): walks the screens without calling sign-up or making a shop.
const PREVIEW_SHOP = /^[a-z0-9-]+$/.test(query.get("preview") ?? "") ? query.get("preview") : null;
if (PREVIEW_SHOP) status.textContent = `Test shop preview (${PREVIEW_SHOP}): no new shop or charge will be created.`;
// "Email me a sign-in code" on a shop's admin sign-in page comes here as ?open=<shop>: once signed in, they go straight in.
const OPEN_SHOP = /^[a-z][a-z0-9-]{2,62}$/.test(query.get("open") ?? "") ? query.get("open") : "";

// ── The page ──

function show(view, { focus = true } = {}) {
  for (const section of document.querySelectorAll("main section[id^='view-']")) section.hidden = section.id !== `view-${view}`;
  main.dataset.at = view;
  const at = STEP_OF[view];
  $("#steps").setAttribute("aria-label", say(`Step ${at} of 3`, `Étape ${at} sur 3`));
  $("#steps").querySelectorAll("i").forEach((bar, i) => bar.toggleAttribute("data-on", i < at));
  $("#to-sign-in").hidden = !["in", "closed", "saved"].includes(view) || Boolean(auth.currentUser);
  $("#sign-out").hidden = !auth.currentUser;
  if (!PREVIEW_SHOP) status.textContent = "";
  for (const spot of document.querySelectorAll(".my-email")) spot.textContent = signedInEmail();
  drawBeside();
  if (!focus) return;
  window.scrollTo(0, 0);
  // A question with one box is typed into at once; everywhere else the heading is read first.
  ($(`#view-${view} [data-focus]`) ?? $(`#view-${view} h1`)).focus({ preventScroll: true });
}
function drawBeside() {
  if (fresh) return drawFront(document, { at: main.dataset.at, name: answers.name.trim(), booked: anyBooked(answers.kinds), things: !anyBooked(answers.kinds) || answersFor(answers.kinds).sellsProducts });
  const picks = answers.kinds, booked = anyBooked(picks);
  const change = answersFor(picks);
  drawHome($("#home"), { name: answers.name.trim(), booked, things: !booked || change.sellsProducts, productsFirst: change.leadSide === "products" },
    { making: main.dataset.at === "making", website: press?.design ? null : WEBSITE });
}
for (const back of document.querySelectorAll("[data-to]")) back.addEventListener("click", () => show(back.dataset.to));

async function api(method, path, body) {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  const unreachable = word("We couldn't reach Colophon. Check your connection and try again.");
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch { throw new Error(unreachable); }
  const answer = await response.json().catch(() => ({ ok: false, message: unreachable }));
  if (!response.ok || answer.ok === false) throw Object.assign(new Error(word(answer.message) || word("Something went wrong. Try again.")), { status: response.status, closed: answer.closed === true });
  return answer;
}

function fail(line, message, field) {
  line.textContent = message;
  line.hidden = false;
  field?.setAttribute("aria-invalid", "true");
  field?.focus();
}
/** Runs `work` with the screen's buttons off and `button` saying what is happening; a failure shows in `line`. */
async function busy(view, line, work, { button, words } = {}) {
  const section = $(`#view-${view}`);
  const was = [...section.querySelectorAll("button, .btn input")].map((b) => [b, b.disabled]);
  const label = button?.textContent;
  for (const [b] of was) b.disabled = true;
  if (button && words) { button.textContent = words; button.setAttribute("aria-busy", "true"); }
  line.hidden = true;
  section.querySelectorAll("[aria-invalid]").forEach((f) => f.removeAttribute("aria-invalid"));
  try { await work(); } catch (failure) { fail(line, failure.message); } finally {
    for (const [b, off] of was) b.disabled = off;
    if (button && words) { button.textContent = label; button.removeAttribute("aria-busy"); }
  }
}
const signedInEmail = () => auth.currentUser?.email || email || press?.ownerEmail || word("your email");

// ── The small print: the terms and the country. On the first screen, or by the name for someone already signed in. ──

const agree = $("#agree"), country = $("#country");
/** Signing in to a shop they already have: nothing to agree to yet. */
let signInOnly = Boolean(OPEN_SHOP);
const inAgreed = () => signInOnly || agree.checked;
country.replaceChildren(new Option(word("Choose a country"), ""), ...Object.keys(COUNTRIES).map((code) => new Option(countryName(code), code)));
function setCountry(code) {
  answers.country = Object.hasOwn(COUNTRIES, code ?? "") ? code : "";
  country.value = answers.country;
  if (!answers.country) openCountry();
  drawCountry();
}
function openCountry() { $("#country-line").hidden = true; $("#country-field").hidden = false; }
function drawCountry() {
  const code = answers.country, open = plans?.openCountries, note = $("#country-note");
  const money = { CAD: say("Canadian dollars", "dollars canadiens"), USD: say("US dollars", "dollars américains"), GBP: say("British pounds", "livres sterling"), EUR: "euros", AUD: say("Australian dollars", "dollars australiens"), NZD: say("New Zealand dollars", "dollars néo-zélandais") }[COUNTRIES[code]?.currency] ?? COUNTRIES[code]?.currency;
  if (code) $("#country-words").textContent = say(`In ${inSentence(code)}, selling in ${money}`, `${countryName(code)}, ventes en ${money}`);
  const waiting = code && Array.isArray(open) && !open.includes(code);
  note.hidden = !waiting;
  if (waiting) note.textContent = say(`Colophon isn't open in ${inSentence(code)} yet. We'll save your place and email you when it is.`, "Colophon n’est pas encore offert dans ce pays. Nous garderons votre place et vous écrirons dès l’ouverture.");
}
$("#country-change").addEventListener("click", () => { openCountry(); country.focus(); });
country.addEventListener("change", () => { $("#country-error").hidden = true; answers.country = country.value; drawCountry(); if (invite) drawSignIn(); remember(); });
agree.addEventListener("change", () => { if (agree.checked) $("#agree-error").hidden = true; });
/** The first screen asks for the small print only when it is there: the new start asks beside the shop's name. */
const signInSettled = () => fresh || printSettled();
/** True when the small print is settled; else says what is missing. */
function printSettled() {
  $("#agree-error").hidden = inAgreed();
  $("#country-error").hidden = signInOnly || Boolean(answers.country);
  if (!inAgreed()) { agree.focus(); return false; }
  if (!signInOnly && !answers.country) { openCountry(); country.focus(); return false; }
  return true;
}
/** Shown on the name step for anyone who hasn't agreed on this page. */
function placeFinePrint() {
  if (fresh) return;
  const settled = agree.checked && answers.country;
  $(settled || !auth.currentUser ? "#fine-in" : "#fine-name").append($("#fine"));
}
setCountry(countryFromTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone));

// ── 1. Google, or an email and its code ──

const browserAdvice = shouldFallbackFromPopup("", navigator.userAgent);
if (browserAdvice.fallback) {
  $("#browser-note").textContent = say(`${browserAdvice.message} You can also open this page in your usual browser.`, "Si la fenêtre de connexion ne s’ouvre pas, utilisez votre courriel ou votre navigateur habituel.");
  $("#browser-note").hidden = false;
}
const emailForm = $("#email-form"), codeForm = $("#code-form");
function drawSignIn() {
  $("#fine").hidden = signInOnly && !fresh;
  $("#in-again").hidden = signInOnly;
  $("#invite-note").hidden = !invite || signInOnly;
  for (const pill of document.querySelectorAll(".invited")) pill.hidden = signInOnly;
  $("#to-sign-in").textContent = signInOnly ? word("Start a shop") : word("Sign in");
  if (kept && !signInOnly) return;
  $("#in-title").textContent = signInOnly ? word("Sign in to your shop") : word("Start your shop");
  const days = Number.isInteger(plans?.trialDays) ? plans.trialDays : 14;
  $("#in-sub").textContent = signInOnly ? word("Use the email you signed up with.")
    : plans?.openingAvailable === false ? word("Save your answers now. Your free trial starts when your shop is made.")
      : invite ? inviteWords({ offer: invite.offer, days, feeCents: plans?.fees?.[feeMoney()]?.feeCents ?? 0, currency: feeMoney(), french })
        : say(`Free for ${days} days. No card needed.`, `Gratuit pendant ${days} jours. Aucune carte requise.`);
}
const feeMoney = () => (answers.country === "US" ? "USD" : "CAD");
$("#to-sign-in").addEventListener("click", () => {
  signInOnly = main.dataset.at !== "in" || !signInOnly;
  $("#agree-error").hidden = true;
  drawSignIn();
  show(!signInOnly && plans?.signupOpen === false ? "closed" : "in");
});

$("#google").addEventListener("click", async () => {
  if (!signInSettled()) return;
  try {
    signedInHere = true;
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    if (error?.code === "auth/popup-closed-by-user") return;
    const blocked = error?.code === "auth/popup-blocked" || error?.code === "auth/operation-not-supported-in-this-environment";
    fail($("#email-error"), word(blocked ? "Your browser blocked the Google window. Type your email to get a code instead." : "Google sign-in didn't finish. Try again, or use your email."));
    if (blocked) emailForm.email.focus();
  }
});

// The email typed on the front page (waitlist/frontPage.js) is filled in.
{
  let storage = null;
  try { storage = sessionStorage; } catch { /* blocked: the box starts empty */ }
  const handed = takeHandOff(storage);
  if (handed) emailForm.email.value = $("#closed-form").email.value = handed;
}

// After a code is sent, "Send a new code" waits half a minute: the first email is usually on its way, and each send counts
// toward the five an hour.
const RESEND_WAIT_SECONDS = 30;
let resendTimer = 0;
function holdResend() {
  const again = $("#code-again"), wait = $("#code-wait");
  let left = RESEND_WAIT_SECONDS;
  clearInterval(resendTimer);
  const tick = () => {
    again.hidden = left > 0;
    wait.hidden = left <= 0;
    wait.textContent = say(`You can ask for a new code in ${left}s`, `Vous pourrez demander un nouveau code dans ${left} s`);
    if (left-- <= 0) clearInterval(resendTimer);
  };
  tick();
  resendTimer = setInterval(tick, 1000);
}
async function sendCode() {
  await api("POST", "/code/send", { email, ...(french ? { language: "fr" } : {}) });
  $("#code-email").textContent = email;
  codeForm.code.value = "";
  holdResend();
}
emailForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const typed = emailForm.email.value.trim();
  if (!isEmail(typed)) return fail($("#email-error"), word("Enter your email address."), emailForm.email);
  if (!signInSettled()) return undefined;
  return busy("in", $("#email-error"), async () => {
    email = typed.toLowerCase();
    await sendCode();
    show("code");
  }, { button: emailForm.querySelector("[type=submit]"), words: word("Sending…") });
});
codeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const { digits: code, valid } = normalizeCodeInput(codeForm.code.value);
  if (!valid) return fail($("#code-error"), word("Enter the six numbers from the email."), codeForm.code);
  return busy("code", $("#code-error"), async () => {
    try {
      const { link } = await api("POST", "/code/check", { email, code });
      signedInHere = true;
      // The link is a one-time Firebase sign-in for this address; signing in with it here is the same as opening it.
      await signInWithEmailLink(auth, email, link);
    } catch (failure) { codeForm.code.setAttribute("aria-invalid", "true"); throw failure; }
  }, { button: codeForm.querySelector("[type=submit]"), words: word("Checking…") });
});
// Six numbers typed or pasted: carry on without a click.
codeForm.code.addEventListener("input", () => { if (normalizeCodeInput(codeForm.code.value).valid) codeForm.requestSubmit(); });
$("#code-again").addEventListener("click", () => busy("code", $("#code-error"), async () => {
  await sendCode();
  status.textContent = say(`We sent a new code to ${email}.`, `Nouveau code envoyé à ${email}.`);
}));
$("#code-other").addEventListener("click", () => { show("in"); emailForm.email.select(); });

// New shops open in small groups: the email joins the list, with the website they picked.
const joinList = async (address) => (await import("./waitlist.js")).joinWaitlist({ email: address, starter: WEBSITE?.look ?? "", go: CAMPAIGN });
$("#closed-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const field = event.target.email, typed = field.value.trim();
  if (!isEmail(typed)) return fail($("#closed-error"), word("Enter your email address."), field);
  return busy("closed", $("#closed-error"), async () => { await joinList(typed); show("saved"); }, { button: event.target.querySelector("[type=submit]"), words: word("Saving…") });
});
$("#closed-invite").addEventListener("click", () => { emailForm.email.value ||= $("#closed-form").email.value; show("in"); });

/** The page turns into the new start; the websites on offer are read then, and only then. */
function startFresh() {
  if (fresh) return;
  fresh = true;
  turnOn(document);
  $("#fine").hidden = false;
  api("GET", "/starters/gallery").then((answer) => { offeredSites = answer.starters ?? []; remember(); }).catch(() => { /* the shop picks the fitting one itself */ });
}
// Looking at it before it is on, in a preview that makes no shop.
if (PREVIEW_SHOP && query.get("start") === "new") startFresh();
const plansRead = api("GET", `/plans${CAMPAIGN ? `?go=${CAMPAIGN}` : ""}`).then((answer) => {
  plans = answer;
  if (plans.newStart === true) startFresh();
  kept?.words({ trialDays: Number.isInteger(plans.trialDays) ? plans.trialDays : 14, opening: plans.openingAvailable !== false });
  if (Array.isArray(plans.openCountries)) for (const option of country.options) {
    if (option.value && !plans.openCountries.includes(option.value)) option.textContent = say(`${countryName(option.value)} (opening later)`, `${countryName(option.value)} (à venir)`);
  }
  $("#name-go").textContent = canOpen() ? word(fresh ? "Make my shop" : "Go to my shop") : word("Save my answers");
  drawSignIn();
  drawCountry();
  drawKinds();
}, () => {});
const canOpen = () => plans?.openingAvailable !== false && press?.openingAvailable !== false;

// ── 2. What do you sell? ──

const PATHS = {
  clothing: "M8 4l4 2 4-2 5 4-3 3v9H6v-9L3 8z", home: "M5 8h11v8a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2.500 2.500 0 0 1 0 5h-2",
  food: "M5 11a3.500 3.500 0 0 1 3-6h8a3.500 3.500 0 0 1 3 6v9H5zM10 9v3M14 9v3", furniture: "M7 3v10h10V3M7 13v8M17 13v8M7 8h10",
  books: "M3 5h6a3 3 0 0 1 3 3v12a3 3 0 0 0-3-2H3zM21 5h-6a3 3 0 0 0-3 3v12a3 3 0 0 1 3-2h6z",
  beauty: "M8.500 7a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM8.500 17a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM8 8.500L20 17M8 15.500L20 7",
  classes: "M12 5l10 4-10 4L2 9zM6 11v5c3.500 2.700 8.500 2.700 12 0v-5", other: "M12 5v14M5 12h14",
};
/** The tile a pick sits on, and what a pressed tile saves. */
const tileOf = (id) => SECOND[id]?.tile ?? id;
const onTile = (tile) => answers.kinds.find((id) => tileOf(id) === tile);
const tiles = $("#kinds");
tiles.replaceChildren(...KINDS.map((k) => {
  const tile = Object.assign(document.createElement("button"), { type: "button", className: "tile" });
  tile.dataset.kind = k.id;
  tile.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[k.id]}"/></svg>`;
  tile.append(Object.assign(document.createElement("span"), { textContent: word(k.label) }));
  tile.addEventListener("click", () => {
    const was = onTile(k.id);
    setKinds(was ? answers.kinds.filter((id) => id !== was) : [...answers.kinds, k.id]);
    if (k.id === "other" && !was) $("#other").focus();
  });
  return tile;
}));
function setKinds(ids) {
  answers.kinds = ids;
  drawKinds();
  remember();
}
function drawKinds() {
  // What people book shows only while the control room has "Services shops can sign up" on, or for an answer already given.
  bookedOpen = plans?.servicesOpen === true || isServiceSells(press?.sells);
  if (plans && !bookedOpen) answers.kinds = answers.kinds.filter((id) => !anyBooked([id]));
  for (const tile of tiles.children) {
    tile.hidden = Boolean(KINDS.find((k) => k.id === tile.dataset.kind).service) && !bookedOpen;
    tile.setAttribute("aria-pressed", String(Boolean(onTile(tile.dataset.kind))));
  }
  $("#books-line").hidden = !onTile("books");
  $("#books-tick").checked = answers.kinds.includes("books");
  $("#other-line").hidden = !onTile("other");
  $("#booked-line").hidden = !bookedOpen;
  $("#booked-tick").checked = answers.kinds.includes("booked");
  if ($("#other").value.trim() !== answers.other.trim()) $("#other").value = answers.other;
  $("#ask-go").disabled = !answers.kinds.length;
  drawBeside();
}
const swap = (from, to) => setKinds(answers.kinds.map((id) => (id === from ? to : id)));
$("#books-tick").addEventListener("change", (e) => (e.target.checked ? swap("prints", "books") : swap("books", "prints")));
$("#booked-tick").addEventListener("change", (e) => (e.target.checked ? swap("other", "booked") : swap("booked", "other")));
$("#other").addEventListener("input", (e) => { answers.other = e.target.value; remember(); });
$("#ask-form").addEventListener("submit", (event) => { event.preventDefault(); if (answers.kinds.length) toName(); });
$("#ask-skip").addEventListener("click", () => { setKinds([]); toName(); });
for (const id of ["#to-bring", "#to-bring-new"]) $(id).addEventListener("click", () => show("bring"));

// ── Bringing an old shop's products ──

const WAYS = {
  file: [word("A CSV file with your products in it, up to 5 MB."), true],
  market: [word("Marketplaces don't let other sites read your shop. Download your listings file there and choose it here."), true],
  other: [word("Carry on for now. Inside your shop you can add products one at a time, paste a list or bring a file."), false],
};
let way = "", found = null;
function pickWay(id) {
  way = way === id ? "" : id;
  for (const pill of document.querySelectorAll("[data-way]")) pill.setAttribute("aria-pressed", String(pill.dataset.way === way));
  $("#way").hidden = !way;
  $("#bring-error").hidden = true;
  if (way) { $("#way-words").textContent = WAYS[way][0]; $("#way-file").hidden = !WAYS[way][1]; }
  $("#bring-go").textContent = way ? word("Continue") : word("Find my products");
  $("#bring-go").hidden = way === "file" || way === "market";
}
for (const pill of document.querySelectorAll("[data-way]")) pill.addEventListener("click", () => pickWay(pill.dataset.way));
$("#old").addEventListener("input", () => { if (way) pickWay(way); });
$("#bring-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (way) return toName();
  const address = $("#old").value.trim();
  if (!address) return fail($("#bring-error"), word("Type your shop's web address, like yourshop.com."), $("#old"));
  return busy("bring", $("#bring-error"), async () => {
    const read = await api("POST", "/press/old-shop", { pressId: press.pressId, address });
    await showFound({ name: `${read.host} products.csv`, csv: read.csv, rows: read.products });
  }, { button: $("#bring-go"), words: word("Looking…") });
});
$("#file").addEventListener("change", (event) => {
  const [file] = event.target.files;
  event.target.value = "";
  if (!file) return undefined;
  if (!/\.csv$/i.test(file.name)) return fail($("#bring-error"), word("Choose a CSV file. In a spreadsheet, use Save as or Download, then CSV."));
  if (file.size > MAX_FILE_BYTES) return fail($("#bring-error"), word("That file is over 5 MB. Bring it in from inside your shop, in smaller files."));
  return busy("bring", $("#bring-error"), async () => {
    const csv = await file.text(), rows = parseCsv(csv).length - 1;
    if (rows < 1) throw new Error(word("There are no products in that file. Choose another one."));
    if (rows > MAX_ROWS) throw new Error(word("That file has over 2,000 lines. Bring it in from inside your shop, in smaller files."));
    await showFound({ name: file.name, csv, rows });
  }, { button: $("#way-file span"), words: word("Reading…") });
});
/** The products to choose from; a file laid out another way comes along whole. */
async function showFound(read) {
  const products = productsIn(read.csv);
  if (!products) return bringAll({ ...read, left: new Set() });
  found = { ...read, products };
  const n = products.length;
  $("#found-title").textContent = say(n === 1 ? "1 product found" : `${n.toLocaleString("en")} products found`, n === 1 ? "1 produit trouvé" : `${n.toLocaleString("fr-CA")} produits trouvés`);
  const price = new Intl.NumberFormat(french ? "fr-CA" : "en", { style: "currency", currency: COUNTRIES[answers.country]?.currency ?? "CAD", currencyDisplay: "narrowSymbol" });
  $("#found-list").replaceChildren(...products.map((p) => {
    const row = document.createElement("label");
    const picture = p.photo ? Object.assign(document.createElement("img"), { alt: "", loading: "lazy", decoding: "async", referrerPolicy: "no-referrer", src: p.photo }) : document.createElement("i");
    picture.addEventListener("error", () => picture.replaceWith(document.createElement("i")), { once: true });
    row.append(Object.assign(document.createElement("input"), { type: "checkbox", checked: true, value: p.handle }), picture,
      Object.assign(document.createElement("b"), { textContent: p.title }), Object.assign(document.createElement("span"), { textContent: p.price === null ? "" : price.format(p.price) }));
    return row;
  }));
  drawFoundGo();
  show("found");
}
/** "Bring these 42": the button says how many are ticked on the new start. */
function drawFoundGo() {
  const n = document.querySelectorAll("#found-list input:checked").length;
  $("#found-go").disabled = !n;
  if (fresh) $("#found-go").textContent = n ? say(`Bring these ${n.toLocaleString("en")}`, `Apporter ces ${n.toLocaleString("fr-CA")} produits`) : word("Bring these");
}
$("#found-list").addEventListener("change", drawFoundGo);
$("#found-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const left = new Set([...document.querySelectorAll("#found-list input:not(:checked)")].map((i) => i.value));
  return busy("found", $("#found-error"), () => bringAll({ ...found, left }), { button: $("#found-go"), words: word("Bringing them…") });
});
async function bringAll({ name, csv, rows, products = null, left }) {
  const count = products ? products.length - left.size : rows;
  // Kept now, so nothing is lost if they stop here.
  if (!PREVIEW_SHOP) await keepFile({ name, csv: withoutProducts(csv, left), rows: count, press, api, failed: word("Your products couldn't be sent. Try again.") });
  bringing = null;
  coming = products ? say(count === 1 ? "1 product is coming with you." : `${count.toLocaleString("en")} products are coming with you.`, count === 1 ? "1 produit vous suit." : `${count.toLocaleString("fr-CA")} produits vous suivent.`)
    : say(`${name} is coming with you.`, `${name} vous suit.`);
  // The question they left from still waits for its answer, and now says what comes along.
  if (fresh && !answers.kinds.length) { drawComing(); return show("ask"); }
  toName();
}

/** The new start's row for an old shop says what already comes along. */
function drawComing() {
  if (!coming) return;
  $("#bring-new-title").textContent = coming.replace(/\.$/, "");
  $("#bring-new-note").textContent = word("Change what comes over");
}

// ── 3. Its name ──

const nameForm = $("#name-form");
function toName() {
  placeFinePrint();
  $("#coming").textContent = coming;
  $("#coming").hidden = !coming;
  drawComing();
  show("name");
}
nameForm.pressName.addEventListener("input", () => {
  answers.name = nameForm.pressName.value;
  $("#name-go").disabled = !answers.name.trim();
  drawBeside();
  remember();
});
nameForm.addEventListener("submit", (event) => { event.preventDefault(); if (answers.name.trim()) finish(answers.name.trim()); });
$("#name-later").addEventListener("click", () => finish(french ? UNNAMED_SHOP.fr : UNNAMED_SHOP.en));

/** Saves the answers, then has the shop made. */
function finish(name) {
  if (!printSettled()) return undefined;
  if (PREVIEW_SHOP) return previewMaking();
  return busy("name", $("#name-error"), async () => {
    const zone = shopZoneChoices(answers.country, press.timeZone, Intl.DateTimeFormat().resolvedOptions().timeZone).value;
    const change = {
      plan: TRIAL_PLAN, ...websiteChange(), ...inviteChange(), pressName: name, country: answers.country, language: press.language || (french ? "fr" : ""),
      timeZone: zone, ...answersFor(answers.kinds, answers.other, { withServices: bookedOpen }),
    };
    const save = async () => api("POST", "/press/setup", { pressId: press.pressId, draftVersion: await draftSync?.prepare(), ...change });
    let saved;
    try { saved = await save(); } catch (failure) {
      if (failure.status !== 409) throw failure;
      // Another device saved in between: the answers on this screen are the newest, so they are saved over it.
      await readAgain();
      if (press.status !== "setup") return carryOn(press);
      saved = await save();
    }
    press = saved.press;
    beginDraft();
    clearOnboardingDraft(draftStore);
    // A slow old shop doesn't hold up the new one for long: its products can be brought in from inside.
    if (bringing) await Promise.race([bringing, new Promise((done) => setTimeout(done, 25_000))]);
    let opened;
    try {
      opened = await api("POST", "/press/open", { pressId: press.pressId, draftVersion: press.draftVersion, plan: TRIAL_PLAN, termsAccepted: agree.checked, termsVersion: plans?.termsVersion ?? "" });
    } catch (failure) {
      // Sign-up is by invite and this email has none: the answers are kept, and it joins the list.
      if (failure.status === 403 && failure.closed) return waitTheirTurn();
      throw failure;
    }
    press = opened.press;
    if (KEPT) doneKeeping(localStorage, sessionStorage);
    if (FROM) forgetInvite(localStorage);
    if (opened.shop?.status === "later") return showLater();
    if (opened.shop?.status === "soon") return showSoon();
    return making();
  }, { button: $("#name-go"), words: word("One moment…") });
}
async function waitTheirTurn() {
  $("#saved-words").textContent = word("Your answers are saved too. We'll email you when it's your turn.");
  show("saved");
  // The answers are on the platform either way; the invite list reads those too.
  try { await joinList(signedInEmail()); } catch { /* still saved */ }
}
function showLater() {
  $("#later-country").textContent = inSentence(press.country) ?? word("your country");
  const open = (plans?.openCountries ?? []).map(inSentence).filter(Boolean);
  if (open.length) $("#later-open").textContent = open.length > 1 ? `${open.slice(0, -1).join(", ")} ${say("and", "et")} ${open.at(-1)}` : open[0];
  show("later");
}
$("#later-change").addEventListener("click", () => { $("#fine-name").append($("#fine")); show("name"); openCountry(); country.focus(); });
function showSoon() {
  const setup = $("#soon-setup");
  setup.hidden = !SETUP_ADMIN_URL;
  if (SETUP_ADMIN_URL) setup.href = `${SETUP_ADMIN_URL}?press=${encodeURIComponent(press.pressId)}`;
  show("soon");
}

// ── The answers follow the person between devices ──

let draftStore, draftSync;
try { draftStore = window.sessionStorage; } catch { /* private browsing */ }
const draft = () => ({
  pressName: answers.name.slice(0, 120), country: answers.country, kinds: kindText(answers.kinds), otherSells: answers.other.slice(0, 80), ...websiteChange(),
});
function beginDraft() {
  draftSync?.stop();
  draftSync = press?.status === "setup" && !PREVIEW_SHOP ? syncSetupDraft({
    pressId: press.pressId, version: press.draftVersion, storage: draftStore, send: (body) => api("POST", "/press/draft", body),
    // Another device saved in between: the last one typed on wins, so this one is saved again on top.
    notify: (state) => { if (state === "conflict") readAgain().then(remember, () => {}); },
  }) : null;
}
function remember() { if (press?.status === "setup") draftSync?.edit(draft()); }
async function readAgain() {
  const { presses } = await api("GET", "/press");
  press = presses.find((p) => p.pressId === press.pressId) ?? press;
  beginDraft();
}
document.addEventListener("visibilitychange", () => { if (document.hidden) draftSync?.flush(); });

/** Fills the screens with what was saved: this tab's unsent answers, another device's, or the finished ones. */
function fillAnswers() {
  beginDraft();
  const local = loadOnboardingDraft(draftStore, press.pressId);
  const mine = local && (local.draftVersion ?? 0) === (press.draftVersion ?? 0) ? local : null;
  const saved = mine ?? press.setupDraft ?? null;
  const picks = kindsOf(saved?.kinds !== undefined ? saved : press);
  answers.kinds = picks.length ? picks : kindsOf({ sells: KEPT?.catalogue || (query.get("catalogue") === "books" ? "books" : "") });
  answers.other = saved?.otherSells ?? press.otherSells ?? "";
  const name = saved?.pressName ?? press.pressName ?? "";
  answers.name = (Object.values(UNNAMED_SHOP).includes(name) ? "" : name) || (KEPT?.name ?? "");
  nameForm.pressName.value = answers.name;
  $("#name-go").disabled = !answers.name.trim();
  $("#name-go").textContent = canOpen() ? word(fresh ? "Make my shop" : "Go to my shop") : word("Save my answers");
  // The country picked a moment ago on the first screen stands; else the saved one, else the guess.
  if (!signedInHere || signInOnly || !agree.checked) setCountry(saved?.country || press.country || answers.country);
  if (fresh && press.stagedImport) queueMicrotask(drawComing);
  if (press.stagedImport && !coming) coming = say(`${press.stagedImport.rows.toLocaleString("en")} ${press.stagedImport.rows === 1 ? "product is" : "products are"} coming with you.`, `${press.stagedImport.rows.toLocaleString("fr-CA")} ${press.stagedImport.rows === 1 ? "produit vous suit" : "produits vous suivent"}.`);
  drawKinds();
  if (mine) remember();
  return Boolean(picks.length || saved?.kinds || press.kinds);
}

// ── 4. The shop is made ──

let following = 0, followRun = 0, watched = false;
function drawMaking(view) {
  const start = fresh ? drawNewMaking(document, view, { name: answers.name.trim(), address: press?.freeAddress ?? "", booked: anyBooked(answers.kinds), site: comingSite(), country: answers.country, french, word, say }) : null;
  const { phase } = view, ready = phase === "ready", stuck = phase === "stuck";
  $("#making-rows").replaceChildren(...view.rows.map((row) => {
    const item = document.createElement("li");
    item.dataset.state = row.state;
    item.append(Object.assign(document.createElement("b"), { textContent: word(row.label) }), Object.assign(document.createElement("span"), { textContent: word(ROW_WORDS[row.state]) }));
    return item;
  }));
  $("#making-bar").style.width = `${view.percent}%`;
  // "soon": nothing is being made yet, so no rows or bar that look like work.
  $("#making-rows").hidden = $("#making-track").hidden = phase === "soon";
  $("#making-title").textContent = word(ready ? "Your shop is ready" : phase === "soon" ? "Your shop is saved" : phase === "securing" ? "Securing your web address" : stuck ? "Your shop is taking a while" : "Making your shop");
  if (start?.title && ["making", "queued"].includes(phase)) $("#making-title").textContent = start.title;
  $("#making-hint").textContent = ready ? word("Taking you in.")
    : phase === "soon" || view.slow ? (french ? "Nous vous écrirons dès que votre boutique sera prête." : view.message)
      : phase === "securing" ? word("It's built. We'll email you the moment it opens.")
        : stuck ? (fresh ? word("Everything you told us is saved. You can close this page: we'll email you the way in.") : "")
        : fresh && phase === "making" ? word("It opens by itself when it's ready.") : phase === "queued" ? word("It's next in line. You can close this page: we'll email you the way in.")
          : word("About a minute. You can close this page: we'll email you the way in.");
  const error = $("#making-error");
  error.textContent = stuck && !view.slow ? view.message : "";
  error.hidden = !error.textContent;
  $("#making-retry").hidden = !view.canRetry;
  $("#making-close").hidden = phase !== "soon";
  const go = $("#making-go");
  go.hidden = !view.openUrl;
  if (view.openUrl) go.href = view.openUrl;
}
function making() {
  drawMaking(makingView(press));
  show("making");
  follow();
}
/** Looks at the shop again and again (less often as time goes on, never while the tab is hidden) until it is ready. */
function follow() {
  clearTimeout(following);
  const run = ++followRun;
  let checks = 0;
  watched = false;
  const check = async () => {
    if (run !== followRun) return;
    if (document.hidden) { document.addEventListener("visibilitychange", check, { once: true }); return; }
    try {
      const { presses } = await api("GET", "/press");
      press = presses.find((p) => p.pressId === press.pressId) ?? press;
    } catch { /* a missed look is tried again on the next tick */ }
    const view = makingView(press);
    drawMaking(view);
    if (view.phase === "ready") {
      // They watched it being made: straight in, no extra press. The button stays for a way in that fails.
      if (!watched) { watched = true; setTimeout(() => goInside(press.shopId, view.openUrl), 1200); }
      return;
    }
    const wait = nextCheckMs(view, ++checks);
    if (wait !== null) following = setTimeout(check, wait);
  };
  following = setTimeout(check, 1000);
}
$("#making-retry").addEventListener("click", () => busy("making", $("#making-error"), async () => {
  await api("POST", "/signup/retry", { shopId: press.shopId });
  // A fresh start: the slow-queue clock counts from this press, not the first one.
  press = { ...press, openedAt: new Date().toISOString() };
  drawMaking(makingView(press));
  follow();
}, { button: $("#making-retry"), words: word("Trying again…") }));
$("#making-go").addEventListener("click", (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  goInside(press?.shopId, event.currentTarget.getAttribute("href"));
});
function previewMaking() {
  if (fresh) return previewFreshMaking();
  const rows = (states) => ["Your web address", "Your store", "Your stockroom"].map((label, i) => ({ label, state: states[i] }));
  drawMaking({ phase: "making", percent: 45, rows: rows(["done", "working", "waiting"]) });
  show("making");
  setTimeout(() => drawMaking({ phase: "ready", percent: 100, openUrl: `${ACCOUNT_PAGE}?shop=${encodeURIComponent(PREVIEW_SHOP)}`, rows: rows(["done", "done", "done"]) }), 900);
}

/** The new start on a preview: each line in its turn, slowly enough to look at, and it stays at the end. */
function previewFreshMaking() {
  const at = (states, more = {}) => drawMaking({ phase: "making", percent: 45, rows: MAKING_ROWS.map((row, i) => ({ id: row.id, label: row.label, state: states[i] })), ...more });
  at(["working", "waiting", "waiting"]);
  show("making");
  const stop = query.get("making");
  if (stop === "slow") return at(["done", "working", "waiting"], { phase: "stuck", slow: true, canRetry: true, message: SLOW_WORDS });
  setTimeout(() => at(["done", "working", "waiting"]), 1600);
  setTimeout(() => at(["done", "done", "working"]), 6000);
  if (stop !== "hold") setTimeout(() => at(["done", "done", "done"], { phase: "ready", percent: 100, openUrl: `${ACCOUNT_PAGE}?shop=${encodeURIComponent(PREVIEW_SHOP)}` }), 9000);
  return undefined;
}

// ── Signed in: back to where they left off ──

// Into the shop's admin already signed in, as the person who just signed in here (one sign-in). The account page's
// switcher makes the way in (accounts/shopSignIn.js); when it can't, the plain admin address.
async function goInside(shopId, fallback) {
  const { url } = await resolveStoreEntry({ shopId, openUrl: fallback || ACCOUNT_PAGE, switchFn: (id) => api("POST", "/accounts/switch", { shopId: id }) });
  location.assign(url);
}
async function arrive() {
  if (PREVIEW_SHOP) return carryOn({ pressId: "preview", shopId: PREVIEW_SHOP, status: "setup", pressName: "", country: "CA" });
  if (OPEN_SHOP) return goInside(OPEN_SHOP, ACCOUNT_PAGE);
  // "Start another shop" on the account page: a fresh one, once, then the address forgets the ask.
  if (query.get("another") === "1") {
    query.delete("another");
    history.replaceState(null, "", `${location.pathname}${query.size ? `?${query}` : ""}`);
    return carryOn((await api("POST", "/press", { another: true })).press);
  }
  const { presses } = await api("GET", "/press");
  if (presses.length > 1) return pick(presses);
  return carryOn(presses[0] ?? (await api("POST", "/press", {})).press);
}
async function carryOn(chosen) {
  press = chosen;
  if (press.status === "open") return goInside(press.shopId, press.openUrl);
  if (press.status === "opening") { fillAnswers(); return making(); }
  if (press.status !== "setup") return location.assign(ACCOUNT_PAGE);
  // Saved at once, so the shop that sent the invite sees it was opened. It changes none of the answers.
  if (FROM && !PREVIEW_SHOP && press.from !== FROM) inviteRead.then(() => (invite ? api("POST", "/press/setup", { pressId: press.pressId, from: FROM }) : null)).catch(() => {});
  // How they found Colophon, kept once with the sign-up and only as one word of a short list (waitlist/cameBy.js).
  else if (CAME_BY && !PREVIEW_SHOP && !press.cameBy) api("POST", "/press/setup", { pressId: press.pressId, cameBy: CAME_BY }).catch(() => {});
  // The campaign whose link opened this visit, on its own: it may give a longer trial, also to somebody who was here before
  // or came by a shop's invite. Said on every visit by it, as it may give more by now; what they were already promised is
  // never lost (frontDoor.js).
  if (CAMPAIGN && !PREVIEW_SHOP) api("POST", "/press/setup", { pressId: press.pressId, go: CAMPAIGN }).catch(() => {});
  await Promise.race([plansRead, new Promise((done) => setTimeout(done, 1500))]);
  bringing ??= KEPT && !PREVIEW_SHOP ? bringProducts({ look: KEPT, press, api }) : null;
  const answered = fillAnswers();
  signInOnly = false;
  if (answered) toName(); else show("ask", { focus: signedInHere });
  return undefined;
}
function pick(presses) {
  $("#pick-list").replaceChildren(...presses.map((p) => {
    const button = Object.assign(document.createElement("button"), { type: "button", className: "pickone" });
    button.append(Object.assign(document.createElement("strong"), { textContent: p.pressName || word("Not named yet") }), Object.assign(document.createElement("span"), { textContent: STATUS_WORDS[p.status] ?? "" }));
    button.addEventListener("click", () => { signedInHere = true; carryOn(p).catch((failure) => { status.textContent = failure.message; }); });
    return button;
  }));
  show("pick", { focus: signedInHere });
}

$("#sign-out").addEventListener("click", async () => {
  await draftSync?.flush();
  draftSync?.stop();
  draftSync = null;
  clearTimeout(following);
  followRun += 1;
  await signOut(auth);
  // A fresh page: nothing one person typed is left for the next.
  location.reload();
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    if (press) return;
    // Which first screen it is depends on whether anyone can sign up today; a slow answer doesn't hold the page.
    await Promise.race([plansRead, new Promise((done) => setTimeout(done, 1500))]);
    if (auth.currentUser) return;
    drawSignIn();
    show(plans?.signupOpen === false && !signInOnly && query.get("invite") !== "1" ? "closed" : "in", { focus: false });
    return;
  }
  try { await arrive(); } catch (failure) {
    signedInHere = true;
    drawSignIn();
    show("in");
    fail($("#email-error"), failure.message);
  }
});
