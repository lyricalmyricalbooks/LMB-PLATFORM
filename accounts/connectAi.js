// The page an owner's own Claude or ChatGPT sends them to (accounts/connect-ai.html), with the standard sign-in words in
// the address: redirect_uri, state, code_challenge, code_challenge_method. The owner picks a shop and says yes, and goes
// back to their AI with a one-time code. The server (services/helper/ownAi.js) checks everything again.
import { API_BASE, FIREBASE_SDK, PLATFORM_FIREBASE } from "../signup/config.js";
import { deviceId } from "../signup/device.js";
import { CONNECT_AI_FR, localizePage } from "./pageFrench.js";

const { initializeApp } = await import(`${FIREBASE_SDK}/firebase-app.js`);
const { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup } = await import(`${FIREBASE_SDK}/firebase-auth.js`);

const auth = getAuth(initializeApp(PLATFORM_FIREBASE));
const $ = (selector) => document.querySelector(selector);
const status = $("#status");
const { t } = localizePage(CONNECT_AI_FR);
const params = new URLSearchParams(location.search);
const ask = {
  shopId: "", returnAddress: params.get("redirect_uri") ?? "", challenge: params.get("code_challenge") ?? "", method: params.get("code_challenge_method") ?? "",
};
const state = params.get("state") ?? undefined;
let blocked = false;

/** Shows one view. Focus moves only when something went wrong, so an owner arriving from their AI isn't jumped around. */
function show(view, { focus = false } = {}) {
  for (const section of document.querySelectorAll("main > section, main > form")) section.hidden = section.id !== `view-${view}`;
  if (focus) $(`#view-${view} h2`)?.focus?.();
}

function fail(message) {
  $("#error-words").textContent = message;
  show("error", { focus: true });
}

async function api(path, body) {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : "";
  const response = await fetch(`${API_BASE}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}`, "X-Device-Id": deviceId() } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const answer = await response.json().catch(() => ({ ok: false, message: t("We couldn't reach Colophon. Check your connection and try again.") }));
  if (!response.ok || answer.ok === false) throw new Error(answer.message || t("Something went wrong."));
  return answer;
}

/** No shop in the link: the one shop this person owns, or a choice between them. Answers false while they choose. */
async function pickShop() {
  const { shops } = await api("/accounts/shops");
  const owned = (shops ?? []).filter((shop) => shop.role === "owner");
  if (!owned.length) throw new Error(t("Only a shop's owner can connect an AI. Ask your shop's owner to do it."));
  if (owned.length === 1) {
    ask.shopId = owned[0].shopId;
    return true;
  }
  const box = $("#shops");
  box.replaceChildren(box.querySelector("legend"), ...owned.map((shop, i) => {
    const label = Object.assign(document.createElement("label"), { className: "choice" });
    label.append(
      Object.assign(document.createElement("input"), { type: "radio", name: "shopId", value: shop.shopId, checked: i === 0 }),
      Object.assign(document.createElement("strong"), { textContent: shop.pressName || shop.shopId }),
      ...(shop.freeAddress || shop.siteUrl ? [Object.assign(document.createElement("span"), { textContent: String(shop.freeAddress || shop.siteUrl).replace(/^https:\/\//, "") })] : []),
    );
    return label;
  }));
  show("pick", { focus: true });
  return false;
}

async function load() {
  if (!ask.returnAddress || !ask.challenge) return fail(t("This link is missing something. Go back to your AI and connect again."));
  show("loading");
  try {
    if (!ask.shopId && !(await pickShop())) return;
    const { app, shopName, problem } = await api("/ai/preview", ask);
    document.title = t("Connect {app} · Colophon", { app: app.name });
    $("#shop-name").textContent = shopName;
    $("#title").textContent = t("Connect {app}", { app: app.name });
    $("#goes-to").textContent = app.local ? t("Connects {app} on this computer.", { app: app.name }) : t("Takes you back to {site}.", { site: app.goesTo });
    $("#problem").textContent = problem ? t(problem) : "";
    $("#problem").hidden = !problem;
    for (const line of document.querySelectorAll(".ins-foot")) line.hidden = Boolean(problem);
    // The owner puts it right in their shop, then comes back to this page.
    blocked = Boolean(problem);
    $("#approve").textContent = problem ? t("Check again") : t("Connect");
    show("ask");
  } catch (failure) {
    fail(t(failure.message));
  }
}

$("#approve").addEventListener("click", async () => {
  if (blocked) return load();
  const button = $("#approve");
  button.disabled = true;
  status.textContent = t("Connecting…");
  try {
    const { redirect } = await api("/ai/approve", { ...ask, state });
    status.textContent = t("Connected. Taking you back…");
    location.assign(redirect);
  } catch (failure) {
    button.disabled = false;
    status.textContent = "";
    fail(t(failure.message));
  }
});

$("#google").addEventListener("click", async () => {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (error) {
    if (error?.code !== "auth/popup-closed-by-user") status.textContent = t("Google sign-in didn't finish. Try again, or use an email link from your shops page.");
  }
});
$("#retry").addEventListener("click", () => load());
$("#view-pick").addEventListener("submit", (event) => {
  event.preventDefault();
  ask.shopId = String(new FormData(event.target).get("shopId") ?? "");
  if (ask.shopId) load();
});

onAuthStateChanged(auth, (user) => (user ? load() : show("signin")));
