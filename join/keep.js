// "Keep this shop" (item 30, 22 December 2026): someone who saw their own shop on see-your-shop/ signs up with it. The
// sign-in step shows that shop beside the form and what comes along; the brand questions start filled in; and once
// they're signed in, their products are read again from the old address and kept as the new shop's product file, the
// same file "Bring your shop with you" keeps (signup/frontDoor.js startImport, keepImport). Nothing here can stop a
// sign-up: a shop that can't be read again is simply brought in later, from the setup guide.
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

/** What comes along, as the ticks say it: only what really does. */
export function keptTicks(look, { french = false, trialDays = 14, opening = true } = {}) {
  const t = (en, fr) => (french ? fr : en);
  const n = `${look.count}${look.more ? "+" : ""}`;
  return [
    look.address && look.products.length ? [look.count === 1 ? t("1 product", "1 produit") : t(`${n} products`, `${n} produits`), t("with names, prices and photos", "avec noms, prix et photos")]
      : [look.name, t("your shop’s name", "le nom de votre boutique")],
    ...(look.starterName ? [[t(`The ${look.starterName} website`, `Le modèle ${look.starterName}`), t("you can switch any time", "vous pouvez en changer en tout temps")]] : []),
    opening ? [t(`${trialDays} days free`, `${trialDays} jours gratuits`), t("no card needed", "aucune carte requise")]
      : [t("Saved for later", "Gardée pour plus tard"), t("your trial starts when your shop is created", "l’essai commence à la création de votre boutique")],
  ];
}

/** Draws the sign-in step's version of the page (join/index.html .fd-kept). */
export function drawKept(doc, look, french) {
  const t = (en, fr) => (french ? fr : en);
  const make = (tag, className = "", text = "") => Object.assign(doc.createElement(tag), { className, textContent: text });
  const main = doc.getElementById("main");
  main.dataset.keep = "";
  const head = make("div", "fd-kept-head");
  head.append(make("h1", "", t("Keep this shop", "Garder cette boutique")), make("p", "cp-lede", t(`${look.name} is saved for you. Sign up and carry on from here.`, `${look.name} vous attend. Inscrivez-vous et continuez à partir d’ici.`)));
  main.querySelector(".fd-left").prepend(head);
  // The brand questions, for someone whose shop is already seen: what's filled in, and what waits inside.
  main.querySelector(".fd-left > h1").textContent = t("Check what we filled in", "Vérifiez ce que nous avons rempli");
  doc.getElementById("story-lede").textContent = t("A few quick answers and your shop is made.", "Quelques réponses et votre boutique est créée.");
  const [, look2, last] = main.querySelectorAll(".fd-next li > div");
  const bringing = look.address && look.products.length;
  look2.replaceChildren(make("b", "", t("It opens in the website you chose", "Elle s’ouvre dans le modèle choisi")), make("small", "", t("Change it any time.", "Vous pouvez en changer en tout temps.")));
  if (bringing) last.replaceChildren(make("b", "", t("Your products are waiting inside", "Vos produits vous attendent")), make("small", "", t("Look them over, then open.", "Vérifiez-les, puis ouvrez.")));
  // "Or use your email" says both words the sign-in step has.
  main.querySelector("#view-email .or").hidden = true;
  const label = main.querySelector("#email-form label");
  label.firstChild.textContent = t("Or use your email", "Ou utilisez votre courriel");
  label.querySelector("input").placeholder = t("you@example.com", "vous@example.com");
  const list = make("ul", "fd-kept-ticks");
  const ticks = (facts) => list.replaceChildren(...keptTicks(look, { french, ...facts }).map(([title, line]) => {
    const row = make("li"), words = make("div");
    words.append(make("b", "", title), make("small", "", line));
    row.append(words);
    return row;
  }));
  ticks({});
  const back = make("a", "fd-kept-back", t("Back to my shop", "Retour à ma boutique"));
  back.href = `/see-your-shop/?lang=${french ? "fr" : "en"}`;
  main.querySelector(".fd-step").after(list, back);
  const panel = make("aside", "fd-kept"), win = make("div", "fd-kept-win"), bar = make("div", "fd-kept-bar", look.host || look.name), view = make("div", "fd-kept-view");
  panel.setAttribute("aria-label", t("Your shop on Colophon", "Votre boutique sur Colophon"));
  const frame = make("iframe");
  frame.title = look.name;
  frame.inert = true;
  frame.tabIndex = -1;
  if (look.starter) frame.src = lookPreview({ starter: look.starter, style: look.style, french });
  view.append(frame);
  win.append(bar, view);
  panel.append(win);
  main.append(panel);
  new ResizeObserver(() => { frame.style.transform = `scale(${view.clientWidth / 1280})`; }).observe(view);
  return { ticks };
}

/**
 * Reads the old shop again as the signed-in owner and keeps its products for the new shop. Resolves to true when the
 * file is kept (or one already is), false when it couldn't be: never throws.
 */
export async function bringProducts({ look, press, api, send = fetch }) {
  if (!look?.address || !look.products.length || press?.status !== "setup") return false;
  if (press.stagedImport) return true;
  try {
    const { pressId } = press;
    const { host, csv, products } = await api("POST", "/press/old-shop", { pressId, address: look.address });
    if (!csv || !(products > 0)) return false;
    const file = new Blob([csv], { type: "text/csv" });
    const { upload, uploadId } = await api("POST", "/press/import", { pressId, size: file.size, bindUpload: true });
    const sent = await send(upload.url, { method: upload.method || "PUT", headers: upload.headers || {}, body: file });
    if (!sent.ok) return false;
    await api("POST", "/press/import/kept", { pressId, name: `${host} products.csv`, rows: products, uploadId });
    return true;
  } catch { return false; }
}
