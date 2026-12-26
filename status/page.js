// The status page's reading and drawing, kept apart from index.html so tests can run it. Reads the one public document
// (publicStatus/current) over Firestore's REST address; no sign-in and no Firebase library.
import { mark } from "./look/marks.js";
import { statusWords } from "./summary.js";

/** A Firestore REST value as plain JSON. */
export function fromValue(value) {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("timestampValue" in value) return value.timestampValue;
  if ("arrayValue" in value) return (value.arrayValue.values ?? []).map(fromValue);
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields ?? {}).map(([k, v]) => [k, fromValue(v)]));
  return null;
}

/** The summary, or null when there is none yet. Throws on any other answer, so the page can say it couldn't load. */
export async function loadStatus({ projectId, url: plain = "", fetch = globalThis.fetch }) {
  if (plain) {
    const answer = await fetch(plain);
    if (!answer.ok) throw new Error(`status ${answer.status}`);
    return answer.json();
  }
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/publicStatus/current`;
  const response = await fetch(url);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`status ${response.status}`);
  return fromValue({ mapValue: { fields: (await response.json()).fields ?? {} } });
}

const WORDS = Object.freeze({
  en: {
    error: "We couldn't load the status just now. It tries again every five minutes.", checked: "Last checked",
    started: "started", working: "We're working on it and will post here when it's fixed.", active: "Problems we're working on",
    past: "Past problems", none: "No problems in the last 90 days.", one: "Shops are up. We're fixing one problem.",
    many: (n) => `Shops are up. We're fixing ${n} problems.`, planned: "Planned work", underWay: "Under way, until", to: "to",
  },
  fr: {
    error: "Impossible de charger l'état pour le moment. Nouvel essai toutes les cinq minutes.", checked: "Dernière vérification",
    started: "commencé", working: "Nous y travaillons et l'écrirons ici dès que ce sera réglé.", active: "Problèmes en cours de réparation",
    past: "Problèmes passés", none: "Aucun problème depuis 90 jours.", one: "Les boutiques fonctionnent. Nous réglons un problème.",
    many: (n) => `Les boutiques fonctionnent. Nous réglons ${n} problèmes.`, planned: "Travaux prévus", underWay: "En cours, jusqu'à", to: "à",
  },
});

/** "fr" when the address asks for French (?lang=fr), else "en". */
export const pageLanguage = (search = "") => (/(?:^|[?&])lang=fr\b/i.test(search) ? "fr" : "en");

const escape = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The page's main block as HTML, from a summary (or null) or a load error. */
export function renderStatus(summary, { now = () => new Date(), error = null, lang = "en", locale = lang === "fr" ? "fr-CA" : undefined } = {}) {
  const w = WORDS[lang === "fr" ? "fr" : "en"];
  if (error) {
    return `<p class="headline tone-quiet">${w.error}</p>`;
  }
  const words = statusWords(summary, { now, lang });
  const when = words.checkedAt
    ? `<p class="checked">${escape(w.checked)} ${escape(new Date(words.checkedAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }))}</p>`
    : "";
  const rows = words.parts.map((part) => `<li class="part state-${part.state}">${mark(PICTURES[part.id] ?? "check", part.state === "working" ? "mint" : part.state === "most" ? "alert" : "apricot")}<span>${escape(part.name)}</span><strong class="pill" data-tone="${part.state === "working" ? "success" : part.state === "most" ? "danger" : "warning"}">${escape(part.words)}</strong></li>`).join("");
  // The team's own note about a known problem, when there is one, above what the checks see.
  const note = summary?.note?.text
    ? `<p class="note" role="note">${escape(summary.note.text)}${summary.note.at ? ` <span class="checked">(${escape(new Date(summary.note.at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }))})</span>` : ""}</p>`
    : "";
  // An open problem the checks can't see (email, sign-in) never sits under "Everything is working."
  const open = (summary?.incidents?.active ?? []).length;
  const headline = open && words.tone === "good" ? { tone: "warn", text: open === 1 ? w.one : w.many(open) } : { tone: words.tone, text: words.headline };
  return `${note}${activeIncidents(summary, locale, w)}<p class="headline tone-${headline.tone}">${mark(headline.tone === "good" ? "check" : headline.tone === "quiet" ? "clock" : "tool")}<span>${escape(headline.text)}</span></p>${plannedWork(summary, locale, lang, w, now().getTime())}${rows ? `<ul class="parts">${rows}</ul>` : ""}${when}${pastIncidents(summary, locale, lang, w)}`;
}

