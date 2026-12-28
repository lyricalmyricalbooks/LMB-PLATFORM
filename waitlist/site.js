// The public website's one script (site/pages/ draws the pages). The pages read right without it: it puts the prices
// right if the control room's differ from the built ones, swaps the last tile for the waitlist while sign-up is closed,
// says so when making new shops is paused, and works the menu and the Helper's examples.
import { PLANS_URL, SAMPLE_PRESS_URL, SIGNUP_URL, WAITLIST_FIREBASE } from "./config.js";
import { campaignIn, countVisit } from "./visit.js";
import { EMAIL } from "./frontPage.js";
import { amounts, loadPlans, statusOf } from "./pricing.js";

const french = document.documentElement.lang === "fr-CA";
const t = (en, fr) => (french ? fr : en);
const $ = (id) => document.getElementById(id);
countVisit();

// ── One line from Colophon across the top (control room › Messages › On your website). Nothing is up: the page as built. ──
fetch("/api/site-line").then((answer) => (answer.ok ? answer.json() : null)).then((answer) => {
  const said = answer?.line?.[french ? "fr" : "en"];
  const bar = document.querySelector(".bar");
  if (!said?.words || !bar) return;
  const line = document.createElement("p");
  line.className = `say ${{ sky: "sky", lilac: "lil", apricot: "apr" }[answer.line.tint] ?? "mint"}`;
  line.append(Object.assign(document.createElement("span"), { textContent: said.words }));
  // Only ever one of our own pages.
  if (said.label && /^\/(?!\/)/.test(said.href ?? "")) line.append(Object.assign(document.createElement("a"), { href: said.href, textContent: said.label }));
  bar.before(line);
}).catch(() => {});

// ── The menu on a phone: closes on Escape and on a press anywhere else ──
const menu = document.querySelector(".menu");
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menu?.open) return;
  menu.open = false;
  menu.querySelector("summary").focus();
});
document.addEventListener("click", (event) => { if (menu?.open && !menu.contains(event.target)) menu.open = false; });

// ── The Helper's examples ──
for (const section of document.querySelectorAll("[data-asks]")) {
  const buttons = [...section.querySelectorAll("[data-ask]")];
  for (const button of buttons) button.addEventListener("click", () => {
    for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
    for (const picture of section.querySelectorAll("[data-answer]")) picture.hidden = picture.dataset.answer !== button.dataset.ask;
  });
}

// ── Shops whose owners said yes to being shown (control-room/marketing.js). Nothing shows until there is one. ──
const stories = $("stories");
if (stories) fetch(stories.dataset.from).then((answer) => (answer.ok ? answer.json() : null)).then((answer) => {
  const node = (tag, props, ...kids) => { const made = Object.assign(document.createElement(tag), props); made.append(...kids); return made; };
  const shown = (answer?.stories ?? []).filter((story) => story.words && story.name).slice(0, 3);
  if (!shown.length) return;
  stories.querySelector("div").replaceChildren(...shown.map((story) => {
    const name = story.url?.startsWith("https://") ? node("a", { href: story.url, textContent: story.name }) : story.name;
    const who = node("figcaption", {}, name, node("span", { textContent: [story.person, story.place].filter(Boolean).join(", ") }));
    const picture = story.picture ? [node("img", { src: story.picture, alt: t(`The website of ${story.name}`, `Le site de ${story.name}`), loading: "lazy", width: 800, height: 560 })] : [];
    return node("figure", { className: "t" }, ...picture, node("div", {}, node("blockquote", { textContent: t(`“${story.words}”`, `« ${story.words} »`) }), who));
  }));
  stories.hidden = false;
}).catch(() => {}); // Without an answer the page is as built.

// ── What the platform says now ──
if (PLANS_URL && SIGNUP_URL) loadPlans({ fetch, url: campaignIn(location.search) ? `${PLANS_URL}?go=${campaignIn(location.search)}` : PLANS_URL }).then((plans) => {
  if (!plans) return; // No answer: the page as built.
  showPrices(plans);
  const status = statusOf(plans, document.body.dataset.kind);
  if (status === "closed") showWaitlist();
  for (const note of document.querySelectorAll("[data-paused]")) note.hidden = status !== "paused";
});

function showPrices(plans) {
  const { words, shares } = amounts(plans, french);
  // The pages with sliders work their own totals out from the same fee.
  document.dispatchEvent(new CustomEvent("colophon:plans", { detail: plans }));
  for (const spot of document.querySelectorAll("[data-price]")) if (words[spot.dataset.price]) spot.textContent = words[spot.dataset.price];
  for (const bar of document.querySelectorAll("[data-bar]")) if (shares[bar.dataset.bar] !== undefined) bar.style.setProperty("--r", shares[bar.dataset.bar]);
  if (Number.isInteger(plans.trialDays) && plans.trialDays > 0) for (const spot of document.querySelectorAll("[data-days]")) spot.textContent = plans.trialDays;
}

// ── The waitlist, while sign-up is closed ──
function showWaitlist() {
  if (!$("start-closed")) return;
  $("start-open").hidden = true;
  $("start-closed").hidden = false;
  $("start-title").textContent = t("Be the first to know", "Soyez parmi les premiers");
  for (const link of document.querySelectorAll("[data-start]")) {
    link.textContent = t("Join the waitlist", "Liste d’attente");
    link.href = "#start-email";
  }
}

const form = $("waitlist");
if (form) {
  const input = $("start-email");
  const error = $("start-error");
  const status = $("start-status");
  const button = form.querySelector("button");
  const fail = (message) => {
    status.textContent = "";
    Object.assign(error, { textContent: message, hidden: false });
    input.setAttribute("aria-invalid", "true");
    input.focus();
  };
  input.addEventListener("input", () => { error.hidden = true; input.removeAttribute("aria-invalid"); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = input.value.trim();
    if (!EMAIL.test(email)) return fail(t("Enter a working email address.", "Entrez une adresse courriel valide."));
    if (!WAITLIST_FIREBASE.projectId) return fail(t("The waitlist opens soon. Please check back in a few days.", "La liste d’attente ouvre bientôt. Revenez dans quelques jours."));
    error.hidden = true;
    button.disabled = true;
    status.textContent = t("Adding you…", "Un instant…");
    try {
      const [{ handleSignup }, { firestoreStore }] = await Promise.all([import("./signup.js"), import("./firestoreStore.js")]);
      const result = await handleSignup({ email, website: form.website.value, source: location.search.slice(1) || "direct" }, { store: firestoreStore(WAITLIST_FIREBASE) });
      if (result.status !== 200) return fail(french ? "Votre courriel n’a pas pu être ajouté. Vérifiez-le et réessayez." : result.body.message);
      form.reset();
      status.textContent = t("You're on the list. We'll be in touch.", "Vous êtes sur la liste. Nous vous écrirons.");
    } catch {
      fail(t("That didn't go through. Please try again in a minute.", "Cela n’a pas fonctionné. Réessayez dans une minute."));
    } finally {
      button.disabled = false;
    }
  });
}

// ── The sample shop anyone can try, once it has an address ──
if (SAMPLE_PRESS_URL && $("sample-press")) {
  $("sample-press").querySelector("a").href = SAMPLE_PRESS_URL;
  $("sample-press").hidden = false;
}
