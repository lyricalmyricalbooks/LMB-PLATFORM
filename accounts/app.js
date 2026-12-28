import { billingDestination } from "./billingNavigation.js";
import { costMoney, costSummary } from "./costView.js";
import { accountNavigation, addIcons, markCurrent } from "./navigation.js";
// The account page (accounts/index.html): one sign-in, every shop the person belongs to, and each shop's team for its
// owners. An invite link (?invite=…) is accepted once the invited address signs in. Plain browser JavaScript with no
// framework (docs/decisions.md); Firebase's own browser library is loaded from Google for sign-in only. The server
// (accounts/routes.js) checks everything again.
import { API_BASE, FIREBASE_SDK, PLATFORM_FIREBASE } from "../signup/config.js";
import { isEmail } from "../signup/form.js";
import { ROLES, ROLE_HINTS, ROLE_NAMES } from "./roles.js";
import { deviceId } from "../signup/device.js";
import { changingLines } from "./billingWords.js";
import { ask } from "./look/ask.js";
import { picture } from "./look/marks.js";

const { initializeApp } = await import(`${FIREBASE_SDK}/firebase-app.js`);
const {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, isSignInWithEmailLink, signInWithEmailLink,
  getMultiFactorResolver, multiFactor, TotpMultiFactorGenerator,
} = await import(`${FIREBASE_SDK}/firebase-auth.js`);

const auth = getAuth(initializeApp(PLATFORM_FIREBASE));
const $ = (selector) => document.querySelector(selector);
const status = $("#status");
const EMAIL_KEY = "colophon.signin.email";
const RETURN_KEY = "colophon.account.return";
const INVITE_KEY = "colophon.invite";
const store = (key, value) => { try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key); } catch {} };
const stored = (key) => { try { return localStorage.getItem(key) || ""; } catch { return ""; } };
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

function show(view) {
  if (view !== "twostep") clearEnrollment();
  markCurrent(view);
  const area = $("#nav-in > [aria-current]")?.textContent;
  document.title = (area || "Your shops") + " · Colophon";
  for (const section of document.querySelectorAll("main > section")) section.hidden = section.id !== `view-${view}`;
  $(`#view-${view} h2`)?.focus?.();
}