/** Each part's picture; its colour says how it is doing. */
const PICTURES = Object.fromEntries([["pages", "shop"], ["checkout", "bag"], ["errors", "target"], ["webhook", "card"], ["backup", "moon"], ["platformApi", "door"], ["email", "mail"]]);

const day = (iso, locale) => new Date(iso).toLocaleDateString(locale, { dateStyle: "medium" });
const moment = (iso, locale) => new Date(iso).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });

/** "Fixed in 40 minutes", "Fixed in 2 hours 5 minutes", "Fixed in 3 days". */
export function fixedIn(openedAt, resolvedAt, lang = "en") {
  const fr = lang === "fr";
  const minutes = Math.max(1, Math.round((Date.parse(resolvedAt) - Date.parse(openedAt)) / 60_000));
  if (!Number.isFinite(minutes)) return fr ? "Réglé" : "Fixed";
  const done = fr ? "Réglé en" : "Fixed in";
  const unit = (n, en, french) => `${n} ${fr ? french : en}${n === 1 ? "" : "s"}`;
  if (minutes < 60) return `${done} ${unit(minutes, "minute", "minute")}`;
  if (minutes < 48 * 60) {
    const hours = Math.floor(minutes / 60), rest = minutes % 60;
    return `${done} ${unit(hours, "hour", "heure")}${rest ? ` ${unit(rest, "minute", "minute")}` : ""}`;
  }
  return `${done} ${unit(Math.round(minutes / 1440), "day", "jour")}`;
}

/** Problems the team is working on now, above the headline, each with its latest note. */
function activeIncidents(summary, locale, w) {
  const active = summary?.incidents?.active ?? [];
  if (!active.length) return "";
  return `<section class="incidents" aria-label="${escape(w.active)}">${active.map((i) => `<article class="incident"><p class="checked">${escape(i.area)} · ${escape(w.started)} ${escape(moment(i.openedAt, locale))}</p><h2>${escape(i.title)}</h2>${i.note ? `<p>${escape(i.note)}</p>` : `<p>${w.working}</p>`}</article>`).join("")}</section>`;
}

/** Work planned ahead (control-room/plannedWork.js), in the reader's own time. It leaves by itself when it is over. */
function plannedWork(summary, locale, lang, w, nowMs) {
  const some = (summary?.planned ?? []).filter((p) => Date.parse(p.endsAt) > nowMs);
  if (!some.length) return "";
  const clock = (iso) => new Date(iso).toLocaleTimeString(locale, { timeStyle: "short" });
  const when = (p) => (Date.parse(p.startsAt) <= nowMs ? `${w.underWay} ${clock(p.endsAt)}`
    : `${new Date(p.startsAt).toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" })}, ${clock(p.startsAt)} ${w.to} ${clock(p.endsAt)}`);
  return `<section class="planned"><h2>${escape(w.planned)}</h2><ul>${some.map((p) => `<li>${mark("clock", "sky")}<div><h3>${escape(when(p))}</h3><p>${escape((lang === "fr" && p.wordsFr) || p.words)}${p.note ? ` ${escape(p.note)}` : ""}</p></div></li>`).join("")}</ul></section>`;
}

/** The last 90 days of fixed problems, newest first, with the team's short write-up. */
function pastIncidents(summary, locale, lang, w) {
  if (!summary?.incidents) return "";
  const past = summary.incidents.past ?? [];
  const items = past.map((i) => `<li>${mark("check", "mint")}<div><p class="checked">${escape(day(i.openedAt, locale))} · ${escape(i.area)} · ${escape(fixedIn(i.openedAt, i.resolvedAt, lang))}</p><h3>${escape(i.title)}</h3>${i.writeUp ? `<p>${escape(i.writeUp)}</p>` : ""}</div></li>`).join("");
  return `<section class="past"><h2>${escape(w.past)}</h2>${items ? `<ol>${items}</ol>` : `<p class="hint">${escape(w.none)}</p>`}</section>`;
}
