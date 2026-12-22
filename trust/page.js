// Draws the trust page from trust.js. Pure string building, so the tests read the markup the page shows.
import { COMPANIES, CONTACT, DRAFT, PROMISES, RUNNING } from "./trust.js";
import { COMPANIES_FR, PAGE_FR, PROMISES_FR, RUNNING_FR } from "./trustFr.js";

const esc = (value) => String(value ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const PAGE_EN = Object.freeze({
  other: "Lire en français",
  running: "How we keep shops running",
  runningLede: "What we do so your shop keeps selling, and what happens when something goes wrong. See it live on the",
  statusLink: "status page",
  companies: "Who else handles your data",
  companiesLede: "These are all of them. If this list changes, we tell you first.",
  ask: "Ask us anything",
  askLede: "For any question about your data, write to",
  askEnd: "A person will answer.",
});

/** "fr" when the address asks for French (?lang=fr), else "en". */
export const pageLanguage = (search = "") => (/(?:^|[?&])lang=fr\b/i.test(search) ? "fr" : "en");

export function renderTrust(lang = "en") {
  const fr = lang === "fr";
  const w = fr ? PAGE_FR : PAGE_EN;
  const say = (list, table) => (fr ? list.map((p) => ({ ...p, title: table[p.id][0], words: table[p.id][1] })) : list);
  const companyList = fr ? COMPANIES.map((c) => ({ name: COMPANIES_FR[c.name][0], handles: COMPANIES_FR[c.name][1] })) : COMPANIES;
  const notice = DRAFT
    ? `<div class="cp-alertline" data-tone="warning" role="note"><p><b>DRAFT.</b> This page shows what we mean to promise.</p></div>`
    : "";
  const other = `<p><a href="${fr ? "./" : "./?lang=fr"}" hreflang="${fr ? "en" : "fr"}" lang="${fr ? "en" : "fr"}">${esc(w.other)}</a></p>`;
  // Each promise is its own numbered sheet, two to a row on a wide screen, so the page reads as a list of promises.
  const sheets = (list, level) => list.map((p, i) => `<section class="card" id="${esc(p.id)}" aria-labelledby="h-${esc(p.id)}"><span class="cp-kicker">${String(i + 1).padStart(2, "0")}</span><${level} id="h-${esc(p.id)}">${esc(p.title)}</${level}><p>${esc(p.words)}</p></section>`).join("\n");
  const promises = `<div class="cp-promises">${sheets(say(PROMISES, PROMISES_FR), "h2")}</div>`;
  // How we keep shops running: the same numbered sheets, under their own heading.
  const running = `<section id="running" aria-labelledby="h-running" class="cp-trust-running"><h2 id="h-running" class="cp-title" style="font-size:clamp(26px,3.4vw,38px);margin:44px 0 8px">${esc(w.running)}</h2><p class="cp-lede" style="margin:0 0 20px">${esc(w.runningLede)} <a href="../status/${fr ? "?lang=fr" : ""}">${esc(w.statusLink)}</a>.</p><div class="cp-promises">${sheets(say(RUNNING, RUNNING_FR), "h3")}</div></section>`;
  const companies = `<section id="companies" aria-labelledby="h-companies"><h2 id="h-companies">${esc(w.companies)}</h2>
<p>${esc(w.companiesLede)}</p>
<ul>${companyList.map((c) => `<li><b>${esc(c.name)}</b>: ${esc(c.handles)}</li>`).join("")}</ul></section>`;
  const ask = `<section id="ask" aria-labelledby="h-ask"><h2 id="h-ask">${esc(w.ask)}</h2><p>${esc(w.askLede)} <a href="mailto:${esc(CONTACT)}">${esc(CONTACT)}</a>. ${esc(w.askEnd)}</p></section>`;
  return `${notice}\n${other}\n${promises}\n${running}\n<div class="cp-prose cp-trust-more">${companies}\n${ask}</div>`;
}