async function api(method, path, body) {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : "";
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}`, "X-Device-Id": deviceId() } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const answer = await response.json().catch(() => ({ ok: false, message: "We couldn't reach Colophon. Check your connection and try again." }));
  if (user && user !== auth.currentUser) throw new Error("Your sign-in has changed.");
  if (!response.ok || answer.ok === false) throw Object.assign(new Error(answer.message || "Something went wrong."), { status: response.status, problems: answer.problems, fix: answer.fix, helpLink: answer.helpLink });
  return answer;
}

// 14.4: the message, then what to do next, with a link to the exact help answer.
function showFailure(target, failure) {
  target.textContent = failure.message;
  if (!failure.fix) return;
  target.append(" ", failure.fix);
  if (failure.helpLink) {
    const link = document.createElement("a");
    link.href = failure.helpLink;
    link.textContent = "Read the help answer";
    target.append(" ", link);
  }
}

// An invite link: keep its secret through sign-in (an emailed sign-in link comes back without it).
const params = new URLSearchParams(location.search);
if (params.get("invite")) {
  store(INVITE_KEY, params.get("invite"));
  history.replaceState(null, "", location.pathname);
}
$("#invite-hint").hidden = !stored(INVITE_KEY);

// ── Sign in ──
$("#google").addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    if (error?.code === "auth/multi-factor-auth-required") {
      // This person turned on two-step sign-in (plan 14.1): ask for the code from their authenticator app.
      resolver = getMultiFactorResolver(auth, error);
      show("code");
      $("#code-form").code.focus();
    } else if (error?.code !== "auth/popup-closed-by-user") status.textContent = "Google sign-in didn't finish. Try again, or use an email link.";
  }
});

// ── Two-step sign-in (plan 14.1) ──
let resolver = null;
let setupSecret = null;
let enrollmentGeneration = 0;
function clearEnrollment() {
  enrollmentGeneration++;
  setupSecret = null;
  $("#setup-key").textContent = "";
  $("#setup-link").removeAttribute("href");
  $("#setup-qr").replaceChildren();
  $("#setup-form").reset();
}

function securityButtons(enabled) {
  for (const button of [$("#account-security"), $("#open-twostep")]) {
    button.disabled = enabled;
    button.lang = dayText("en", "fr-CA");
    button.textContent = enabled ? dayText("Two-step sign-in is on", "Connexion en deux étapes activée")
      : dayText("Turn on two-step sign-in", "Activer la connexion en deux étapes");
  }
}

function setupLanguage() {
  const view = $("#view-twostep");
  view.lang = dayText("en", "fr-CA");
  $("#twostep-back").textContent = dayText("← Your account", "← Votre compte");
  $("#twostep-title").textContent = dayText("Set up two-step sign-in", "Configurer la connexion en deux étapes");
  view.querySelector("p").textContent = dayText("Use an authenticator app to protect your account. Keep your setup code private.", "Utilisez une application d’authentification pour protéger votre compte. Gardez votre clé de configuration confidentielle.");
  const [scan, manual, confirm] = view.querySelectorAll("li");
  scan.firstChild.textContent = dayText("Scan the code in your authenticator app or ", "Balayez le code avec votre application d’authentification ou ");
  $("#setup-link").textContent = dayText("open the app on this phone", "ouvrez l’application sur ce téléphone");
  scan.lastChild.textContent = ".";
  manual.firstChild.textContent = dayText("Or enter this setup code in the app: ", "Ou saisissez cette clé dans l’application : ");
  confirm.textContent = dayText("Enter the six digits shown in the app.", "Entrez les six chiffres affichés dans l’application.");
  $("#setup-form label").firstChild.textContent = dayText("Six-digit code", "Code à six chiffres");
  $("#setup-form button").textContent = dayText("Turn on two-step sign-in", "Activer la connexion en deux étapes");
}
const WRONG_CODE = "That code didn't work. Codes change every 30 seconds: try the one on screen now.";
const clean = (value) => String(value).replace(/\s+/g, "");

$("#code-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const hint = resolver?.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
  if (!hint) { status.textContent = "Your account has no authenticator app set up. Ask for help."; return; }
  form.querySelector("button").disabled = true;
  try {
    await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, clean(form.code.value)));
    form.reset();
    resolver = null;
    status.textContent = "";
  } catch {
    status.textContent = WRONG_CODE;
  }
  form.querySelector("button").disabled = false;
});

$("#open-twostep").addEventListener("click", async () => {
  const owner = auth.currentUser;
  if (!owner) return;
  clearEnrollment();
  const generation = enrollmentGeneration;
  try {
    const secret = await TotpMultiFactorGenerator.generateSecret(await multiFactor(owner).getSession());
    if (generation !== enrollmentGeneration || owner !== auth.currentUser) return;
    setupSecret = secret;
  } catch (error) {
    if (generation !== enrollmentGeneration || owner !== auth.currentUser) return;
    status.textContent = error?.code === "auth/requires-recent-login"
      ? dayText("Sign in again, then start setup immediately.", "Reconnectez-vous et commencez la configuration immédiatement.")
      : dayText("Couldn’t start setup. Try again or contact support.", "Impossible de démarrer la configuration. Réessayez ou contactez le soutien.");
    return;
  }
  if (!auth.currentUser) return;
  setupLanguage();
  const link = setupSecret.generateQrCodeUrl(auth.currentUser.email, "Colophon");
  $("#setup-key").textContent = setupSecret.secretKey.replace(/(.{4})/g, "$1 ").trim();
  $("#setup-link").href = link;
  try {
    const qr = window.qrcode(0, "M");
    qr.addData(link);
    qr.make();
    $("#setup-qr").replaceChildren(el("img", { src: qr.createDataURL(5, 2), alt: dayText("Code to scan with your authenticator app", "Code à balayer avec votre application d’authentification") }));
  } catch {
    $("#setup-qr").textContent = "";
  }
  status.textContent = "";
  show("twostep");
});
$("#twostep-back").addEventListener("click", returnToAccount);

$("#setup-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const owner = auth.currentUser;
  const generation = enrollmentGeneration;
  const submit = form.querySelector("button");
  if (!owner || !setupSecret || submit.disabled) return;
  const code = clean(form.code.value);
  if (!/^[0-9]{6}$/.test(code)) {
    status.textContent = dayText("Enter six digits.", "Entrez six chiffres.");
    form.code.focus();
    return;
  }
  submit.disabled = true;
  try {
    await multiFactor(owner).enroll(TotpMultiFactorGenerator.assertionForEnrollment(setupSecret, code), "Authenticator app");
  } catch (error) {
    if (generation !== enrollmentGeneration || owner !== auth.currentUser) return;
    status.textContent = error?.code === "auth/invalid-verification-code"
      ? dayText(WRONG_CODE, "Code incorrect. Essayez le prochain code de votre application.")
      : dayText("Couldn’t finish setup. Sign in again and check your account.", "Configuration interrompue. Reconnectez-vous et vérifiez votre compte.");
    return;
  } finally {
    submit.disabled = false;
  }
  if (owner !== auth.currentUser) return;
  clearEnrollment();
  securityButtons(true);
  try {
    await signOut(auth);
    status.textContent = dayText("Two-step sign-in is on. Sign in again with the app code.", "Connexion en deux étapes activée. Reconnectez-vous avec le code de l’application.");
  } catch {
    show("account");
    status.textContent = dayText("Two-step sign-in is on. Sign out and sign in again.", "Connexion en deux étapes activée. Déconnectez-vous, puis reconnectez-vous.");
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
    await api("POST", "/signin-link", { email, page: "accounts" });
    store(EMAIL_KEY, email);
    // The emailed link lands on /accounts/ without the original fragment.
    const destination = new URLSearchParams();
    for (const key of ["shop", "subject", "supportLanguage"]) {
      if (params.has(key)) destination.set(key, params.get(key));
    }
    store(RETURN_KEY, ["#account", "#news", "#get-help"].includes(location.hash)
      ? "?" + destination + location.hash : "");
    $("#check-email").textContent = email;
    show("check");
  } catch (failure) {
    showFailure(error, failure);
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
});
$("#check-again").addEventListener("click", () => show("signin"));
$("#sign-out").addEventListener("click", () => signOut(auth));
$("#account-logout").addEventListener("click", () => signOut(auth));
$("#account-security").addEventListener("click", () => $("#open-twostep").click());
$("#account-recovery").addEventListener("click", () => $("#open-recovery").click());

if (isSignInWithEmailLink(auth, location.href)) {
  const email = stored(EMAIL_KEY) || await ask({ title: "Which email address did you use?", text: "Type the one we sent the link to.", ok: "Sign in", input: { type: "email", label: "Email" } }) || "";
  try {
    await signInWithEmailLink(auth, email, location.href);
    store(EMAIL_KEY, "");
    const destination = stored(RETURN_KEY);
    store(RETURN_KEY, "");
    history.replaceState(null, "", location.pathname + (destination.startsWith("?") ? destination : ""));
  } catch {
    status.textContent = "That link has run out or was already used. Ask for a new one.";
  }
}

// ── The shop switcher ──
const ACCESS_WORDS = { paused: "Paused until a card is added", closed: "Closed" };
const PLAN_NAMES = { shop: "Website only", stockroom: "Stockroom only", both: "Shop" };
const DAY = 86_400_000;
const shortDay = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long" });
const daysLeft = (iso) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / DAY));
let myShops = [];

/** Where a shop stands, in a few words and a tone, for its card and the strip at the top. */
function standing(shop) {
  if (shop.access === "paused") return { badge: "Paused", tone: "danger", line: "Paused until a card is added. Shoppers see a \"back soon\" page; everything is kept for 60 days." };
  if (shop.access === "closed") return { badge: "Closed", tone: "neutral", line: "Closed." };
  if (shop.status !== "live") return { badge: "Being made", tone: "info", line: "Still being made. It's usually ready in a minute or two." };
  const plan = shop.billing;
  if (plan?.status === "trialing" && plan.trialEnd) {
    const left = daysLeft(plan.trialEnd);
    return { badge: "Free trial", tone: "info", line: `Free trial: ${left} ${left === 1 ? "day" : "days"} left, until ${shortDay(plan.trialEnd)}.${plan.hasCard ? "" : " Add a card to keep it open after that."}`, trialLeft: left };
  }
  if (plan?.cancelAtPeriodEnd && plan.currentPeriodEnd) return { badge: "Cancelled", tone: "warning", line: `Open until ${shortDay(plan.currentPeriodEnd)}, then the plan ends.` };
  if (plan?.currentPeriodEnd) return { badge: "Live", tone: "success", line: `Next bill ${shortDay(plan.currentPeriodEnd)}.` };
  return { badge: "Live", tone: "success", line: "" };
}

function renderLedger(shops) {
  const states = shops.map(standing);
  const needs = shops.filter((shop) => shop.access === "paused");
  // Warn owners in the final week only when a card is still needed.
  const trials = shops.map((shop, i) => ({ shop, left: states[i].trialLeft })).filter((t) => t.left !== undefined && t.left <= 7 && !t.shop.billing.hasCard && t.shop.role === "owner").sort((a, b) => a.left - b.left);
  const ledger = $("#ledger");
  ledger.replaceChildren(...trials.map(({ shop, left }) => {
    const bar = el("div", { className: "cp-bar", role: "img" }, el("i", { style: `width:${Math.round((Math.max(0, Math.min(14, left)) / 14) * 100)}%` }));
    bar.setAttribute("aria-label", `${left} of 14 trial days left`);
    return el("div", { className: "card cp-tone-mint" },
      el("p", { className: "cp-kicker", textContent: `Free trial · ${shop.pressName}` }),
      el("p", { className: "cp-big" }, String(left), el("small", { textContent: left === 1 ? "day left" : "days left" })),
      bar, el("a", { className: "button primary", href: "/account/billing?shop=" + encodeURIComponent(shop.shopId), textContent: "Add a card" }));
  }));
  ledger.hidden = !trials.length;
  // One tile per shop that needs its owner, with the button that fixes it.
  $("#shop-alerts").replaceChildren(...needs.filter((shop) => shop.role === "owner").map((shop) => el("div", { className: "card cp-tone-apricot", role: "alert" },
    el("p", { className: "cp-kicker", textContent: "Paused" }),
    el("h3", { textContent: shop.pressName }),
    el("p", { className: "hint", textContent: "Its plan payment didn't go through, so shoppers see a \"back soon\" page. Add a card and it opens again straight away." }),
    el("div", { className: "cp-actions cp-start" }, el("a", { className: "button primary", href: `/account/billing?shop=${encodeURIComponent(shop.shopId)}`, textContent: "Add a card" })))));
}

function retryPanel(label, retry) {
  const button = el("button", { type: "button", textContent: "Try again" });
  button.addEventListener("click", () => {
    button.disabled = true;
    retry();
  });
  return el("div", { className: "card", role: "status" },
    el("p", { textContent: "We couldn't load " + label + "." }), button);
}

function refreshRecovery() {
  const user = auth.currentUser;
  loadRecoveryAlerts().catch(() => {
    if (user === auth.currentUser) $("#recovery-alerts").replaceChildren(retryPanel("recovery alerts", refreshRecovery));
  });
}

// Index only actions already rendered for this person's role. The original
// control owns the request, shop ID and confirmation. Never store search text.
const taskTerms = {
  open: "enter ouvrir",
  billing: "plan payment card invoices receipts abonnement paiement factures",
  check: "health diagnostics verification",
  team: "members staff invite equipe personnel",
  export: "download export data donnees",
  help: "contact support aide",
};
const foldTask = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
let taskIndex = [];
const calendars = new WeakSet();
let recentTasks = [];
let favourites = [];
const taskScope = $("#task-scope");
const taskMode = $("#task-mode");
const favouritesKey = () => "colophon.favourites." + auth.currentUser.uid;
function scopedActions(index, scope, words, mode, recent, saved, active) {
  const available = index.filter(task => (!scope || task.shop.shopId === scope) &&
    words.every(word => task.terms.includes(word)));
  if (mode === "saved" || (!words.length && mode === "recent")) {
    const keys = mode === "saved" ? saved : recent;
    return keys.map(key => available.find(task => task.key === key)).filter(Boolean);
  }
  return available.sort((a, b) => Number(b.shop.shopId === active) - Number(a.shop.shopId === active));
}
function readFavourites() {
  try {
    const keys = JSON.parse(stored(favouritesKey()) || "[]");
    return Array.isArray(keys) ? [...new Set(keys.filter(key => typeof key === "string"))].slice(0, 50) : [];
  } catch { return []; }
}
const query = $("#task-query");
function shopDestinations(shop) {
  if (shop.role !== "owner" || shop.status !== "live" || shop.access === "closed") return [];
  const items = [];
  if (shop.adminUrl) {
    items.push(
      ["today", "Switch to Today", "Afficher aujourd’hui", "dashboard switch business changer boutique tableau de bord"],
      ["designer", "Studio", "Studio", "design customize website theme site personnaliser vitrine"],
      ["orders", "Orders", "Commandes", "shipping returns refunds livraison retours remboursements"],
      ["catalog", "Catalogue", "Catalogue", "products books import produits livres"],
      ["inventory", "Inventory", "Stocks", "stock levels quantites"],
      ["customers", "Customers", "Clientèle", "clients contacts"],
      ["analytics", "Reports", "Rapports", "sales ventes statistiques"],
      ["discounts", "Discounts", "Réductions", "coupons promotions"],
      ["collections", "Collections", "Collections", "categories"],
      ["settings/shipping", "Shipping settings", "Paramètres de livraison", "rates pickup tarifs cueillette"],
      ["settings/payments", "Payments", "Paiements", "cards payouts cartes versements"],
      ["settings/data", "Data and exports", "Données et exportations", "download sauvegarde"]
    );
  }
  if (calendars.has(shop)) items.push(["bookings", "Calendar", "Calendrier", "bookings appointments services reservations rendez-vous"]);
  if (shop.stockroomUrl) items.push(["stockroom", "Stockroom", "Stockroom", "pos till caisse ventes en personne"]);
  return items;
}

function rememberTask(key) {
  recentTasks = [key, ...recentTasks.filter(k => k !== key)].slice(0, 5);
  query.value = "";
  showTasks();
}

function selectBusiness(shop) {
  if (!Array.from(dayPicker.options).some(option => option.value === shop.shopId)) return;
  dayPicker.value = shop.shopId;
  dayPicker.dispatchEvent(new Event("change"));
  dayPicker.focus({ preventScroll: true });
  $("#owner-day").scrollIntoView({ block: "start" });
}

function taskLanguage() {
  const label = dayText("Find a shop or task", "Trouver une boutique ou une tâche");
  $("#task-finder").lang = dayText("en", "fr-CA");
  $("#task-finder").setAttribute("aria-label", label);
  $("#task-finder label").textContent = label;
  query.placeholder = dayText("Shop name, Studio, orders…", "Boutique, Studio, commandes…");
  taskScope.setAttribute("aria-label", dayText("Search within", "Rechercher dans"));
  if (taskScope.options.length) taskScope.options[0].textContent = dayText("All businesses", "Toutes les boutiques");
  taskMode.setAttribute("aria-label", dayText("Show actions", "Afficher les actions"));
  taskMode.options[0].textContent = dayText("Recent", "Récentes");
  taskMode.options[1].textContent = dayText("All actions", "Toutes les actions");
  taskMode.options[2].textContent = dayText("Favourites", "Favoris");
  $("#task-forget").textContent = dayText("Clear recent", "Effacer les actions récentes");
  $("#task-clear").textContent = dayText("Clear", "Effacer");
}

function taskFilters() {
  const buttons = [];
  for (const id of ["today", "designer", "stockroom", "orders", "bookings"]) {
    const match = taskIndex.find(task => (!taskScope.value || task.shop.shopId === taskScope.value) && task.target?.[0] === id);
    if (!match || (id === "today" && dayPicker.options.length < 2)) continue;
    const label = dayText(match.target[1], match.target[2]);
    const button = el("button", { type: "button", textContent: label });
    button.addEventListener("click", () => {
      query.value = label;
      showTasks();
      query.focus();
      query.select();
    });
    buttons.push(button);
  }
  $("#task-filters").replaceChildren(...buttons);
}
function indexTasks(shops) {
  $("#task-finder").hidden = !shops.length;
  query.value = "";
  taskIndex = [];
  const prior = taskScope.value;
  taskScope.replaceChildren(new Option("", ""), ...shops.map(shop => new Option(shop.pressName, shop.shopId)));
  if (shops.some(shop => shop.shopId === prior)) taskScope.value = prior;
  taskScope.hidden = shops.length < 2;
  if (!shops.length) { taskMode.value = "recent"; favourites = []; }
  else favourites = readFavourites();
  if (!shops.length) { $("#task-filters").replaceChildren(); showTasks(); return; }
  document.querySelectorAll("#shops .cp-shop").forEach((card, index) => {
    const shop = shops[index];
    if (!shop) return;
    for (const target of shopDestinations(shop)) {
      const terms = foldTask([shop.shopId, shop.pressName, shop.freeAddress, ...target].join(" "));
      taskIndex.push({ key: shop.shopId + "/screen/" + target[0], terms, shop, target });
    }
    for (const control of card.querySelectorAll("[data-task]")) {
      const kind = control.dataset.task;
      const key = shop.shopId + "/" + kind;
      const terms = foldTask([shop.shopId, shop.pressName, shop.freeAddress, shop.siteUrl, kind === "open" && shop.adminUrl && shop.role !== "author" ? "admin" : "",
        control.textContent, taskTerms[kind]].join(" "));
      taskIndex.push({ key, terms, shop, control });
      control.addEventListener("click", () => rememberTask(key));
    }
  });
  showTasks();
}
function showTasks() {
  taskLanguage();
  const words = foldTask(query.value).split(/\s+/).filter(Boolean);
  const list = scopedActions(taskIndex, taskScope.value, words, taskMode.value, recentTasks, favourites, dayPicker.value);
  $("#task-forget").hidden = !recentTasks.length || taskMode.value !== "recent" || !!words.length;
  $("#task-clear").hidden = !query.value;
  $("#task-summary").textContent = taskMode.value === "saved" && !list.length && !words.length
    ? dayText("Choose All actions and select a star to save an action.", "Choisissez Toutes les actions et sélectionnez une étoile pour ajouter un favori.")
    : words.length || taskMode.value !== "recent"
    ? (list.length ? list.length + (list.length === 1 ? " action" : " actions") : dayText("No matching actions. Try a shop name or Get help.", "Aucun résultat. Essayez le nom de la boutique ou Aide."))
    : (list.length ? dayText("Recently used on this page", "Actions récentes sur cette page") : "");
  const labels = { open: "Ouvrir", billing: "Facturation", check: "Vérifier la boutique", team: "Équipe", export: "Exporter", help: "Aide" };
  $("#task-results").replaceChildren(...list.map(({ control, shop, target, key }) => {
    const label = target ? dayText(target[1], target[2]) : (dayFrench && labels[control.dataset.task]) || control.textContent;
    const item = el("button", { type: "button", disabled: control?.disabled === true },
      el("strong", { textContent: label }), el("small", { textContent: shop.pressName }));
    item.addEventListener("click", () => {
      if (control) {
        if (control.isConnected && !control.disabled) control.click();
        return;
      }
      if (!myShops.includes(shop) || !shopDestinations(shop).some(([id]) => id === target[0])) return;
      rememberTask(key);
      if (target[0] === "today") return selectBusiness(shop);
      location.assign(target[0] === "stockroom" ? shop.stockroomUrl : shop.adminUrl + "/#" + target[0]);
    });
    const saved = favourites.includes(key);
    const pin = el("button", { type: "button", className: "task-star", textContent: saved ? "★" : "☆" });
    pin.setAttribute("aria-pressed", String(saved));
    pin.setAttribute("aria-label", dayText("Favourite", "Favori") + " · " + label + " · " + shop.pressName);
    pin.addEventListener("click", () => {
      if (!auth.currentUser || !pin.isConnected) return;
      const position = [...document.querySelectorAll("#task-results .task-star")].indexOf(pin);
      favourites = saved ? favourites.filter(id => id !== key) : [key, ...favourites].slice(0, 50);
      store(favouritesKey(), JSON.stringify(favourites));
      showTasks();
      const stars = document.querySelectorAll("#task-results .task-star");
      (stars[Math.min(position, stars.length - 1)] || taskMode).focus();
    });
    return el("div", { className: "task-choice" }, item, pin);
  }));
}
taskScope.addEventListener("change", () => { taskFilters(); showTasks(); });
taskMode.addEventListener("change", showTasks);
$("#task-forget").addEventListener("click", () => {
  recentTasks = recentTasks.filter(key => taskScope.value && !taskIndex.some(t => t.key === key && t.shop.shopId === taskScope.value));
  showTasks();
  query.focus();
});
query.addEventListener("input", showTasks);
$("#task-finder").addEventListener("keydown", event => {
  if (event.isComposing) return;
  if (event.key === "Escape") {
    event.preventDefault();
    query.value = "";
    showTasks();
    query.focus();
    return;
  }
  if (event.target !== query && !event.target.closest(".task-choice > button:first-child")) return;
  const buttons = [...document.querySelectorAll("#task-results .task-choice > button:first-child:enabled")];
  if (event.target === query && event.key === "Enter" && query.value.trim() && buttons.length === 1) {
    event.preventDefault();
    buttons[0].click();
    return;
  }
  if (!["ArrowUp", "ArrowDown"].includes(event.key) || !buttons.length) return;
  event.preventDefault();
  const index = buttons.indexOf(event.target);
  if (event.key === "ArrowUp") (index === 0 ? query : buttons.at(index < 0 ? -1 : index - 1)).focus();
  else buttons[(index + 1) % buttons.length].focus();
});
document.addEventListener("keydown", event => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k" || event.altKey || event.shiftKey) return;
  if (!query.getClientRects().length || document.querySelector("dialog[open]")) return;
  event.preventDefault();
  query.focus();
  query.select();
});
$("#task-clear").addEventListener("click", () => { query.value = ""; showTasks(); query.focus(); });

// Each request belongs to a single selection and sign-in. Discard late answers
// after a shop switch or sign-out, even if the prior shop is selected again.
let dayRequest = 0;
const dayLanguage = $("#day-language");
let dayFrench = (stored("colophon.day.language") || navigator.language || "en").startsWith("fr");
const dayText = (en, fr) => dayFrench ? fr : en;
function accountLanguage() {
  for (const [selector, en, fr] of [
    ["#account-title", "Your account", "Votre compte"],
    ["#view-account .identity strong", "Signed in as", "Session ouverte avec"],
    ["#view-shops aside .identity strong", "Your account", "Votre compte"],
    ["#open-twostep, #account-security", "Two-step sign-in", "Connexion en deux étapes"],
    ["#open-recovery", "Account recovery", "Récupération du compte"],
    ["#account-recovery", "Recover an account from a lost email address", "Récupérer un compte sans accès à l’adresse courriel"],
    ["#sign-out, #account-logout", "Sign out", "Se déconnecter"],
    ["#news-title", "Our news by email", "Nos nouvelles par courriel"],
    ["#news-hint", "What’s new in your shop, once or twice a month. Off unless you turn it on. Bills and messages about your shop always come.", "Les nouveautés de votre boutique, une ou deux fois par mois. Rien n’est envoyé sans votre accord. Les factures et les messages au sujet de votre boutique arrivent toujours."],
    ["#view-account #delete-account-title", "Delete account", "Suppression du compte"],
    ["#view-account #delete-account-hint", "Review your shops and what will be permanently deleted before you confirm.", "Vérifiez vos boutiques et les données qui seront supprimées définitivement avant de confirmer."],
    ["#delete-back", "← Your account", "← Votre compte"],
    ["#delete-title", "Delete my account", "Supprimer mon compte"],
    ["#view-delete .cp-grid2 > div:first-child h3", "What happens", "Ce qui sera supprimé"],
    ["#delete-what li:first-child", "Your sign-in is deleted, and you can't sign in to Colophon with this address any more.", "Votre accès sera supprimé. Vous ne pourrez plus vous connecter à Colophon avec cette adresse."],
    ["#delete-what li:last-child", "Sign-ups for shops that were never made are deleted.", "Les inscriptions aux boutiques qui n’ont jamais été créées seront supprimées."],
    ["#view-delete .cp-grid2 > div:last-child h3", "What we keep", "Ce que nous conservons"],
    ["#view-delete .cp-grid2 > div:last-child li:first-child", "Invoices and billing records, for six years, because tax law asks for it.", "Les factures et les dossiers de facturation pendant six ans, conformément aux exigences fiscales."],
    ["#view-delete .cp-grid2 > div:last-child li:nth-child(2)", "Your past support messages and account recovery requests, as a record of what was asked.", "Vos messages au soutien et vos demandes de récupération de compte pour garder une trace de vos demandes."],
    ["#view-delete .cp-grid2 > div:last-child li:last-child", "Each shop's activity history, which shows who changed what in that shop.", "L’historique des activités de chaque boutique, qui indique qui a fait chaque modification."],
    ["#delete-confirm-label", "To confirm, type your email address:", "Pour confirmer, saisissez votre adresse courriel :"],
    ["#delete-submit", "Delete my account for good", "Supprimer définitivement mon compte"],
    ["#open-delete", "Delete my account", "Supprimer mon compte"],
    ["#view-shops aside h3", "Help & support", "Aide et soutien"],
    ["#open-help", "Contact Colophon", "Communiquer avec Colophon"],
    ["#another", "+ Start another shop", "+ Créer une autre boutique"],
  ]) {
    for (const node of document.querySelectorAll(selector)) {
      node.lang = dayText("en", "fr-CA");
      node.textContent = dayText(en, fr);
    }
  }
  const centre = document.querySelector("#view-shops aside [data-icon=book]");
  if (centre) {
    centre.href = dayText("../help/", "../fr/help/");
    centre.textContent = dayText("Help centre", "Centre d’aide");
    centre.lang = dayText("en", "fr-CA");
  }
}
accountLanguage();
dayLanguage.addEventListener("click", () => {
  dayFrench = !dayFrench;
  accountLanguage();
  queueLanguage();
  if (queue.open) loadQueue();
  securityButtons($("#account-security").disabled);
  refreshRecovery();
  updateHelpLink();
  translateAccess();
  taskFilters();
  showTasks();
  store("colophon.day.language", dayText("en", "fr"));
  refreshDay();
});
const statusBox = $("#day-status");
function showOperatingStatus(shop, state) {
  if (!state) return;
  // A green picture means it works, apricot that it needs a look, plain that the shop's own settings know more.
  const entry = (title, value, section, name, good) => el("a", { href: shop.adminUrl + "/#settings/" + section },
    picture(name, good === null ? "plain" : good ? "mint" : "apricot"),
    el("div", {}, el("span", { textContent: title }), el("strong", { textContent: value })));
  const visibility = {
    building: dayText("Not open yet", "Pas encore ouverte"), paused: dayText("Paused", "En pause"),
    open: dayText("Open", "Ouverte"), unknown: dayText("Couldn’t check", "Vérification impossible"),
  };
  const domains = {
    live: dayText("Connected", "Connectée"), waiting_dns: dayText("Still connecting", "Connexion en cours"),
    conflict: dayText("Address conflict", "Conflit d’adresse"), securing: dayText("Securing", "Sécurisation en cours"),
    missing: dayText("Missing", "Introuvable"), connecting: dayText("Connecting", "Connexion en cours"),
    unknown: dayText("Couldn’t check", "Vérification impossible"),
  };
  const schedule = {
    manual: dayText("Manual", "Manuels"), daily: dayText("Daily", "Chaque jour"),
    weekly: dayText("Weekly", "Chaque semaine"), monthly: dayText("Monthly", "Chaque mois"),
  };
  const review = dayText("Couldn’t check", "Vérification impossible");
  const enabled = dayText("On", "Activés");
  statusBox.replaceChildren(
    entry(dayText("Your website", "Votre site Web"), visibility[state.visibility], "general", "shop", state.visibility === "unknown" ? null : state.visibility === "open"),
    entry(state.address || dayText("Web address", "Adresse Web"), domains[state.domain], "general", "globe", state.domain === "unknown" ? null : state.domain === "live"),
    entry(dayText("Card payments", "Paiements par carte"), state.cards === null ? review
      : state.cards ? enabled : dayText("Off", "Désactivés"), "payments", "card", state.cards),
    entry(dayText("Payouts", "Virements"), state.payouts === null ? review
      : state.payouts ? schedule[state.schedule] || enabled : dayText("Paused", "Suspendus"), "payments", "bank", state.payouts));
}
const setupBox = $("#day-setup");
function showSetup(shop, setup) {
  if (!setup?.steps?.length) return;
  const labels = {
    logo: dayText("Add your logo", "Ajouter votre logo"), look: dayText("Customize your storefront", "Personnaliser votre vitrine"),
    "add-books": setup.books ? dayText("Add your first book", "Ajouter votre premier livre") : dayText("Add your first product", "Ajouter votre premier produit"),
    "bring-books": dayText("Import your catalogue", "Importer votre catalogue"), "import-spreadsheet": dayText("Import a spreadsheet", "Importer une feuille de calcul"),
    "add-services": dayText("Add your first service", "Ajouter votre premier service"), hours: dayText("Set your availability", "Définir vos disponibilités"),
    "booking-page": dayText("Enable online booking", "Activer la réservation en ligne"), shipping: dayText("Set shipping rates", "Fixer les frais de livraison"),
    taxes: dayText("Review sales tax", "Vérifier les taxes de vente"), policies: dayText("Add store policies", "Ajouter vos politiques"), payments: dayText("Connect payments", "Configurer les paiements"),
    address: dayText("Choose your web address", "Choisir votre adresse Web"), practice: dayText("Try a practice checkout", "Passer une commande d’essai"),
    open: dayText("Review and open your shop", "Vérifier et ouvrir votre boutique"), switch: dayText("Check old links", "Vérifier les anciens liens"),
    google: dayText("Set up Google", "Configurer Google"), channels: dayText("Choose sales channels", "Choisir les canaux de vente"), tell: dayText("Share your shop", "Faire connaître votre boutique"),
    "first-order": dayText("Manage your first order", "Gérer votre première commande"), more: dayText("Expand your catalogue", "Élargir votre catalogue"),
  };
  const steps = setup.steps.filter(step => Object.hasOwn(labels, step.id));
  const next = steps.find(step => !step.done);
  if (!next) return;
  const completed = steps.filter(step => step.done).length;
  const link = step => el("a", { href: shop.adminUrl + "/#" + step.hash, textContent: labels[step.id] });
  const meter = el("progress", { max: steps.length, value: completed });
  meter.setAttribute("aria-label", dayText("Shop guide progress", "Progression de la configuration"));
  const list = el("ol");
  for (const step of steps) {
    list.append(el("li", {}, step.done ? el("span", { textContent: dayText("✓ Done · ", "✓ Terminé · ") + labels[step.id] }) : link(step)));
  }
  setupBox.replaceChildren(
    el("div", { className: "guide-next" }, el("strong", { textContent: dayText("Continue setup", "Poursuivre la configuration") }), link(next)),
    meter,
    el("details", {}, el("summary", { textContent: dayText("Shop guide · ", "Guide de la boutique · ") + completed + dayText(" of ", " sur ") + steps.length + dayText(" complete", " terminées") }),
      el("p", { className: "hint", textContent: dayText("Includes optional tasks. Refresh after making changes in your shop.", "Certaines étapes sont facultatives. Actualisez après avoir modifié votre boutique.") }), list));
}

const dayPicker = $("#day-shop");
const dayRefresh = $("#day-refresh");
const priorities = $("#day-priorities");
const dayCards = $("#day-cards");
const dayNote = $("#day-note");
const queue = $("#owner-queue");
const queueList = $("#queue-list");
const queueRefresh = $("#queue-refresh");
let queueVersion = 0;
let queueShops = [];
function queueTasks(today) {
  const tasks = [];
  const add = (count, en, fr, path) => {
    if (Number.isInteger(count) && count > 0) tasks.push({ count, en, fr, path });
  };
  const approvals = today.bookings?.approvals;
  if (approvals?.state === "ready") add(approvals.count, "Booking requests", "Demandes de réservation", "/?bookingRequests=1#bookings");
  const requests = today.requests;
  if (requests?.state === "ready") add(requests.count, "Returns and cancellations", "Retours et annulations",
    "/#orders" + (requests.orderId ? "/" + encodeURIComponent(requests.orderId) : ""));
  const { shipping, stock } = today.morning ?? {};
  add(shipping?.delayed, "Delayed shipments", "Expéditions en retard", "/#orders");
  add(shipping?.unshipped, "Awaiting shipment", "À expédier", "/#orders");
  add(shipping?.labels, "Check labels", "Étiquettes à vérifier", "/#orders");
  add(stock?.out, "Out of stock", "Ruptures de stock", "/#inventory");
  add(stock?.low, "Low stock", "Stock faible", "/#inventory");
  const partial = !requests || requests.state !== "ready" || (today.bookings && approvals?.state !== "ready") ||
    !shipping || !stock || shipping.limited === true;
  return { tasks, partial: Boolean(partial) };
}

function queueLanguage() {
  queue.querySelector("summary").textContent = dayText("Work across your shops", "Tâches de vos boutiques");
  queueRefresh.textContent = dayText("Refresh all", "Tout actualiser");
  $("#queue-note").textContent = dayText("Orders, bookings and the latest stock and shipping reports. Open a shop for live details.",
    "Commandes, réservations et derniers rapports de stock et d’expédition. Ouvrez une boutique pour consulter les détails à jour.");
}

async function loadQueue() {
  const version = ++queueVersion;
  const user = auth.currentUser;
  const valid = () => version === queueVersion && user === auth.currentUser && queue.open;
  if (!user || queueShops.length < 2 || !queue.open) return;
  queueRefresh.disabled = true;
  const rows = queueShops.map(shop => {
    const button = el("button", { type: "button", textContent: shop.pressName });
    button.addEventListener("click", () => {
      if (!valid()) return;
      queue.open = false;
      selectBusiness(shop);
    });
    const body = el("div", {}, el("span", { textContent: dayText("Checking…", "Vérification…") }));
    const card = el("article", {}, button, body);
    return { shop, body, card };
  });
  queueList.replaceChildren(...rows.map(row => row.card));
  async function read({ shop, body }) {
    if (!valid()) return;
    try {
      const { today } = await api("POST", "/accounts/today", { shopId: shop.shopId });
      if (!valid()) return;
      const { tasks, partial } = queueTasks(today);
      const links = tasks.map(task => el("a", {
        href: shop.adminUrl + task.path,
        textContent: dayText(task.en, task.fr) + " · " + task.count + " ↗",
      }));
      if (!links.length) links.push(el("span", { textContent: dayText("No tasks reported.", "Aucune tâche signalée.") }));
      if (partial) links.push(el("small", { textContent: dayText("Partial report. Check the shop.", "Rapport partiel. Vérifiez la boutique.") }));
      if (today.morning?.asOf) links.push(el("small", { textContent: dayText("Stock and shipping · ", "Stock et expédition · ") +
        new Date(today.morning.asOf).toLocaleString(dayText("en-CA", "fr-CA"), { timeZone: today.timeZone, timeZoneName: "short" }) }));
      body.replaceChildren(...links);
    } catch {
      if (!valid()) return;
      const retry = el("button", { type: "button", textContent: dayText("Try again", "Réessayer") });
      retry.addEventListener("click", () => { retry.disabled = true; read({ shop, body }); });
      body.replaceChildren(el("span", { textContent: dayText("Report unavailable.", "Rapport indisponible.") }), retry);
    }
  }
  const pending = rows.slice();
  const worker = async () => { while (valid() && pending.length) await read(pending.shift()); };
  await Promise.all([worker(), worker()]);
  if (valid()) queueRefresh.disabled = false;
}
queueRefresh.addEventListener("click", loadQueue);
queue.addEventListener("toggle", () => {
  if (queue.open) loadQueue();
  else { queueVersion++; queueList.replaceChildren(); }
});

function configureDay(shops) {
  dayRequest++;
  const prior = dayPicker.value || new URL(location.href).searchParams.get("shop") || stored("colophon.today." + auth.currentUser?.uid);
  const owned = shops.filter(s => s.role === "owner" && s.status === "live" && s.adminUrl && s.access !== "closed");
  queueVersion++;
  queue.open = false;
  queueList.replaceChildren();
  queueShops = owned;
  queue.hidden = owned.length < 2;
  queueLanguage();
  dayPicker.replaceChildren(...owned.map(s => new Option(s.pressName, s.shopId)));
  $("#owner-day").hidden = !owned.length;
  dayCards.replaceChildren();
  priorities.hidden = true;
  priorities.replaceChildren();
  setupBox.replaceChildren();
  statusBox.replaceChildren();
  $("#day-actions").replaceChildren();
  $("#day-cost").replaceChildren();
  dayNote.textContent = "";
  if (!owned.length) return;
  if (owned.some(s => s.shopId === prior)) dayPicker.value = prior;
  dayPicker.disabled = owned.length === 1;
  refreshDay();
}
// Save only known action identifiers. Always rebuild links from the current owner's shop.
function shortcutPicker(shop, nav) {
  const options = [
    ["customers", dayText("Customers", "Clientèle")],
    ["analytics", dayText("Reports", "Rapports")],
    ["discounts", dayText("Discounts", "Réductions")],
    ["collections", dayText("Collections", "Collections")],
    ["settings/shipping", dayText("Shipping", "Livraison")],
    ["settings/payments", dayText("Payments", "Paiements")],
    ["settings/team", dayText("Team", "Équipe")],
    ["settings/data", dayText("Data and exports", "Données et exportations")],
  ];
  if (shop.stockroomUrl) options.unshift(["stockroom", "Stockroom"]);
  const key = "colophon.shortcuts." + JSON.stringify([auth.currentUser?.uid, shop.shopId]);
  const selected = new Set(stored(key).split(","));
  const picker = el("details", { className: "shortcut-picker" },
    el("summary", { textContent: dayText("Customize shortcuts", "Personnaliser les raccourcis") }));
  const message = el("small", { role: "status" });
  const choices = el("div", { className: "shortcut-choices" });
  const save = () => {
    const value = options.map(([id]) => id).filter(id => selected.has(id)).join(",");
    store(key, value);
    message.textContent = stored(key) === value
      ? dayText("Saved on this device for this shop.", "Enregistré sur cet appareil pour cette boutique.")
      : dayText("Changes only apply until refresh.", "Modifications valides jusqu’à l’actualisation.");
  };
  for (const [id, label] of options) {
    const link = el("a", { href: id === "stockroom" ? shop.stockroomUrl : shop.adminUrl + "/#" + id, textContent: label });
    const input = el("input", { type: "checkbox", checked: selected.has(id) });
    const update = () => {
      if (input.checked) { selected.add(id); nav.insertBefore(link, picker); }
      else { selected.delete(id); link.remove(); }
    };
    input.addEventListener("change", () => { update(); save(); });
    choices.append(el("label", {}, input, document.createTextNode(label)));
    if (input.checked) nav.append(link);
  }
  picker.append(choices, message);
  nav.append(picker);
}

async function refreshDay() {
  priorities.hidden = true;
  priorities.replaceChildren();
  setupBox.replaceChildren();
  statusBox.replaceChildren();
  const request = ++dayRequest;
  const shop = myShops.find(s => s.shopId === dayPicker.value && s.role === "owner");
  if (!shop) return;
  const locale = dayText("en", "fr-CA");
  $("#owner-day").lang = locale;
  $("#day-title").textContent = dayText("Today", "Aujourd’hui");
  dayLanguage.lang = dayText("fr-CA", "en");
  dayLanguage.textContent = dayText("Français", "English");
  dayLanguage.setAttribute("aria-label", dayText("Afficher le résumé en français", "Show today’s summary in English"));
  dayPicker.setAttribute("aria-label", dayText("Show activity for", "Afficher l’activité de"));
  dayRefresh.textContent = dayText("Refresh", "Actualiser");
  $("#day-actions").setAttribute("aria-label", dayText("Shop shortcuts", "Raccourcis de la boutique"));
  const shortcuts = [[dayText("Orders", "Commandes"), "orders"], ["Catalogue", "catalog"], [dayText("Inventory", "Stocks"), "inventory"], ["Studio", "designer"]];
  const links = shortcuts.map(([label, tab]) => el("a", { href: shop.adminUrl + "/#" + tab, textContent: label }));
  links.push(el("a", { href: shop.adminUrl.replace(/\/admin$/, "/"), textContent: dayText("View shop", "Voir la boutique") }));
  if (shop.billing) links.push(el("a", {
    href: "/account/billing?shop=" + encodeURIComponent(shop.shopId) + "#invoice-title",
    textContent: dayText("Invoices", "Factures"),
  }));
  $("#day-actions").replaceChildren(...links);
  shortcutPicker(shop, $("#day-actions"));
  const costBox = $("#day-cost");
  costBox.replaceChildren();
  if (shop.billing) {
    const bill = el("a", { className: "day-estimate", href: "/account/billing?shop=" + encodeURIComponent(shop.shopId) + "#usage" },
      picture("card", "lilac"), el("span", { textContent: dayText("Plan and usage", "Forfait et utilisation") }), el("strong", { textContent: dayText("View costs", "Voir les coûts") }));
    costBox.append(bill);
    api("POST", "/billing/costs", { shopId: shop.shopId }).then(({ costs }) => {
      if (dayRequest !== request) return;
      const summary = costSummary(costs, dayFrench);
      if (!summary) return;
      bill.querySelector("span:not(.cp-mark)").textContent = summary.label + dayText(" · Plan and usage, estimate before tax", " · Forfait et utilisation, estimation avant taxes");
      bill.lastChild.textContent = summary.amount === "Trial" ? dayText("Trial", "Essai")
        : summary.amount === "Pending" ? dayText("Pending", "En attente") : summary.amount;
    }).catch(() => { /* The link remains usable when metering is unavailable. */ });
  }
  const tile = (label, value, hint, tab, tone, name = { bookings: "calendar", overview: "shop" }[tab] ?? "receipt") => {
    const link = el("a", { className: "day-tile " + tone, href: shop.adminUrl + "/#" + tab }, picture(name, ""),
      el("span", { textContent: label }), el("strong", { textContent: String(value) }),
      el("small", { textContent: hint }));
    return link;
  };
  dayRefresh.disabled = true;
  dayNote.textContent = "";
  dayCards.replaceChildren(el("p", { textContent: dayText("Loading activity for ", "Chargement des activités de ") + shop.pressName + "…" }));
  try {
    const { today } = await api("POST", "/accounts/today", { shopId: shop.shopId });
    if (dayRequest !== request) return;
    showSetup(shop, today.setup);
    showOperatingStatus(shop, today.status);
    const { sales, bookings, timeZone, currency } = today;
    const clock = iso => new Date(iso).toLocaleTimeString(locale, { timeZone, hour: "numeric", minute: "2-digit" });
    const tiles = [];
    if (sales.state === "ready") {
      const amount = sales.grossCents === null ? "—" : costMoney({ cents: sales.grossCents }, currency, dayFrench);
      tiles.push(tile(dayText("Paid order value", "Valeur des commandes payées"), amount, sales.grossCents === null ? dayText("Review order totals", "Vérifier les montants") : dayText("Before refunds", "Avant remboursements"), "orders", "day-mint", "chart"),
        tile(dayText("Paid orders", "Commandes payées"), sales.paid, sales.latest ? dayText("Last placed at ", "Dernière commande à ") + clock(sales.latest) : dayText("View orders", "Voir les commandes"), "orders", "day-sky", "bag"));
    } else {
      tiles.push(tile(dayText("Orders", "Commandes"), dayText("View orders", "Voir les commandes"), sales.state === "large" ? dayText("High volume · open the full list", "Volume élevé · voir la liste complète") : dayText("Summary unavailable", "Résumé indisponible"), "orders", "day-mint"));
    }
    if (bookings) {
      const ready = bookings.state === "ready";
      tiles.push(tile(dayText("Confirmed bookings", "Réservations confirmées"), ready ? bookings.confirmed : dayText("Calendar", "Calendrier"), ready
        ? (bookings.next ? dayText("Next at ", "Prochaine à ") + clock(bookings.next) : dayText("No more today", "Aucune autre aujourd’hui"))
        : (bookings.state === "large" ? dayText("View the full day", "Voir toute la journée") : dayText("Summary unavailable", "Résumé indisponible")), "bookings", "day-lilac"));
    }
    const followUps = [];
    const follow = (title, hint, href) => followUps.push(el("a", { href },
      el("strong", { textContent: title }), el("span", { textContent: hint + " ↗" })));
    const admin = shop.adminUrl + "/#";
    if (bookings) {
      if (!calendars.has(shop) && myShops.includes(shop)) {
        calendars.add(shop);
        const target = shopDestinations(shop).find(([id]) => id === "bookings");
        if (target) {
          taskIndex.push({ key: shop.shopId + "/screen/bookings", terms: foldTask([shop.shopId, shop.pressName, shop.freeAddress, ...target].join(" ")), shop, target });
          taskFilters();
          if (query.value && !$("#task-results").contains(document.activeElement)) showTasks();
        }
      }
      $("#day-actions .shortcut-picker").before(el("a", { href: admin + "bookings", textContent: dayText("Calendar", "Calendrier") }));
      const pending = bookings.approvals;
      if (pending?.state === "ready" && pending.count > 0) {
        const deadline = new Date(pending.answerBy).toLocaleString(locale, { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
        follow(dayText("Booking requests", "Demandes de réservation") + " · " + pending.count,
          dayText("First reply due by ", "Première réponse avant le ") + deadline, shop.adminUrl + "/?bookingRequests=1#bookings");
      } else if (pending && pending.state !== "ready") {
        follow(dayText("Check booking requests", "Vérifier les demandes de réservation"), dayText("Open calendar", "Ouvrir le calendrier"), shop.adminUrl + "/?bookingRequests=1#bookings");
      }
    }
    const requests = today.requests;
    if (requests?.state === "ready" && requests.count > 0) {
      const target = requests.orderId ? "orders/" + encodeURIComponent(requests.orderId) : "orders";
      follow(dayText("Returns and cancellations", "Retours et annulations"), dayText("Review requests", "Examiner les demandes") + " · " + requests.count, admin + target);
    } else if (requests && requests.state !== "ready") {
      follow(dayText("Customer requests", "Demandes de la clientèle"), dayText("Check orders", "Vérifier les commandes"), admin + "orders");
    }
    // What waits is one list, never a tile and a line for the same thing: stock and shipping come from the morning's count.
    const morning = today.morning;
    if (morning) {
      const at = new Date(morning.asOf).toLocaleString(locale, { timeZone, weekday: "short", hour: "numeric", minute: "2-digit" });
      const { stock, shipping } = morning;
      const counts = (...notes) => [...notes.filter(Boolean), at].join(" · ");
      if (shipping && (shipping.unshipped || shipping.delayed || shipping.labels || shipping.limited)) {
        follow(dayText("Shipping follow-up", "Suivi des expéditions"), counts(
          shipping.unshipped && shipping.unshipped + dayText(" awaiting shipment", " à expédier"),
          shipping.delayed && shipping.delayed + dayText(" delayed in transit", " en retard"),
          shipping.labels && shipping.labels + dayText(" label checks", " étiquettes à vérifier"),
          shipping.limited && dayText("Partial list", "Liste partielle")), admin + "orders");
      }
      if (stock && (stock.low || stock.out)) {
        follow(dayText("Stock alerts", "Alertes de stock"), counts(
          stock.out && stock.out + dayText(" sold out", " en rupture"),
          stock.low && stock.low + dayText(" low", " à réapprovisionner")), admin + "inventory");
      }
    }
    if (followUps.length) {
      priorities.replaceChildren(el("h4", { id: "priority-title", textContent: dayText("Waiting for you", "À traiter") }), ...followUps);
      priorities.hidden = false;
    }
    dayCards.replaceChildren(...tiles);
    dayNote.textContent = dayText("Online sales for ", "Ventes en ligne du ")
      + new Date(today.day + "T12:00:00Z").toLocaleDateString(locale, { month: "long", day: "numeric", timeZone: "UTC" })
      + dayText(". Updated at ", ". Mise à jour à ") + clock(today.asOf)
      + dayText(`, ${timeZone.split("/").at(-1).replaceAll("_", " ")} time.`, ` (heure de ${timeZone.split("/").at(-1).replaceAll("_", " ")}).`);
  } catch {
    if (dayRequest !== request) return;
    dayCards.replaceChildren(tile(dayText("Shop activity", "Activité de la boutique"), dayText("Open shop", "Ouvrir la boutique"), dayText("Summary unavailable. Refresh to try again.", "Résumé indisponible. Actualisez pour réessayer."), "overview", "day-mint"));
  } finally {
    if (dayRequest === request) dayRefresh.disabled = false;
  }
}
dayPicker.addEventListener("change", () => {
  store("colophon.today." + auth.currentUser?.uid, dayPicker.value);
  if (taskScope.value) { taskScope.value = dayPicker.value; taskFilters(); }
  showTasks();
  const url = new URL(location.href);
  url.searchParams.set("shop", dayPicker.value);
  history.replaceState(null, "", url);
  refreshDay();
});
dayRefresh.addEventListener("click", refreshDay);

/** Colophon's own news by email, for each shop under this address (accounts/news.js). Nothing comes until it is ticked. */
function renderNews(shops) {
  const mine = shops.filter((shop) => typeof shop.news === "boolean");
  $("#account-news").hidden = !mine.length;
  $("#news-shops").replaceChildren(...mine.map((shop) => {
    const box = el("input", { type: "checkbox", checked: shop.news });
    box.addEventListener("change", async () => {
      const on = box.checked;
      box.disabled = true;
      try {
        await api("POST", "/accounts/news", { shopId: shop.shopId, on });
        shop.news = on;
        status.textContent = on ? dayText("You’ll get our news by email.", "Vous recevrez nos nouvelles par courriel.") : dayText("You won’t get our news by email.", "Vous ne recevrez pas nos nouvelles par courriel.");
      } catch (failure) { box.checked = !on; showFailure(status, failure); } finally { box.disabled = false; }
    });
    return el("label", {}, box, el("span", { textContent: mine.length > 1 ? shop.pressName : dayText("Yes, send me the news", "Oui, envoyez-moi les nouvelles") }));
  }));
}

async function loadShops() {
  const user = auth.currentUser;
  const { email, shops, exportAvailable } = await api("GET", "/accounts/shops");
  if (user !== auth.currentUser) return;
  myShops = shops;
  $("#me").textContent = $("#account-email").textContent = email;
  for (const avatar of document.querySelectorAll("[data-initial]")) avatar.textContent = email.trim()[0];
  const enabled = multiFactor(user).enrolledFactors.length > 0;
  securityButtons(enabled);
  $("#another").hidden = !shops.length;
  $("#shops").replaceChildren(...(shops.length ? shops.map(shop => shopCard(shop, exportAvailable === true)) : [$("#first-shop").content.cloneNode(true)]));
  addIcons();
  renderLedger(shops);
  configureDay(shops);
  renderNews(shops);
  indexTasks(shops);
  taskFilters();
  ready = true;
  show("shops");
  refreshRecovery();
  loadAccessRequests();
}

function shopCard(shop, exportAvailable) {
  const open = el("button", { type: "button", className: "primary", textContent: shop.role === "author" ? "Open the stockroom" : "Open" });
  open.addEventListener("click", async () => {
    open.disabled = true;
    try {
      const { url } = await api("POST", "/accounts/switch", { shopId: shop.shopId });
      location.assign(url);
    } catch (failure) {
      showFailure(status, failure);
      open.disabled = false;
    }
  });
  open.dataset.task = "open";
  const canEnter = shop.role === "author" ? shop.stockroomUrl : shop.adminUrl || shop.stockroomUrl;
  const actions = el("div", { className: "cp-actions" }, shop.access === "closed" || !canEnter ? null : open);
  if (shop.role === "owner") {
    const team = el("button", { type: "button", textContent: "Team" });
    team.addEventListener("click", () => openTeam(shop).catch((failure) => showFailure(status, failure)));
    // The Plan & billing page (accounts/billing.html, served at /account/billing).
    const plan = el("a", { className: "button", href: `/account/billing?shop=${encodeURIComponent(shop.shopId)}`, textContent: "Billing" });
    plan.setAttribute("aria-label", `Plan & billing for ${shop.pressName}`);
    const checkShop = el("button", { type: "button", textContent: "Check my shop" });
    checkShop.addEventListener("click", () => openCheck(shop));
    // The way out (Settings › Close shop in the shop's admin: download, close, what happens next).
    const close = el("a", { className: "button ghost", href: closeShopLink(shop), textContent: "Close this shop" });
    team.dataset.task = "team";
    plan.dataset.task = "billing";
    checkShop.dataset.task = "check";
    const data = exportAvailable ? dataButton(shop) : el("a", {
      className: "button ghost", textContent: dayText("Ask about exporting data", "Obtenir de l’aide pour l’exportation"),
      href: "?shop=" + encodeURIComponent(shop.shopId) + "&subject=Data%20export#get-help",
    });
    data.dataset.task = "export";
    actions.append(team, plan, checkShop, moreMenu(shop, [data, close]));
  }
  const help = el("a", { className: "shop-help", href: "?shop=" + encodeURIComponent(shop.shopId) + "#get-help", textContent: "Get help" });
  help.dataset.task = "help";
  actions.append(help);
  const where = standing(shop);
  // The website's address, or the stockroom's for a press with the stockroom alone.
  const place = shop.siteUrl ?? shop.stockroomUrl;
  const address = place ? place.replace(/^https?:\/\//, "") : "";
  // The free address once it's set up, unless it's already the address shown.
  const free = shop.freeAddress && shop.freeAddress !== address ? `${shop.freeAddress}${shop.freeAddressLive ? "" : " · setting up"}` : "";
  const meta = el("div", { className: "cp-meta" },
    address ? el("span", { textContent: address }) : null,
    free ? el("span", { textContent: free }) : null,
    // Every new shop is on the one plan (10 November 2026), so only an older plan is worth a line.
    shop.plan && shop.plan !== "both" ? el("span", { textContent: `${PLAN_NAMES[shop.plan] ?? shop.plan} plan` }) : null);
  let trial = null;
  if (where.trialLeft !== undefined) {
    // The bar shows the days left, so a new trial reads as a full bar that runs down.
    trial = el("div", { className: "cp-bar", role: "img" }, el("i", { style: `width:${Math.round((Math.max(0, Math.min(14, where.trialLeft)) / 14) * 100)}%` }));
    trial.setAttribute("aria-label", `${where.trialLeft} of 14 trial days left`);
  }
  const badge = el("span", { className: "pill", textContent: where.badge });
  badge.dataset.tone = where.tone;
  const thumb = el("div", { className: "cp-thumb", textContent: (shop.pressName.trim()[0] ?? "?").toUpperCase() });
  thumb.setAttribute("aria-hidden", "true");
  if (shop.access === "paused") thumb.dataset.tone = "primary";
  return el("div", { className: "cp-shop" },
    thumb,
    el("div", {},
      el("h3", { textContent: shop.pressName }),
      el("div", { className: "cp-tags" }, badge, el("span", { className: "pill", textContent: ROLE_NAMES[shop.role] ?? shop.role })),
      meta,
      where.line ? el("p", { className: "hint", style: "margin-top:6px", textContent: where.line }) : null,
      ...changingLines(shop).map((line) => el("p", { className: "hint", style: "margin-top:6px", textContent: line })),
      trial),
    actions);
}

/** Where a press closes a shop: its admin's Close your shop steps, or the Plan & billing page's cancel card. */
function closeShopLink(shop) {
  return shop.siteUrl ? `${shop.siteUrl.replace(/\/$/, "")}/admin/#settings/close` : `/account/billing?shop=${encodeURIComponent(shop.shopId)}#cancel-card`;
}

