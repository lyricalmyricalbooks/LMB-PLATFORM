// Sends the report form (site/pages/report.js) to the platform (control-room/reports.js), says what is missing beside the
// box it belongs to, and keeps everything typed when it can't be sent.
import { PLANS_URL } from "./config.js";
import { OTHER } from "./reportKinds.js";

const french = document.documentElement.lang === "fr-CA";
const t = (en, fr) => (french ? fr : en);
const $ = (id) => document.getElementById(id);
const form = $("report");
const button = form.querySelector("button[type=submit]");
const idle = button.textContent;

export const MISSING = {
  kind: t("Pick what’s wrong.", "Choisissez le problème."),
  shop: t("Which shop is it? Its web address is best.", "De quelle boutique s’agit-il? Son adresse Web, de préférence."),
  words: t("Tell us a little more, so we can look.", "Dites-nous-en un peu plus pour que nous puissions regarder."),
  email: t("Write an email address, so we can tell you what we decide.", "Écrivez une adresse courriel, pour que nous puissions vous dire ce que nous décidons."),
};
const boxOf = (name) => (name === "kind" ? form.querySelector("[name=kind]") : $(`report-${name}`));
function mark(name, words = "") {
  const said = $(`report-${name}-error`);
  said.textContent = words;
  said.hidden = !words;
  const box = boxOf(name);
  if (words) box.setAttribute("aria-invalid", "true"); else box.removeAttribute("aria-invalid");
}
form.addEventListener("input", ({ target }) => {
  if (target.name === "kind") $("report-other-box").hidden = target.value !== OTHER;
  if (MISSING[target.name]) mark(target.name);
});

// A link to this page can name the shop (/report/?shop=kestrel.example).
$("report-shop").value = (new URLSearchParams(location.search).get("shop") ?? "").slice(0, 300);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const typed = Object.fromEntries(new FormData(form));
  const wrong = Object.keys(MISSING).filter((name) => (name === "words" ? String(typed.words).trim().length < 10 : name === "email" ? !/^\S+@\S+\.\S{2,}$/.test(String(typed.email).trim()) : !String(typed[name] ?? "").trim()));
  for (const name of Object.keys(MISSING)) mark(name, wrong.includes(name) ? MISSING[name] : "");
  if (wrong.length) {
    const first = [...form.elements].find((box) => wrong.includes(box.name));
    first?.focus();
    return;
  }
  const said = $("report-error");
  said.hidden = true;
  button.disabled = true;
  button.textContent = t("Sending…", "Envoi…");
  try {
    if (!PLANS_URL) throw new Error("closed");
    const answer = await fetch(new URL("/api/report", new URL(PLANS_URL, location.href)), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...typed, lang: french ? "fr" : "en" }) });
    if (!answer.ok) {
      const { problems } = await answer.json().catch(() => ({}));
      if (answer.status === 429) throw new Error("many");
      for (const name of Object.keys(problems ?? {})) if (MISSING[name]) mark(name, MISSING[name]);
      throw new Error("refused");
    }
    form.hidden = true;
    $("report-done").hidden = false;
    $("report-done").focus();
  } catch (failure) {
    said.textContent = failure.message === "many"
      ? t("That’s a lot of reports in one go. Try again in an hour. What you wrote is still here.", "C’est beaucoup de signalements d’un coup. Réessayez dans une heure. Votre texte est toujours ici.")
      : t("It couldn’t be sent just now. Try again in a minute. What you wrote is still here.", "L’envoi n’a pas fonctionné. Réessayez dans une minute. Votre texte est toujours ici.");
    said.hidden = false;
    button.disabled = false;
    button.textContent = idle;
  }
});
