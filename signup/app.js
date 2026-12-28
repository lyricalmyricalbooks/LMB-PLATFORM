// The sign-up page (signup/index.html): sign in with an email link or Google, tell us about the press, start the free
// trial, then follow the shop being made. Plain browser JavaScript with no framework (docs/decisions.md); Firebase's
// own browser library is loaded from Google for sign-in only. Every check the page makes, the server makes again.
import { API_BASE, FIREBASE_SDK, PLATFORM_FIREBASE, SAMPLE_PRESS_URL, SETUP_ADMIN_URL } from "./config.js";
import { ADDRESS_SUFFIX, COUNTRIES, PUBLISHES, QUESTION, checkAddress, checkSignup, isEmail } from "./form.js";
import { deviceId } from "./device.js";
import { popupPutAway } from "./signInAssist.js";
import { ask } from "./look/ask.js";

// Before Firebase loads, so the link shows even when it can't.
if (SAMPLE_PRESS_URL) {
  document.querySelector("#sample-press a").href = SAMPLE_PRESS_URL;
  document.getElementById("sample-press").hidden = false;
}

const { initializeApp } = await import(`${FIREBASE_SDK}/firebase-app.js`);
const {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, isSignInWithEmailLink, signInWithEmailLink,
} = await import(`${FIREBASE_SDK}/firebase-auth.js`);

const auth = getAuth(initializeApp(PLATFORM_FIREBASE));
const $ = (selector) => document.querySelector(selector);
const status = $("#status");
const EMAIL_KEY = "colophon.signin.email";
const remember = (value) => { try { value ? localStorage.setItem(EMAIL_KEY, value) : localStorage.removeItem(EMAIL_KEY); } catch {} };
const recalled = () => { try { return localStorage.getItem(EMAIL_KEY) || ""; } catch { return ""; } };

const STEPS = ["signin", "details", "making"];
function show(view) {
  for (const section of document.querySelectorAll("main section[id^='view-']")) section.hidden = section.id !== `view-${view}`;
  // The steps over the page: done, this one, still to come. Checking your email is still the sign-in step.
  const at = STEPS.indexOf(view === "check" ? "signin" : view);
  for (const step of document.querySelectorAll("[data-step]")) {
    const index = STEPS.indexOf(step.dataset.step);
    if (index === at) step.setAttribute("aria-current", "step"); else step.removeAttribute("aria-current");
    step.toggleAttribute("data-done", index < at);
  }
  $("#summary").hidden = view === "making";
  status.textContent = "";
  $(`#view-${view} h2`)?.focus?.();
}