/** A shop's More menu: a press-to-open list of its less-used actions. Closes on a choice, Escape or a press outside. */
function moreMenu(shop, items) {
  const menu = el("details", { className: "cp-more" },
    el("summary", { className: "button", textContent: "···" }),
    el("div", { className: "cp-more-list", role: "group" }, ...items));
  menu.querySelector("summary").setAttribute("aria-label", `More for ${shop.pressName}`);
  for (const item of items) item.addEventListener("click", () => { menu.open = false; });
  menu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !menu.open) return;
    menu.open = false;
    menu.querySelector("summary").focus();
  });
  return menu;
}
document.addEventListener("click", (event) => {
  for (const menu of document.querySelectorAll("details.cp-more[open]")) if (!menu.contains(event.target)) menu.open = false;
});

// The rail's links that open a view on this page (Get help) press its button.
for (const link of document.querySelectorAll("[data-press]")) {
  link.addEventListener("click", (event) => {
    const target = $(link.dataset.press);
    if (!target || target.closest("[hidden]")) return;
    event.preventDefault();
    target.click();
  });
}

// ── Check my shop (plan 14.3) ──
$("#checkshop-back").addEventListener("click", () => show("shops"));
// Help opens on the answers for this shop's plan (help/index.html reads ?plan=).
const helpFor = (shop) => (["shop", "stockroom", "both"].includes(shop?.plan) ? `../help/?plan=${shop.plan}` : "../help/");
const FIX_TO = (shop, to) => (to === "billing" ? `/account/billing?shop=${encodeURIComponent(shop.shopId)}` : to === "admin" ? `${shop.siteUrl ?? ""}/admin` : helpFor(shop));
async function openCheck(shop) {
  status.textContent = "Checking your shop…";
  try {
    const { ok, results } = await api("POST", "/accounts/check", { shopId: shop.shopId });
    $("#checkshop-title").textContent = `${shop.pressName}: check my shop`;
    $("#checkshop-summary").textContent = ok ? "Everything we can check looks good." : "A few things need your attention.";
    $("#checkshop-list").replaceChildren(...results.map((r) => {
      const mark = el("span", { className: "pill", textContent: r.state === "ok" ? "Good" : r.state === "fix" ? "Needs you" : "Can't tell yet" });
      mark.dataset.tone = r.state === "ok" ? "success" : r.state === "fix" ? "warning" : "neutral";
      return el("li", {}, el("div", {}, el("strong", { textContent: r.title }), " ", mark, el("p", { className: "hint", textContent: r.words })),
        r.fix ? el("a", { className: "button", href: FIX_TO(shop, r.fix.to), textContent: r.fix.label }) : null);
    }));
    status.textContent = "";
    show("check-shop");
  } catch (failure) {
    showFailure(status, failure);
  }
}

