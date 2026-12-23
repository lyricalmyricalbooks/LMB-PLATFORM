// "Keep this shop" (item 30, 22 December 2026): someone who saw their own shop on see-your-shop/ signs up with it. The
// sign-in step says what comes along and shows that shop beside the form; what they sell and its name start filled in;
// and once they're signed in, their products are read again from the old address and kept for the new shop (bring.js).
// Nothing here can stop a sign-up: a shop that can't be read again is simply brought in later, from inside the shop.
import { keepFile } from "./bring.js";
import { forgetLook, lookPreview, readLook } from "../see-your-shop/look.js";

const KEEP = "colophon-keep";
/** The shop being kept: only when they pressed Keep this shop (kept for the tab, as the email step can come back on a new page). */
export function keptShop(search, local, session) {
  try {
    if (new URLSearchParams(search).get("keep") === "1") session.setItem(KEEP, "1");
    return session.getItem(KEEP) === "1" ? readLook(local) : null;
  } catch { return null; }
}
export function doneKeeping(local, session) {
  forgetLook(local);
  try { session.removeItem(KEEP); } catch { /* storage is off */ }
}

/** What comes along, in one line: only what really does. */
export function keptWords(look, { french = false, trialDays = 14, opening = true } = {}) {
  const t = (en, fr) => (french ? fr : en);
  const n = `${look.count}${look.more ? "+" : ""}`;
  return [
    look.address && look.products.length ? (look.count === 1 ? t("1 product", "1 produit") : t(`${n} products`, `${n} produits`)) : "",
    look.starterName ? t(`the ${look.starterName} website`, `le modèle ${look.starterName}`) : "",
    opening ? t(`${trialDays} days free`, `${trialDays} jours gratuits`) : t("no trial used yet", "l’essai n’est pas commencé"),
    t("no card needed", "aucune carte requise"),
  ].filter(Boolean).join(" · ");
}

/** Puts their shop on the sign-in step (join/index.html): the words, the way back, and the shop in place of the Home. */
export function drawKept(doc, look, french) {
  const t = (en, fr) => (french ? fr : en);
  const make = (tag, className = "", text = "") => Object.assign(doc.createElement(tag), { className, textContent: text });
  const view = doc.getElementById("view-in");
  view.querySelector("h1").textContent = t("Keep this shop", "Garder cette boutique");
  view.querySelector(".sub").textContent = t(`${look.name} is saved for you. Sign up and carry on from here.`, `${look.name} vous attend. Inscrivez-vous et continuez à partir d’ici.`);
  const line = make("p", "fd-kept-line");
  const words = (facts) => { line.textContent = keptWords(look, { french, ...facts }); };
  words({});
  const back = make("a", "lnk", t("Back to my shop", "Retour à ma boutique"));
  back.href = `/see-your-shop/?lang=${french ? "fr" : "en"}`;
  view.querySelector(".f").append(line, back);
  const box = make("div", "fd-kept"), bar = make("div", "fd-kept-bar", look.host || look.name), shop = make("div", "fd-kept-view");
  const frame = make("iframe");
  frame.title = look.name;
  frame.inert = true;
  frame.tabIndex = -1;
  if (look.starter) frame.src = lookPreview({ starter: look.starter, style: look.style, french });
  shop.append(frame);
  box.append(bar, shop);
  doc.getElementById("beside").append(box);
  new ResizeObserver(() => { const s = shop.clientWidth / 1280; frame.style.transform = `scale(${s})`; frame.style.height = `${shop.clientHeight / (s || 1)}px`; }).observe(shop);
  return { words };
}

/**
 * Reads the old shop again as the signed-in owner and keeps its products for the new shop. Resolves to true when the
 * file is kept (or one already is), false when it couldn't be: never throws.
 */
export async function bringProducts({ look, press, api, send = fetch }) {
  if (!look?.address || !look.products.length || press?.status !== "setup") return false;
  if (press.stagedImport) return true;
  try {
    const { host, csv, products } = await api("POST", "/press/old-shop", { pressId: press.pressId, address: look.address });
    if (!csv || !(products > 0)) return false;
    await keepFile({ name: `${host} products.csv`, csv, rows: products, press, api, send });
    return true;
  } catch { return false; }
}