const UNREACHABLE = "We couldn't reach Colophon. Check your connection and try again.";
async function api(method, path, body) {
  let response;
  // No connection: the browser's own words for it ("Failed to fetch") never reach the page.
  try {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}`, "X-Device-Id": deviceId() } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch { throw new Error(UNREACHABLE); }
  const answer = await response.json().catch(() => ({ ok: false, message: UNREACHABLE }));
  if (!response.ok || answer.ok === false) throw Object.assign(new Error(answer.message || "Something went wrong."), { problems: answer.problems });
  return answer;
}

// ── 1. Sign in ──
$("#google").addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    if (!popupPutAway(error?.code)) status.textContent = "Google sign-in didn't finish. Try again, or use an email link.";
  }
});

$("#link-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = event.target.email.value.trim();
  const error = $("#link-error");
  error.hidden = isEmail(email);
  error.textContent = "Enter your email address.";
  if (!error.hidden) return;
  const button = event.target.querySelector("button");
  button.disabled = true;
  try {
    await api("POST", "/signin-link", { email });
    remember(email);
    $("#check-email").textContent = email;
    show("check");
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
});
$("#check-again").addEventListener("click", () => show("signin"));

// Coming back from the emailed link.
if (isSignInWithEmailLink(auth, location.href)) {
  const email = recalled() || await ask({ title: "Which email address did you use?", text: "Type the one we sent the link to.", ok: "Continue", input: { type: "email", label: "Email" } }) || "";
  try {
    await signInWithEmailLink(auth, email, location.href);
    remember("");
    history.replaceState(null, "", location.pathname);
  } catch {
    status.textContent = "That link has run out or was already used. Ask for a new one.";
  }
}

// ── 2. About your press ──
function fillDetails(info) {
  document.querySelectorAll("[data-trial-days]").forEach((el) => { el.textContent = String(info.trialDays); });
  const byPlan = Object.fromEntries(info.plans.map((p) => [p.plan, p]));
  $("#country").replaceChildren(...Object.entries(COUNTRIES).map(([code, c]) => new Option(c.name, code, code === "CA", code === "CA")));
  $("#question-label").textContent = QUESTION.label;
  $("#question-hint").textContent = QUESTION.hint;
  $("#answers").replaceChildren(...QUESTION.options.map((o) => choice(QUESTION.id, o.id, o.label, "", false)));
  $("#publishes-label").textContent = PUBLISHES.label;
  $("#publishes-hint").textContent = PUBLISHES.hint;
  $("#publishes").replaceChildren(...PUBLISHES.options.map((o) => choice(PUBLISHES.id, o.id, o.label, "", false)));
  termsVersion = info.termsVersion ?? "";
  planInfo = { byPlan, plusTax: Boolean(info.plusTax) };
  updateSummary();
}
let termsVersion = "";

// The summary beside the form: the new shop as it's being described (plan 6.2's address, the plan and its price).
let planInfo = {};
function updateSummary() {
  const form = $("#details-form");
  const name = form.pressName.value.trim();
  $("#summary-press").textContent = name || "Your press";
  const address = $("#address-text").textContent;
  $("#summary-address").textContent = address.endsWith(ADDRESS_SUFFIX) && !address.startsWith("…") ? address : `yourpress${ADDRESS_SUFFIX}`;
  // One plan for every shop: its fee, plus what the shop costs to run (pay what you use).
  const plan = planInfo.byPlan?.both;
  if (plan) $("#summary-price").textContent = `${plan.priceText} a month + running cost${planInfo.plusTax ? " + tax" : ""}`;
  const sells = [...form.querySelectorAll(`input[name="${PUBLISHES.id}"]:checked`)].map((input) => input.closest("label").textContent.trim());
  $("#summary-sells").textContent = sells.length ? sells.join(" & ") : "Your shop";
}
$("#details-form").addEventListener("input", updateSummary);
$("#details-form").addEventListener("change", updateSummary);
new MutationObserver(updateSummary).observe($("#address-text"), { childList: true, characterData: true, subtree: true });

// The web address preview (plan 6.2): made from the press name until the press types a custom address, then checked as they
// type. The server checks it again on sign-up.
let addressChanged = false;
let addressTimer;
let addressRevision = 0;
function cancelAddressCheck() {
  clearTimeout(addressTimer);
  addressRevision += 1;
}
const addressInput = $("#address");
const addressState = $("#address-state");
function showAddress(answer) {
  if (!addressChanged) addressInput.value = answer.address ?? "";
  $("#address-text").textContent = answer.address ? `${answer.address}${ADDRESS_SUFFIX}` : "Type your press's name to see it.";
  addressState.textContent = answer.problem ?? (addressChanged && answer.free ? "That address is free." : "");
}
function checkAddressSoon(body) {
  const revision = addressRevision;
  addressTimer = setTimeout(async () => {
    addressState.textContent = "Checking…";
    try {
      const answer = await api("POST", "/signup/address", body);
      if (revision === addressRevision) showAddress(answer);
    } catch {
      if (revision !== addressRevision) return;
      addressState.textContent = "We couldn't check the address just now. We'll check it again when you start.";
    }
  }, 400);
}
$("#details-form").pressName.addEventListener("input", (event) => {
  if (addressChanged) return;
  cancelAddressCheck();
  showAddress({});
  if (event.target.value.trim().length < 2) return;
  checkAddressSoon({ pressName: event.target.value });
});
$("#address-change").addEventListener("click", () => {
  $("#address-edit").hidden = false;
  addressInput.focus();
});
addressInput.addEventListener("input", () => {
  addressChanged = true;
  cancelAddressCheck();
  const { ok, address, problem } = checkAddress(addressInput.value);
  $("#address-text").textContent = `${address || "…"}${ADDRESS_SUFFIX}`;
  addressState.textContent = "";
  if (!ok) {
    addressState.textContent = problem;
    return;
  }
  checkAddressSoon({ address });
});
$("#skip-publishes").addEventListener("click", () => {
  document.querySelectorAll(`input[name="${PUBLISHES.id}"]`).forEach((input) => { input.checked = false; });
  updateSummary();
  $("#details-form").termsAccepted.focus();
});

function choice(name, value, title, detail, checked) {
  const label = document.createElement("label");
  label.className = "choice";
  const input = Object.assign(document.createElement("input"), { type: "radio", name, value, checked });
  const strong = Object.assign(document.createElement("strong"), { textContent: title });
  label.append(input, strong);
  if (detail) label.append(Object.assign(document.createElement("span"), { textContent: detail }));
  return label;
}

$("#skip").addEventListener("click", () => {
  document.querySelectorAll(`input[name="${QUESTION.id}"]`).forEach((input) => { input.checked = false; });
  ($("#publishes input:checked") ?? $("#publishes input")).focus();
});

$("#details-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!termsVersion) { status.textContent = UNREACHABLE; return; }
  const form = new FormData(event.target);
  const input = {
    pressName: form.get("pressName"), plan: "both", country: form.get("country"), timeZone: browserTimeZone(),
    [QUESTION.id]: form.get(QUESTION.id), [PUBLISHES.id]: form.get(PUBLISHES.id),
    address: addressInput.value, termsAccepted: event.target.termsAccepted.checked, termsVersion,
    // A browser set to French: the platform's emails to this press go in French (only French is sent; form.js).
    ...(/^fr\b/i.test(navigator.languages?.[0] ?? navigator.language ?? "") ? { language: "fr" } : {}),
  };
  const { ok, problems } = checkSignup(input);
  showProblems(problems);
  if (!ok) return;
  const button = event.target.querySelector("button[type=submit]");
  button.disabled = true;
  status.textContent = "Starting your trial…";
  try {
    await api("POST", "/signup", input);
    show("making");
    follow();
  } catch (failure) {
    showProblems(failure.problems ?? {});
    status.textContent = failure.message;
  } finally {
    button.disabled = false;
  }
});

function showProblems(problems) {
  for (const el of document.querySelectorAll("[data-problem]")) {
    const text = problems[el.dataset.problem];
    el.hidden = !text;
    el.textContent = text ?? "";
  }
}

// ── 3. The shop being made ──
let following;
async function follow() {
  clearTimeout(following);
  try {
    const { shops } = await api("GET", "/signup");
    renderShops(shops);
    if (shops.some((s) => s.status === "queued" || s.status === "making")) following = setTimeout(follow, 5000);
    // A shop that hit a snag, or whose address is being secured, carries on by itself: keep looking, less often.
    else if (shops.some((s) => s.status === "waiting")) following = setTimeout(follow, 30000);
    else if (shops.some((s) => s.status === "in-line")) following = setTimeout(follow, 60000);
  } catch (failure) {
    status.textContent = failure.message;
    following = setTimeout(follow, 15000);
  }
}

const WORDS = {
  // The daily cap (plan 6.13): the same words as signup.js IN_LINE_WORDS.
  "in-line": "We're making a few shops a day. You're next in line, and we'll email you when yours starts.",
  // A country that isn't open yet (plan 15.23): the same words as signup.js LATER_WORDS.
  later: "Colophon isn't open in your country yet. We've saved your place and we'll email you as soon as shops there can start.",
  queued: "In the queue. We'll email you when it's ready; meanwhile you can enter your store and set it up.",
  making: "Being made now. This takes a few minutes; you can close this page and we'll email you when it's ready.",
  ready: "Ready. We've emailed you the way in.",
  waiting: "We hit a snag making it. Nothing is lost.",
  "needs-help": "This needs a hand from us. We've been told, and we'll email you when it's sorted.",
};

function renderShops(shops) {
  $("#shops").replaceChildren(...shops.map((shop) => {
    const card = document.createElement("div");
    card.className = "card";
    const head = Object.assign(document.createElement("div"), { className: "row" });
    const pill = Object.assign(document.createElement("span"), { className: "pill", textContent: { ready: "Ready", waiting: "Snag", "needs-help": "With us", "in-line": "In line", later: "Later" }[shop.status] ?? "Being made" });
    pill.dataset.tone = shop.status === "ready" ? "success" : shop.status === "waiting" || shop.status === "needs-help" ? "warning" : "info";
    head.append(Object.assign(document.createElement("h3"), { textContent: shop.pressName }), pill);
    card.append(head);
    card.append(Object.assign(document.createElement("p"), { textContent: shop.message || WORDS[shop.status] || WORDS.queued }));
    if (shop.status === "ready" && shop.openUrl) {
      // The website's admin, or the stockroom for a press with the stockroom alone (shopMaker.js openUrlOf).
      const stockroomOnly = /-stockroom\.web\.app$/.test(shop.openUrl);
      const link = Object.assign(document.createElement("a"), { className: "button primary", href: shop.openUrl, textContent: stockroomOnly ? "Open your stockroom" : "Open your shop's admin" });
      card.append(link);
    } else if (SETUP_ADMIN_URL && shop.pressId && shop.status !== "later") {
      // While the shop is being made, its admin already opens in setup mode: the brand can add products and pick a look.
      card.append(Object.assign(document.createElement("a"), { className: "button primary", href: `${SETUP_ADMIN_URL}?press=${encodeURIComponent(shop.pressId)}`, textContent: "Enter your store" }));
    }
    if (shop.canRetry) {
      const retry = Object.assign(document.createElement("button"), { type: "button", className: "primary", textContent: "Try again" });
      retry.addEventListener("click", async () => {
        retry.disabled = true;
        try {
          await api("POST", "/signup/retry", { shopId: shop.shopId });
          follow();
        } catch (failure) {
          status.textContent = failure.message;
          retry.disabled = false;
        }
      });
      card.append(retry);
    }
    return card;
  }));
}

// ── Where to start ──
// The countries, the choices and the terms come from the platform: without them the form can't be sent, so a try that
// didn't get through is made again until it does.
async function loadPlans() {
  const plans = await api("GET", "/plans").catch(() => null);
  if (!plans) return void setTimeout(loadPlans, 5000);
  fillDetails(plans);
  if (status.textContent === UNREACHABLE) status.textContent = "";
}
await loadPlans();
onAuthStateChanged(auth, async (user) => {
  if (!user) return show("signin");
  try {
    const { shops } = await api("GET", "/signup");
    if (shops.length) {
      show("making");
      renderShops(shops);
      follow();
    } else {
      show("details");
    }
  } catch (failure) {
    show("details");
    status.textContent = failure.message;
  }
});

/** The browser's own time zone name ("America/Vancouver"), or nothing when it can't say: the new shop's day follows it. */
function browserTimeZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined; } catch { return undefined; }
}