// ── One shop's team ──
let current = null;
$("#back").addEventListener("click", () => loadShops().catch((failure) => { showFailure(status, failure); }));
$("#invite-role").replaceChildren(...ROLES.map((role) => new Option(ROLE_NAMES[role], role, role === "staff", role === "staff")));
const roleHint = () => { $("#role-hint").textContent = ROLE_HINTS[$("#invite-role").value]; };
$("#invite-role").addEventListener("change", roleHint);
roleHint();

async function openTeam(shop, from = "shops") {
  current = shop;
  $("#team-title").textContent = `${shop.pressName}: team`;
  await loadTeam();
  if (current === shop && !$("#view-" + from).hidden) show("team");
}

async function loadTeam() {
  const shop = current;
  const { members, invites } = await api("POST", "/accounts/team", { shopId: shop.shopId });
  if (current !== shop) return;
  $("#members").replaceChildren(...members.map(memberRow));
  $("#invites").replaceChildren(...(invites.length ? invites.map(inviteRow) : [el("li", { className: "hint", textContent: "No invites waiting." })]));
}

function memberRow(member) {
  // The address the shop was started with is always its owner (it can't be changed or removed), so its row has no controls.
  if (member.signupOwner) return el("li", { className: "row" }, el("span", { textContent: member.email }), el("span", { className: "hint", textContent: "Owner · the address the shop was started with" }));
  const select = el("select", {}, ...ROLES.map((role) => new Option(ROLE_NAMES[role], role, false, role === member.role)));
  select.setAttribute("aria-label", `Role for ${member.email}`);
  select.addEventListener("change", () => act(select, "/accounts/role", { email: member.email, role: select.value }, `${member.email} is now ${ROLE_NAMES[select.value]}.`));
  const remove = el("button", { type: "button", className: "ghost danger", textContent: "Remove" });
  remove.addEventListener("click", async () => {
    if (await ask({ title: `Take ${member.email} off the team?`, text: "They lose access straight away.", ok: "Remove", mark: "bin" })) act(remove, "/accounts/remove", { email: member.email }, `${member.email} is off the team.`);
  });
  return el("li", { className: "row" }, el("span", { textContent: member.email }), select, remove);
}

