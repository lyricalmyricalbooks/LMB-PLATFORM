// Draws the help page from articles.js. Pure string building, so the tests check the same markup the page shows.
import { TOPICS, articlesFor, searchArticles } from "./articles.js";
import { TOPICS_FR, HELP_FR } from "./fr-CA.js";

function answers(plan, sells, kind, fr) {
  const list = articlesFor(plan, sells, kind);
  if (!fr) return list;
  return list.map(({ id, topic }) => {
    const [question, body] = HELP_FR[id];
    return { id, topic, question, answer: [body] };
  });
}

const heading = (topic, fr) => fr ? TOPICS_FR[TOPICS.indexOf(topic)] : topic;
const unit = (n, fr) => (fr ? "réponse" : "answer") + (n === 1 ? "" : "s");

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function article(a, open, fr) {
  const where = a.where?.length
    ? `<p class="where"><span>Where:</span> ${a.where.map((w) => `<b>${esc(w)}</b>`).join(" · ")}</p>`
    : "";
  return `<details class="article" id="${esc(a.id)}"${open ? " open" : ""}>
  <summary><h3>${esc(a.question)}</h3></summary>
  ${a.answer.map((p) => `<p>${esc(p)}</p>`).join("\n  ")}
  ${where}
  <p class="link"><a href="#${esc(a.id)}">${fr ? "Lien vers cette réponse" : "Link to this answer"}</a></p>
</details>`;
}

/**
 * The list for a search and a plan ("both" when the page doesn't know), grouped by topic. `openId` opens one article
 * (the address's #id), and `sells` words them for what the shop sells. An empty search result says so and points to a
 * person.
 */
export function renderHelp({ search = "", plan = "both", openId = "", sells = null, kind = null, fr = false } = {}) {
  const list = answers(plan, sells, kind, fr);
  const found = searchArticles(search, list);
  if (!found.length) {
    const related = searchArticles(search, list, { related: true }).slice(0, 3);
    const message = fr
      ? 'Aucun résultat. Essayez moins de mots ou <a href="/account/?supportLanguage=fr#get-help">demandez de l’aide</a>.'
      : 'No answer has all of those words. Try fewer words or <a href="/account/#get-help">Get help from Colophon</a>.';
    const suggestions = related.length
      ? '<h2>' + (fr ? "Questions connexes" : "Related questions") + '</h2>' + related.map(a => article(a, false, fr)).join("")
      : "";
    return '<p class="empty" role="status">' + message + '</p><button type="button" class="ink" id="clear-help-search">' +
      (fr ? "Afficher toutes les réponses" : "Show all answers") + '</button>' + suggestions;
  }
  // A search says how many answers it found, so a short list doesn't look like a broken page.
  const count = search.trim() ? `<p class="cp-found" role="status">${found.length} ${unit(found.length, fr)} ${fr ? "pour « " : "for “"}${esc(search.trim())}${fr ? " »" : "”"}</p>` : "";
  const topics = search.trim() ? [...new Set(found.map(a => a.topic))] : TOPICS;
  return count + topics.map((topic) => {
    const list = found.filter((a) => a.topic === topic);
    if (!list.length) return "";
    return `<section class="topic" aria-labelledby="t-${esc(topic.toLowerCase().replace(/[^a-z]+/g, "-"))}">
<h2 id="t-${esc(topic.toLowerCase().replace(/[^a-z]+/g, "-"))}">${esc(heading(topic, fr))}</h2>
${list.map((a) => article(a, a.id === openId || (search && found.length <= 3), fr)).join("\n")}
</section>`;
  }).join("\n");
}

const slug = (topic) => topic.toLowerCase().replace(/[^a-z]+/g, "-");

/** The six topics as sheets over the answers: how many answers each has and its first three questions. */
export function renderTopics({ plan = "both", sells = null, kind = null, fr = false } = {}) {
  const all = answers(plan, sells, kind, fr);
  return TOPICS.map((topic) => {
    const list = all.filter((a) => a.topic === topic);
    if (!list.length) return "";
    // The topic's name leads to all its answers; each question opens its own answer.
    return `<div class="card cp-topic"><a class="cp-topic-name" href="#t-${esc(slug(topic))}"><b>${esc(heading(topic, fr))}</b><span>${list.length} ${unit(list.length, fr)}</span></a>
<ul>${list.slice(0, 3).map((a) => `<li><a href="#${esc(a.id)}">${esc(a.question)}</a></li>`).join("")}</ul></div>`;
  }).join("\n");
}
