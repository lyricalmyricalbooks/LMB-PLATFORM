// Draws the trust page from trust.js. Pure string building, so the tests read the markup the page shows.
import { COMPANIES, CONTACT, DRAFT, PROMISES, RUNNING } from "./trust.js";
import { mark } from "./look/marks.js";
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

const LEAD = "own-copy";
/** Each promise's picture and its colour: mint for safe and working, sky for where things are kept, apricot for care. */
const PICTURES = Object.freeze({
  "own-copy": ["wall"], canada: ["pin", "sky"], cards: ["card", "apricot"], backups: ["moon", "lilac"], "keep-times": ["clock", "sky"],
  "sales-count": ["chart", "mint"], "staff-sign-in": ["key", "apricot"], closing: ["door", "lilac"],
  target: ["target", "mint"], checks: ["check", "sky"], updates: ["up", "lilac"], outages: ["bell", "apricot"], "paid-orders": ["receipt", "mint"], "bring-back": ["back", "sky"],
});

/** One company: its name, when it's used ("only if you turn on text reminders") under it, and what it handles. */
function firm({ name, handles }) {
  const [, plain, when] = /^(.*?) (\(.*\))$/.exec(name) ?? [null, name, ""];
  return `<li><b>${esc(plain)}</b>${when ? ` <small>${esc(when)}</small>` : ""}<span>${esc(handles)}</span></li>`;
}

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
  // Each promise is its own tile with its picture, three to a row on a wide screen. The first one leads, on mint.
  const sheets = (list, level) => list.map((p) => `<section class="card${p.id === LEAD ? " cp-lead cp-tone-mint" : ""}" id="${esc(p.id)}" aria-labelledby="h-${esc(p.id)}">${mark(...(PICTURES[p.id] ?? []))}<${level} id="h-${esc(p.id)}">${esc(p.title)}</${level}><p>${esc(p.words)}</p></section>`).join("\n");
  const promises = `<div class="cp-promises cp-three">${sheets(say(PROMISES, PROMISES_FR), "h2")}</div>`;
  // How we keep shops running: the same tiles, under their own heading.
  const running = `<section id="running" aria-labelledby="h-running" class="cp-trust-running"><h2 id="h-running" class="cp-title" style="font-size:clamp(26px,3.4vw,38px);margin:44px 0 8px">${esc(w.running)}</h2><p class="cp-lede" style="margin:0 0 20px">${esc(w.runningLede)} <a href="../status/${fr ? "?lang=fr" : ""}">${esc(w.statusLink)}</a>.</p><div class="cp-promises cp-three">${sheets(say(RUNNING, RUNNING_FR), "h3")}</div></section>`;
  const companies = `<section id="companies" class="card cp-firms" aria-labelledby="h-companies"><h2 id="h-companies">${esc(w.companies)}</h2>
<p>${esc(w.companiesLede)}</p>
<ul>${companyList.map((c) => firm(c)).join("")}</ul></section>`;
  const ask = `<section id="ask" class="card cp-dark cp-ask-us" aria-labelledby="h-ask"><h2 id="h-ask">${esc(w.ask)}</h2><p>${esc(w.askLede)} <a href="mailto:${esc(CONTACT)}">${esc(CONTACT)}</a>. ${esc(w.askEnd)}</p></section>`;
  return `${notice}\n${other}\n${promises}\n${running}\n<div class="cp-trust-more">${companies}\n${ask}</div>`;
}