function inviteRow(invite) {
  const cancel = el("button", { type: "button", className: "ghost", textContent: "Cancel invite" });
  cancel.addEventListener("click", () => act(cancel, "/accounts/cancel-invite", { id: invite.id }, `The invite to ${invite.email} is cancelled.`));
  const until = new Date(invite.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "long" });
  return el("li", { className: "row" }, el("span", { textContent: `${invite.email} · ${ROLE_NAMES[invite.role]} · works until ${until}` }), cancel);
}

async function act(control, path, body, done) {
  control.disabled = true;
  try {
    await api("POST", path, { shopId: current.shopId, ...body });
    status.textContent = done;
  } catch (failure) {
    showFailure(status, failure);
  }
  control.disabled = false;
  await loadTeam().catch(() => {});
}

$("#invite-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const email = form.email.value.trim();
  const problem = form.querySelector('[data-problem="email"]');
  problem.hidden = isEmail(email);
  problem.textContent = "Enter the email address to invite.";
  if (!problem.hidden) return;
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  try {
    await api("POST", "/accounts/invite", { shopId: current.shopId, email, role: form.role.value });
    status.textContent = `Invite sent to ${email}.`;
    form.email.value = "";
    await loadTeam();
  } catch (failure) {
    problem.textContent = failure.problems?.email ?? failure.message;
    problem.hidden = false;
  } finally {
    button.disabled = false;
  }
});

