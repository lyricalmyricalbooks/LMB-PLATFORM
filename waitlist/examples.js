// An isolated illustration. No checkout, account, storage or inventory calls.
import { PLANS_URL, SIGNUP_URL } from "./config.js";
import { loadPricing } from "./pricing.js";

const fr = document.documentElement.lang === "fr-CA";
const t = (en, french) => fr ? french : en;
const area = document.querySelector("#examples");
const cases = [
  ["bookshops", t("Bookshop", "Librairie"), "Éditions du Parc", t("Field Guide · Paperback", "Guide de terrain · Broché"), 24, 8,
    t("Sell a copy at a fair", "Vendre un exemplaire au salon")],
  ["retail", t("Retail", "Commerce"), "Atelier Lac", t("Ceramic bowl · Sage", "Bol en céramique · Sauge"), 36, 5,
    t("Sell a bowl in store", "Vendre un bol en boutique")],
  ["services", t("Services", "Services"), "Studio Lune", t("Pottery class · 60 min", "Cours de poterie · 60 min"), 45, 4,
    t("Reserve a place", "Réserver une place")],
];
const PHOTOS = { bookshops: "book.webp", retail: "bowl.webp", services: "class.webp" };
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
function examples() {
  const options = element("div", "", "example-options");
  options.setAttribute("role", "group");
  options.setAttribute("aria-label", t("Business type", "Type d’entreprise"));
  const panel = element("div", "", "example-panel");
  const about = element("div", "", "example-about"), aboutWords = element("div"), photo = element("img");
  photo.alt = "";
  photo.width = photo.height = 240;
  const name = element("h3"), item = element("p"), guide = element("a");
  about.append(photo, aboutWords);
  aboutWords.append(element("small", t("Sample business · CAD", "Entreprise fictive · $ CA")), name, item, guide);
  const stats = element("div", "", "example-stats");
  stats.setAttribute("role", "status");
  stats.setAttribute("aria-atomic", "true");
  const actions = element("div", "", "example-options");
  const apply = element("button"), reset = element("button", t("Reset", "Réinitialiser"));
  actions.append(apply, reset);
  panel.append(about, stats, actions);
  let active = 0, sold = 0;
  const currency = new Intl.NumberFormat(fr ? "fr-CA" : "en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
  function render() {
    const [key, label, shop, product, price, count, action] = cases[active];
    [...options.children].forEach((button, i) => button.setAttribute("aria-pressed", String(i === active)));
    photo.src = new URL("./pictures/" + PHOTOS[key], import.meta.url).href;
    name.textContent = shop;
    item.textContent = product + " · " + currency.format(price);
    guide.textContent = t("Explore", "Découvrir") + " · " + label + " →";
    guide.href = (fr ? "/fr/" : "/") + key + (!fr && key === "services" ? "" : "/");
    apply.textContent = action;
    apply.setAttribute("aria-disabled", String(sold === count));
    reset.disabled = sold === 0;
    const metric = (label, value) => {
      const box = element("div");
      box.append(element("small", label), element("strong", String(value)));
      return box;
    };
    stats.replaceChildren(
      metric(key === "services" ? t("Places left", "Places libres") : t("Available online", "En ligne"), count - sold),
      metric(key === "services" ? t("Bookings", "Réservations") : t("Sold", "Vendus"), sold),
      metric(t("Sales", "Ventes"), currency.format(sold * price))
    );
  }
  cases.forEach((row, i) => {
    const button = element("button", row[1]);
    button.onclick = () => { if (active !== i) { active = i; sold = 0; render(); } };
    options.append(button);
  });
  apply.onclick = () => { if (sold < cases[active][5]) { sold++; render(); } };
  reset.onclick = () => { sold = 0; render(); };
  render();
  area.append(options, panel);
  area.hidden = false;
}
if (area) examples();

export const homePricing = loadPricing({ fetch, url: PLANS_URL });
function showOffer(plans) {
  if (!plans || !SIGNUP_URL) return;
  const prices = ["CAD", "USD"].map(code => plans.fees?.[code]?.feeCents);
  if (prices.every(n => Number.isSafeInteger(n) && n >= 0)) {
    const format = (n, code) => (fr ? "" : "$") + (n / 100).toLocaleString(fr ? "fr-CA" : "en-CA", { maximumFractionDigits: 2 }) + (fr ? " $ " : " ") + code;
    document.querySelector("#home-price").textContent = format(prices[0], "CAD") + t(" or ", " ou ") + format(prices[1], "USD") + t(" per month + usage →", " par mois + utilisation →");
  }
  if (!fr) return;
  const link = document.querySelector("#fr-start");
  const signup = new URL(SIGNUP_URL, document.baseURI);
  signup.searchParams.set("lang", "fr");
  link.href = signup.href;
  link.textContent = plans.openingAvailable !== false ? "Commencer" : "Préparer ma boutique";
  const trial = Number.isInteger(plans.trialDays) && plans.trialDays > 0 ? "Essai gratuit de " + plans.trialDays + " jours sans carte de crédit." : "";
  document.querySelector("#fr-note").textContent = (plans.openingAvailable !== false ? "" : "La création de boutiques est suspendue. Vous pouvez enregistrer vos renseignements sans démarrer l’essai. ") + trial;
}
homePricing.then(showOffer).catch(() => { /* Static price links stay available offline. */ });
