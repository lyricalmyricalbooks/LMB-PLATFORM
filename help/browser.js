import { answerLink, renderHelp, renderTopics } from "./page.js";
import { SELLS, wordsFor } from "./sells.js";

const fr = document.documentElement.lang === "fr-CA";
const query = new URLSearchParams(location.search);
const plan = ["shop", "stockroom", "both"].includes(query.get("plan")) ? query.get("plan") : "both";
const kind = ["services", "products", "both"].includes(query.get("kind")) ? query.get("kind") : null;
const sells = SELLS.includes(query.get("sells")) ? query.get("sells") : null;
const options = { plan, sells, kind, fr };
const box = document.getElementById("answers");
const search = document.getElementById("search");
const alternate = document.getElementById("change-language");
const otherPage = new URL(alternate.href);
for (const [key, value] of Object.entries({ plan, kind, sells })) if (value) otherPage.searchParams.set(key, value);

document.getElementById("topics").innerHTML = renderTopics(options);
const draw = (scroll = false) => {
  let openId = "";
  try { openId = decodeURIComponent(location.hash.slice(1)); } catch { /* ignore a broken link */ }
  otherPage.hash = location.hash;
  alternate.href = otherPage.href;
  document.getElementById("topics-wrap").hidden = Boolean(search.value.trim());
  box.innerHTML = renderHelp({ ...options, search: search.value, openId });
  if (scroll && openId) (document.getElementById(openId) || document.getElementById("filtered-answer"))?.scrollIntoView();
};
box.addEventListener("toggle", event => {
  const article = event.target;
  if (!article.matches("details.article")) return;
  if (article.open) otherPage.hash = article.id;
  else if (otherPage.hash === "#" + article.id) otherPage.hash = "";
  alternate.href = otherPage.href;
}, true);
draw(true);
const w = wordsFor(sells);
if (!fr) search.placeholder = w(search.placeholder);
for (const chip of document.querySelectorAll(".cp-chip")) {
  if (!fr) chip.textContent = w(chip.textContent);
  chip.hidden = !document.getElementById(chip.hash.slice(1));
}
box.addEventListener("click", async event => {
  const button = event.target.closest("[data-copy-answer]");
  if (button) {
    const url = new URL(answerLink(button.closest("details").id, options), location.origin).href;
    const status = button.nextElementSibling;
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = fr ? "Lien copié." : "Link copied.";
    } catch {
      const field = document.createElement("input");
      field.readOnly = true;
      field.setAttribute("aria-label", fr ? "Lien à copier" : "Link to copy");
      field.value = url;
      status.replaceChildren(field);
      field.focus();
      field.select();
    }
    return;
  }
  if (event.target.id !== "clear-help-search") return;
  search.value = "";
  draw();
  search.focus();
});
search.addEventListener("input", () => draw());
document.getElementById("search-go").addEventListener("click", () => box.scrollIntoView());
search.addEventListener("keydown", event => { if (event.key === "Enter") box.scrollIntoView(); });
function follow() {
  search.value = "";
  draw(true);
}
addEventListener("hashchange", follow);
document.addEventListener("click", event => {
  const a = event.target.closest("a[href^='#']");
  if (a && a.hash && a.hash !== "#main" && a.hash === location.hash) follow();
});