// ── Get help (services/support) ──
const ticketLabels = new WeakMap();
function ticketText(en, fr) {
  return ($("#reply-language").value || dayText("en", "fr")) === "fr" ? fr : en;
}

// Update only labels so switching language never replaces a reply draft.
function ticketLabel(en, fr) {
  const node = el("span", { className: "ticket-label", textContent: ticketText(en, fr) });
  ticketLabels.set(node, [en, fr]);
  return node;
}

function ticketState(state) {
  switch (state) {
    case "open": return ticketLabel("Waiting for an answer", "En attente d’une réponse");
    case "answered": return ticketLabel("Answered", "Réponse reçue");
    case "closed": return ticketLabel("Closed", "Fermée");
    default: return state;
  }
}

function ticketByline(message) {
  const date = new Date(message.at);
  const format = locale => date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
  return ticketLabel((message.from === "you" ? "You" : "Colophon support") + " · " + format("en-CA"),
    (message.from === "you" ? "Vous" : "Soutien Colophon") + " · " + format("fr-CA"));
}

function translateTickets() {
  const heading = $("#requests-heading");
  const box = $("#tickets");
  heading.lang = box.lang = ticketText("en", "fr-CA");
  heading.textContent = ticketText("Your requests", "Vos demandes");
  for (const node of document.querySelectorAll("#tickets .ticket-label, #support-history .ticket-label")) {
    const labels = ticketLabels.get(node);
    if (labels) node.textContent = ticketText(...labels);
  }
}
let ready = false;
// A subview such as deletion can already have #account in the URL.
document.addEventListener("click", (event) => {
  if (event.target.closest('a[href="#account"]') && location.hash === "#account" && ready) show("account");
});
function returnToAccount() {
  if (location.hash === "#account") show("account");
  else location.hash = "account";
}
$("#help-back").addEventListener("click", () => { location.hash = "shops"; });

function openHelpFromLink() {
  if (!ready || !auth.currentUser) return;
  if (location.hash === "#main") return;
  if (location.hash !== "#get-help") {
    show(["#account", "#news"].includes(location.hash) ? "account" : "shops");
    // "Yes, send it to me" on the shop's Home lands here (control-room/letterWords.js).
    const news = $("#account-news");
    if (location.hash === "#news" && !news.hidden) { news.scrollIntoView({ block: "center" }); news.focus({ preventScroll: true }); }
    return;
  }
  const params = new URLSearchParams(location.search);
  const language = $("#reply-language");
  if (!language.dataset.initialized) {
    if (params.get("supportLanguage") === "fr") language.value = "fr";
    language.dataset.initialized = "true";
  }
  const subject = (params.get("subject") || "").slice(0, 150);
  if (subject) {
    params.delete("subject");
    history.replaceState(null, "", location.pathname + (params.size ? "?" + params : "") + location.hash);
    if (!$("#help-form").subject.value) $("#help-form").subject.value = subject;
  }
  const select = $("#help-shop");
  const shopId = params.get("shop") ?? (myShops.length === 1 ? myShops[0].shopId : "");
  select.replaceChildren(new Option("Not about one shop", ""), ...myShops.map((shop) => new Option(shop.pressName, shop.shopId)));
  if (myShops.some((shop) => shop.shopId === shopId)) select.value = shopId;
  updateHelpLink();
  show("help");
  refreshTickets();
}
addEventListener("hashchange", openHelpFromLink);
$("#help-shop").addEventListener("change", (event) => {
  const url = new URL(location.href);
  url.searchParams.set("shop", event.target.value);
  history.replaceState(null, "", url);
});

function updateHelpLink() {
  translateTickets();
  const french = ticketText(false, true);
  $("#help-title").textContent = ticketText("Help & support", "Aide et soutien");
  $("#help-back").textContent = ticketText("← All your shops", "← Toutes vos boutiques");
  $("#view-help").lang = ticketText("en", "fr-CA");
  const link = $("#support-help-link");
  link.href = french ? "../fr/help/" : "../help/";
  link.textContent = french ? "Centre d’aide" : "Help centre";
  const form = $("#help-form");
  form.lang = french ? "fr-CA" : "en";
  for (const [selector, en, fr] of [
    ["h3", "Contact Colophon", "Communiquer avec Colophon"],
    [".hint", "Read replies here in your requests. Leave out passwords, codes and card details.", "Consultez les réponses dans vos demandes. Omettez les mots de passe, les codes et les renseignements de carte."],
    ["label:has(#help-shop)", "Which shop is it about?", "De quelle boutique s’agit-il?"],
    ["label:has(input)", "In a few words", "Objet"],
    ["label:has(textarea)", "What's happening?", "Que se passe-t-il?"],
    ["button[type=submit]", "Send", "Envoyer"],
    ["#help-shop option", "Not about one shop", "Aucune boutique en particulier"],
  ]) {
    const node = form.querySelector(selector);
    if (node) node.firstChild.textContent = french ? fr : en;
  }
}
$("#reply-language").addEventListener("change", updateHelpLink);

const replyDrafts = new Map();
let ticketLoad = 0;
function refreshTickets() {
  const generation = ++ticketLoad;
  const user = auth.currentUser;
  $("#tickets").replaceChildren(el("p", { role: "status" }, ticketLabel("Loading requests…", "Chargement des demandes…")));
  loadTickets(generation).catch(() => {
    if (user !== auth.currentUser || generation !== ticketLoad) return;
    const retry = el("button", { type: "button" }, ticketLabel("Try again", "Réessayer"));
    retry.addEventListener("click", refreshTickets);
    $("#tickets").replaceChildren(el("p", { role: "alert" },
      ticketLabel("We couldn't load your requests.", "Impossible de charger vos demandes.")), retry);
  });
}

async function loadTickets(generation) {
  const user = auth.currentUser;
  const { tickets } = await api("GET", "/support/mine");
  if (user !== auth.currentUser || generation !== ticketLoad) return;
  $("#tickets").replaceChildren(...(tickets.length ? tickets.map(ticketCard) : [el("p", { className: "empty" }, ticketLabel("No requests yet.", "Aucune demande pour le moment."))]));
}

function ticketMail(ticket) {
  const check = el("button", { type: "button", className: "ghost" }, ticketLabel("Check email status", "Vérifier l’envoi des courriels"));
  check.dataset.ticketMail = "true";
  const output = el("div", { className: "hint", role: "status" });
  check.addEventListener("click", async () => {
    check.disabled = true;
    output.replaceChildren(ticketLabel("Checking…", "Vérification…"));
    try {
      const { notices } = await api("POST", "/support/mail", { id: ticket.id });
      if (!output.isConnected) return;
      output.replaceChildren(...notices.map(n => {
        const label = n.type === "receipt" ? ticketLabel("Request copy", "Copie de la demande") : ticketLabel("Latest reply", "Dernière réponse");
        const state = n.status === "sent" ? ticketLabel("Sent", "Envoyé") : n.status === "failed"
          ? ticketLabel("Sending failed", "Échec de l’envoi") : ticketLabel("Unconfirmed", "Envoi non confirmé");
        return el("p", {}, label, " · ", state, n.at ? " · " + new Date(n.at).toLocaleString() : "");
      }), ticketLabel("Sent means the email service accepted the message. Read replies here even if the email doesn’t arrive.",
        "La mention « Envoyé » indique que le service de courriel a accepté le message. Vous pouvez lire les réponses ici même si le courriel n’arrive pas."));
    } catch {
      output.replaceChildren(ticketLabel("Couldn’t check email status. Try again.", "Impossible de vérifier l’envoi. Réessayez."));
    } finally { check.disabled = false; }
  });
  return el("div", {}, check, output);
}

function ticketCard(ticket) {
  const messages = ticket.messages.map((m) => el("div", { className: `message from-${m.from}` },
    el("p", { className: "hint" }, ticketByline(m)),
    el("p", { textContent: m.body, style: "margin:0" })));
  const more = el("form", { className: "stack", noValidate: true },
    el("label", {}, ticketLabel("Add to this request", "Ajouter un message à cette demande"), el("textarea", { name: "body", maxLength: 5000, required: true })),
    el("p", { className: "error", hidden: true, role: "alert" }),
    el("button", { type: "submit" }, ticketLabel("Send", "Envoyer")));
  const owner = auth.currentUser;
  const draft = replyDrafts.get(ticket.id) ?? { body: "", attempt: null, sending: false };
  more.body.value = draft.body;
  more.body.readOnly = draft.sending;
  more.querySelector("button").disabled = draft.sending;
  more.body.addEventListener("input", () => {
    if (owner !== auth.currentUser) return;
    draft.body = more.body.value;
    replyDrafts.set(ticket.id, draft);
  });
  more.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = more.querySelector("button");
    if (button.disabled || draft.sending || owner !== auth.currentUser) return;
    const problem = more.querySelector(".error");
    problem.hidden = true;
    if (more.body.value.trim().length < 10) {
      problem.replaceChildren(ticketLabel("Enter at least 10 characters.", "Écrivez au moins 10 caractères."));
      problem.hidden = false;
      more.body.focus();
      return;
    }
    button.disabled = true;
    try {
      draft.sending = true;
      draft.body = more.body.value;
      replyDrafts.set(ticket.id, draft);
      if (draft.attempt?.body !== more.body.value) draft.attempt = { id: ticket.id, body: more.body.value, requestId: crypto.randomUUID() };
      more.body.readOnly = true;
      await api("POST", "/support/add", draft.attempt);
      if (owner !== auth.currentUser) return;
      replyDrafts.delete(ticket.id);
      status.textContent = ticketText("Saved. Check this request for replies.", "Message enregistré. Consultez cette demande pour lire les réponses.");
      refreshTickets();
    } catch (failure) {
      if (owner !== auth.currentUser) return;
      draft.sending = false;
      if (!more.isConnected) return refreshTickets();
      more.body.readOnly = false;
      problem.replaceChildren(ticketLabel(failure.problems?.body ?? failure.message, "Impossible de confirmer l’envoi. Vérifiez vos demandes avant de réessayer."));
      problem.hidden = false;
      button.disabled = false;
    }
  });
  return el("div", { className: "card" },
    el("div", { className: "row" }, el("strong", { textContent: ticket.subject }), el("span", { className: "pill" }, ticketState(ticket.status))),
    el("p", { className: "hint" }, ticketLabel("Request", "Demande"), " " + ticket.id, ticket.pressName ? " · " + ticket.pressName : ""),
    ...messages, ticketMail(ticket), more);
}

$("#help-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector("button[type=submit]");
  for (const p of form.querySelectorAll("[data-problem]")) p.hidden = true;
  button.disabled = true;
  // The same id on a retry, so pressing Send twice makes one request.
  form.dataset.requestId ||= crypto.randomUUID();
  try {
    const language = $("#reply-language").value;
    await api("POST", "/support/open", { language: language || undefined, shopId: form.shopId.value || undefined, subject: form.subject.value, body: form.body.value, requestId: form.dataset.requestId });
    status.textContent = ticketText(false, true) ? "Demande enregistrée. Consultez vos demandes pour lire la réponse." : "Request saved. Check your requests for replies.";
    const selected = form.shopId.value;
    form.reset();
    form.shopId.value = selected;
    $("#reply-language").value = language;
    updateHelpLink();
    delete form.dataset.requestId;
    refreshTickets();
  } catch (failure) {
    const problems = failure.problems ?? {};
    for (const [field, words] of Object.entries(problems)) {
      const p = form.querySelector(`[data-problem="${field}"]`);
      if (p) { p.textContent = words; p.hidden = false; }
    }
    if (!Object.keys(problems).length) showFailure(status, failure);
  } finally {
    button.disabled = false;
  }
});

// ── Account recovery (accounts/recovery.js) ──
const RECOVERY_WORDS = { waiting: "Waiting for a person to check", approved: "Approved, waiting", moving: "Moving now", denied: "Not moved", cancelled: "Stopped by the old address", withdrawn: "You withdrew it", applied: "Moved" };
const day = (at) => new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
$("#open-recovery").addEventListener("click", () => openRecovery().catch((failure) => { showFailure(status, failure); }));
$("#recovery-back").addEventListener("click", returnToAccount);

/** Someone asked to move THIS account away: say so first, with a way to stop it. */
async function loadRecoveryAlerts() {
  const user = auth.currentUser;
  const { againstMe } = await api("GET", "/recovery/mine");
  if (user !== auth.currentUser) return;
  $("#recovery-alerts").replaceChildren(...againstMe.map((request) => {
    const stop = el("button", { type: "button", className: "primary", textContent: dayText("Stop this request", "Bloquer cette demande") });
    stop.addEventListener("click", async () => {
      stop.disabled = true;
      try {
        await api("POST", "/recovery/cancel", { id: request.id });
        status.textContent = dayText("Stopped. Nothing has moved, and we’ve told our team.", "Demande bloquée. Aucun transfert effectué. Notre équipe a été avisée.");
        refreshRecovery();
      } catch (failure) {
        showFailure(status, failure);
        stop.disabled = false;
      }
    });
    const waiting = request.holdUntil ? ` It's approved and moves after ${day(request.holdUntil)} unless you stop it.` : "";
    return el("div", { className: "card warning", role: "alert" },
      el("strong", { textContent: dayText("Someone asked to move your account", "Quelqu’un demande le transfert de votre compte") }),
      el("p", { style: "margin:0", textContent: dayText(`${request.requesterEmail} asked on ${day(request.askedAt)} to move this account to their address.${waiting} If that wasn't you, stop it.`, request.requesterEmail + " a demandé le transfert de ce compte à son adresse le " + recoveryDate(request.askedAt) + "." + (request.holdUntil ? " Transfert approuvé, prévu après le " + recoveryDate(request.holdUntil) + "." : "") + " Si ce n’est pas vous, bloquez la demande.") }),
      el("div", { className: "row" }, stop));
  }));
}

async function openRecovery() {
  $("#view-recovery").lang = dayText("en", "fr-CA");
  const form = $("#recovery-form");
  for (const [selector, en, fr] of [
    ["#recovery-back", "← Your account", "← Votre compte"],
    ["#recovery-title", "Move your account to this address", "Transférer votre compte à cette adresse"],
    ["#view-recovery > .hint", "If you can no longer get into the email address your Colophon account used, we can move it to the one you're signed in with now. A person checks every request, we tell the old address, and nothing moves for three days after we approve it.", "Si vous n’avez plus accès à votre ancienne adresse courriel, vous pouvez demander le transfert de votre compte à l’adresse actuelle. Une personne vérifie chaque demande. Nous avisons l’ancienne adresse et attendons trois jours après l’approbation avant le transfert."],
    ["#recovery-form label:has(input)", "The email address you've lost", "Ancienne adresse courriel"],
    ["#recovery-form label:has(textarea)", "How can we check it's you?", "Comment pouvons-nous vérifier votre identité?"],
    ["#recovery-form button", "Ask to move my account", "Demander le transfert"],
    ["#view-recovery > h3", "Your requests", "Vos demandes"],
  ]) $(selector).firstChild.textContent = dayText(en, fr);
  form.details.placeholder = dayText("Your shop’s name, web address or a recent order. Leave out passwords and codes.", "Nom ou adresse Web de la boutique, ou commande récente. Omettez les mots de passe et les codes.");
  show("recovery");
  await loadRecoveries();
}

let recoveryLoad = 0;
async function loadRecoveries() {
  const user = auth.currentUser;
  const currentLoad = ++recoveryLoad;
  const box = $("#recoveries");
  const current = () => user && user === auth.currentUser && recoveryLoad === currentLoad;
  box.replaceChildren(el("p", { role: "status", textContent: dayText("Loading requests…", "Chargement des demandes…") }));
  try {
    const { asked } = await api("GET", "/recovery/mine");
    if (!current()) return;
    box.replaceChildren(...(asked.length ? asked.map(recoveryCard) : [el("p", { className: "empty", textContent: dayText("No requests yet.", "Aucune demande pour le moment.") })]));
  } catch {
    if (!current()) return;
    const retry = el("button", { type: "button", textContent: dayText("Try again", "Réessayer") });
    retry.addEventListener("click", loadRecoveries);
    box.replaceChildren(el("p", { role: "alert", textContent: dayText("We couldn’t load your request history.", "Impossible de charger l’historique de vos demandes.") }), retry);
  }
}

const recoveryDate = at => new Date(at).toLocaleString(dayText("en-CA", "fr-CA"), { dateStyle: "medium", timeStyle: "short" });
const recoveryFrench = { waiting: "En attente de vérification", approved: "Transfert approuvé, en attente", moving: "Transfert en cours", denied: "Transfert refusé", cancelled: "Annulée depuis l’ancienne adresse", withdrawn: "Demande retirée", applied: "Compte transféré" };

function recoveryCard(request) {
  const card = el("div", { className: "card" },
    el("div", { className: "row" }, el("strong", { textContent: request.oldEmail }), el("span", { className: "pill", textContent: dayText(RECOVERY_WORDS, recoveryFrench)[request.status] ?? request.status })),
    el("p", { className: "hint", textContent: dayText("Asked ", "Demande du ") + recoveryDate(request.askedAt) + (request.holdUntil && request.status === "approved" ? dayText(" · moves after ", " · transfert après le ") + recoveryDate(request.holdUntil) : "") }),
    request.reason ? el("p", { style: "margin:0", textContent: request.reason }) : null);
  if (request.status === "waiting" || request.status === "approved") {
    const withdraw = el("button", { type: "button", className: "ghost", textContent: dayText("Withdraw this request", "Retirer cette demande") });
    withdraw.addEventListener("click", async () => {
      withdraw.disabled = true;
      try {
        await api("POST", "/recovery/cancel", { id: request.id });
        status.textContent = dayText("Withdrawn.", "Demande retirée.");
        await loadRecoveries();
      } catch (failure) {
        showFailure(status, failure);
        withdraw.disabled = false;
      }
    });
    card.append(withdraw);
  }
  return card;
}

$("#recovery-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector("button[type=submit]");
  for (const p of form.querySelectorAll("[data-problem]")) p.hidden = true;
  button.disabled = true;
  try {
    await api("POST", "/recovery/ask", { oldEmail: form.oldEmail.value, details: form.details.value });
    status.textContent = dayText("Sent. We’ve emailed you a copy, and a person will look at it.", "Demande envoyée. Vous recevrez une copie par courriel. Une personne examinera votre demande.");
    form.reset();
    await loadRecoveries();
  } catch (failure) {
    const problems = failure.problems ?? {};
    for (const [field, words] of Object.entries(problems)) {
      const p = form.querySelector(`[data-problem="${field}"]`);
      if (p) { p.textContent = words; p.hidden = false; }
    }
    if (!Object.keys(problems).length) showFailure(status, failure);
  } finally {
    button.disabled = false;
  }
});

// ── Delete my account (accounts/deleteAccount.js) ──
$("#open-delete").addEventListener("click", () => openDelete().catch((failure) => { showFailure(status, failure); }));
$("#delete-back").addEventListener("click", returnToAccount);

async function openDelete() {
  const user = auth.currentUser;
  const { email, leaving, blockers } = await api("GET", "/accounts/delete-check");
  if (user !== auth.currentUser || $("#view-account").hidden) return;
  $("#view-delete").lang = dayText("en", "fr-CA");
  $("#delete-email").textContent = email;
  $("#delete-teams").textContent = leaving.length
    ? dayText("You leave these teams", "Vous quittez ces équipes") + " · " + leaving.map(shop => shop.pressName).join(", ")
    : blockers.length ? dayText("Resolve the ownership issues above first.", "Réglez d’abord les problèmes de propriété ci-dessus.")
      : dayText("You are not on any shop team.", "Vous ne faites partie d’aucune équipe.");
  const copyLink = shop => el("a", { className: "button ghost", href: billingDestination(shop.shopId, "#export-review", dayFrench),
    textContent: dayText("Review data export", "Consulter l’exportation des données") + " · " + shop.pressName });
  $("#delete-blockers").replaceChildren(...blockers.map(shop => {
    const card = el("div", { className: "card warning", role: "alert" },
      el("strong", { textContent: shop.pressName + " · " + (shop.making
        ? dayText("Setup in progress", "Création en cours") : dayText("You’re the only owner", "Vous êtes la seule personne propriétaire")) }),
      el("p", { textContent: shop.making
        ? dayText("Wait until setup finishes, then add another owner or close the shop.", "Attendez la fin de la création, puis ajoutez un autre propriétaire ou fermez la boutique.")
        : dayText("Add another owner in Team or close the shop, then return to your account.", "Ajoutez un autre propriétaire dans Équipe ou fermez la boutique, puis revenez à votre compte.") }));
    const owned = myShops.find(item => item.shopId === shop.shopId && item.role === "owner");
    if (!shop.making && owned) {
      const team = el("button", { type: "button", textContent: dayText("Manage team", "Gérer l’équipe") });
      team.addEventListener("click", () => openTeam(owned, "delete").catch(error => showFailure(status, error)));
      card.append(el("div", { className: "cp-actions" }, team, copyLink(shop),
        el("a", { className: "button ghost", href: closeShopLink(owned), textContent: dayText("Review shop closure", "Consulter les étapes de fermeture") })));
    }
    return card;
  }));
  $("#delete-copies").replaceChildren(...leaving.filter(shop => shop.role === "owner").map(copyLink));
  deleteBlocked = blockers.length > 0;
  $("#delete-form").reset();
  matchDeleteEmail();
  show("delete");
}

// The red button wakes only once the typed address matches the account's (and nothing blocks the delete).
let deleteBlocked = true;
let deletingAccount = false;
function matchDeleteEmail() {
  const typed = $("#delete-form").confirmEmail.value.trim().toLowerCase();
  $("#delete-submit").disabled = deletingAccount || deleteBlocked || !typed || typed !== $("#delete-email").textContent.trim().toLowerCase();
}
$("#delete-form").confirmEmail.addEventListener("input", matchDeleteEmail);

$("#delete-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  matchDeleteEmail();
  if ($("#delete-submit").disabled || $("#view-delete").hidden || !auth.currentUser) return;
  const user = auth.currentUser;
  deletingAccount = true;
  matchDeleteEmail();
  try {
    await api("POST", "/accounts/delete-me", { confirmEmail: form.confirmEmail.value });
    if (user !== auth.currentUser) return;
    await signOut(auth).catch(() => {});
    show("signin");
    status.textContent = dayText("Your account is deleted.", "Votre compte a été supprimé.");
  } catch (failure) {
    if (user === auth.currentUser) showFailure(status, failure);
  } finally {
    deletingAccount = false;
    matchDeleteEmail();
  }
});

// ── Where to start ──
async function openShops() {
  show("loading");
  const user = auth.currentUser;
  try {
    await loadShops();
  } catch (failure) {
    if (auth.currentUser !== user) return;
    showFailure($("#error-words"), failure);
    show("error");
  }
}
$("#retry").addEventListener("click", async () => { await openShops(); openHelpFromLink(); });

onAuthStateChanged(auth, async (user) => {
  ready = false;
  recentTasks = [];
  indexTasks([]);
  replyDrafts.clear();
  ticketLoad++;
  configureDay([]);
  accountNavigation(user, () => signOut(auth));
  if (!user) {
    status.textContent = "";
    myShops = [];
    delete $("#reply-language").dataset.initialized;
    current = null;
    for (const form of document.querySelectorAll("main form")) form.reset();
    $("#setup-key").textContent = "";
    $("#setup-link").removeAttribute("href");
    $("#setup-qr").replaceChildren();
    setupSecret = null;
    delete $("#help-form").dataset.requestId;
    for (const id of ["shops", "tickets", "recoveries", "recovery-alerts", "access-requests", "support-history"]) $("#" + id).replaceChildren();
    return show("signin");
  }
  show("loading");
  const invite = stored(INVITE_KEY);
  if (invite) {
    try {
      await api("POST", "/accounts/accept", { invite });
      status.textContent = "You've joined the team.";
      store(INVITE_KEY, "");
    } catch (failure) {
      showFailure(status, failure);
      // Keep it only when signing in with another address could still accept it.
      if (!/Sign in with that address/.test(failure.message)) store(INVITE_KEY, "");
    }
  }
  await openShops();
  openHelpFromLink();
});

// ── Colophon support asks before making changes (plan 19.6): approve or decline, and the shop's past support visits. ──
function loadAccessRequests() {
  const owned = myShops.filter((shop) => shop.role === "owner" && shop.status === "live");
  const alerts = $("#access-requests");
  const history = $("#support-history");
  alerts.replaceChildren();
  history.replaceChildren();
  for (const shop of owned) {
    // Separate targets let each shop finish or retry independently.
    const pending = el("div");
    const past = el("div");
    alerts.append(pending);
    history.append(past);
    async function refresh() {
      try {
        const { requests, visits } = await api("GET", "/account/access-requests?shopId=" + encodeURIComponent(shop.shopId));
        const waiting = requests.filter((request) => request.status === "waiting");
        pending.replaceChildren(...(waiting.length ? [accessCard(shop, waiting, [], refresh)] : []));
        past.replaceChildren(...(visits.length ? [accessCard(shop, [], visits, refresh)] : []));
      } catch {
        for (const target of [pending, past]) target.replaceChildren(retryPanel("support access for " + shop.pressName, refresh));
      }
    }
    refresh();
  }
}

function translateAccess() {
  for (const node of document.querySelectorAll("#access-requests .ticket-label")) {
    const labels = ticketLabels.get(node);
    if (labels) node.textContent = dayText(...labels);
  }
}
function accessCard(shop, waiting, visits, refresh) {
  const accessLabel = (en, fr) => {
    const node = ticketLabel(en, fr);
    node.textContent = dayText(en, fr);
    return node;
  };
  const asks = waiting.map((request) => {
    const answer = (approve) => async (event) => {
      event.currentTarget.disabled = true;
      try {
        await api("POST", "/account/access-requests/answer", { id: request.id, approve });
        status.textContent = approve
          ? dayText(`Approved. ${request.by} can open ${shop.pressName}'s admin once, for 30 minutes, within the day. It goes in your shop's log.`, "Accès autorisé pour " + request.by + " dans " + shop.pressName + ". Une seule session de 30 minutes dans les 24 heures, consignée dans le journal de la boutique.")
          : dayText("Declined. Nobody can make changes in your shop on that request.", "Accès refusé. Cette demande ne permet aucune modification.");
      } catch (failure) {
        showFailure(status, failure);
      }
      await refresh();
    };
    const yes = el("button", { type: "button", className: "primary" }, accessLabel("Approve", "Autoriser"));
    yes.addEventListener("click", answer(true));
    const no = el("button", { type: "button" }, accessLabel("Decline", "Refuser"));
    no.addEventListener("click", answer(false));
    return el("div", { className: "card warning", role: "alert" },
      el("strong", {}, accessLabel(`Colophon support asks to make changes in ${shop.pressName}`, "Le soutien Colophon demande à modifier " + shop.pressName)),
      el("p", { style: "margin:0" }, accessLabel(`${request.by} would like to open your admin for 30 minutes, able to make changes.${request.reason ? ` Why: ${request.reason}.` : ""} Answer by ${day(request.expiresAt)}; nothing changes unless you say yes.`,
        request.by + " demande un accès de 30 minutes à votre administration avec droit de modification." +
        (request.reason ? " Motif : " + request.reason + "." : "") + " Répondez avant le " +
        new Date(request.expiresAt).toLocaleString("fr-CA", { dateStyle: "medium", timeStyle: "short" }) +
        ". Aucune modification sans votre autorisation.")),
      el("div", { className: "row" }, yes, no));
  });
  const visitList = visits.length
    ? el("ul", { className: "list" }, ...visits.map(visit => {
      const line = (locale, mode) => new Date(visit.at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) +
        " · " + visit.by + " · " + mode + (visit.reason ? " · " + visit.reason : "");
      return el("li", { className: "hint" }, ticketLabel(
        line("en-CA", visit.mode === "edit" ? "made changes" : "looked only"),
        line("fr-CA", visit.mode === "edit" ? "modifications" : "consultation seulement")));
    }))
    : null;
  if (asks.length) return el("div", { className: "stack" }, ...asks);
  return el("div", { className: "card stack" },
    el("h3", {}, shop.pressName, ticketLabel(" — support visits", " — visites du soutien")),
    visitList ? el("p", { className: "hint", style: "margin:0" }, ticketLabel("The last visits from Colophon support, newest first:", "Visites du soutien Colophon, de la plus récente à la plus ancienne")) : null,
    visitList);
}

// ── All your data (plan 19.16): every file of the shop and stockroom, with a link emailed to the owner. Once a day. ──
function dataButton(shop) {
  const data = el("button", { type: "button", className: "ghost", textContent: dayText("Download all your data", "Télécharger toutes vos données") });
  data.addEventListener("click", async () => {
    // What the copy holds follows the plan: a press with the stockroom alone has no website orders or customers.
    // An app the plan dropped stays in the copy while its 90 days to download last (shop.closed).
    const has = (app) => shop.plan !== (app === "shop" ? "stockroom" : "shop") || (shop.closed ?? []).some((c) => c.app === app);
    const user = auth.currentUser;
    if (!user || data.disabled) return;
    const what = !has("shop") ? dayText("catalogue, stock, sales and settings", "catalogue, stocks, ventes et paramètres")
      : !has("stockroom") ? dayText("catalogue, orders, customers and settings", "catalogue, commandes, clientèle et paramètres")
        : dayText("catalogue, orders, customers, stockroom and settings", "catalogue, commandes, clientèle, stocks et paramètres");
    if (!await ask({
      title: dayText("Download a copy of ", "Télécharger une copie de ") + shop.pressName + (dayFrench ? " ?" : "?"),
      text: what[0].toUpperCase() + what.slice(1) + ". " + dayText(
        "We email the owner a link that works for seven days. You can ask once a day.",
        "Nous envoyons au propriétaire un lien valide sept jours. Une demande par jour est permise."),
      ok: dayText("Email the link", "Envoyer le lien"), cancel: dayText("Cancel", "Annuler"),
    })) return;
    if (user !== auth.currentUser || data.disabled) return;
    data.disabled = true;
    status.textContent = dayText("Gathering your data…", "Préparation de vos données…");
    try {
      const { emailedTo } = await api("POST", "/account/export", { shopId: shop.shopId });
      if (user !== auth.currentUser) return;
      status.textContent = dayText("Download link sent for seven days to ", "Lien de téléchargement valide sept jours envoyé à ") + emailedTo + ".";
    } catch (failure) {
      if (user !== auth.currentUser) return;
      status.textContent = failure.status === 429
        ? dayText("A copy was already requested. ", "Une copie a déjà été demandée. ")
        : dayText(failure.message, "Impossible de préparer la copie. Réessayez ou demandez de l’aide.") + " ";
      status.append(el("a", { href: billingDestination(shop.shopId, "#export-review", dayFrench),
        textContent: dayText("Check export status", "Vérifier l’état de l’exportation") }));
    } finally { data.disabled = false; }
  });
  return data;
}
