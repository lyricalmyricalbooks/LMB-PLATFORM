// The status page's reading and drawing, kept apart from index.html so tests can run it. Reads the one public document
// (publicStatus/current) over Firestore's REST address; no sign-in and no Firebase library.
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

const escape = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The page's main block as HTML, from a summary (or null) or a load error. */
export function renderStatus(summary, { now = () => new Date(), error = null, locale } = {}) {
  if (error) {
    return `<p class="headline tone-quiet">We couldn't load the status just now. It tries again every five minutes.</p>`;
  }
  const words = statusWords(summary, { now });
  const when = words.checkedAt
    ? `<p class="checked">Last checked ${escape(new Date(words.checkedAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }))}</p>`
    : "";
  const rows = words.parts.map((part) => `<li class="part state-${part.state}"><span>${escape(part.name)}</span><strong class="pill" data-tone="${part.state === "working" ? "success" : part.state === "most" ? "danger" : "warning"}">${escape(part.words)}</strong></li>`).join("");
  // The team's own note about a known problem, when there is one, above what the checks see.
  const note = summary?.note?.text
    ? `<p class="note" role="note">${escape(summary.note.text)}${summary.note.at ? ` <span class="checked">(${escape(new Date(summary.note.at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }))})</span>` : ""}</p>`
    : "";
  // An open problem the checks can't see (email, sign-in) never sits under "Everything is working."
  const open = (summary?.incidents?.active ?? []).length;
  const headline = open && words.tone === "good" ? { tone: "warn", text: `Shops are up. We're fixing ${open === 1 ? "one problem" : `${open} problems`}.` } : { tone: words.tone, text: words.headline };
  return `${note}${activeIncidents(summary, locale)}<p class="headline tone-${headline.tone}">${escape(headline.text)}</p>${rows ? `<ul class="parts">${rows}</ul>` : ""}${when}${pastIncidents(summary, locale)}`;
}

const day = (iso, locale) => new Date(iso).toLocaleDateString(locale, { dateStyle: "medium" });
const moment = (iso, locale) => new Date(iso).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });

/** "Fixed in 40 minutes", "Fixed in 2 hours 5 minutes", "Fixed in 3 days". */
export function fixedIn(openedAt, resolvedAt) {
  const minutes = Math.max(1, Math.round((Date.parse(resolvedAt) - Date.parse(openedAt)) / 60_000));
  if (!Number.isFinite(minutes)) return "Fixed";
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (minutes < 60) return `Fixed in ${plural(minutes, "minute")}`;
  if (minutes < 48 * 60) {
    const hours = Math.floor(minutes / 60), rest = minutes % 60;
    return `Fixed in ${plural(hours, "hour")}${rest ? ` ${plural(rest, "minute")}` : ""}`;
  }
  return `Fixed in ${plural(Math.round(minutes / 1440), "day")}`;
}

/** Problems the team is working on now, above the headline, each with its latest note. */
function activeIncidents(summary, locale) {
  const active = summary?.incidents?.active ?? [];
  if (!active.length) return "";
  return `<section class="incidents" aria-label="Problems we're working on">${active.map((i) => `<article class="incident"><p class="checked">${escape(i.area)} · started ${escape(moment(i.openedAt, locale))}</p><h2>${escape(i.title)}</h2>${i.note ? `<p>${escape(i.note)}</p>` : `<p>We're working on it and will post here when it's fixed.</p>`}</article>`).join("")}</section>`;
}

/** The last 90 days of fixed problems, newest first, with the team's short write-up. */
function pastIncidents(summary, locale) {
  if (!summary?.incidents) return "";
  const past = summary.incidents.past ?? [];
  const items = past.map((i) => `<li><p class="checked">${escape(day(i.openedAt, locale))} · ${escape(i.area)} · ${escape(fixedIn(i.openedAt, i.resolvedAt))}</p><h3>${escape(i.title)}</h3>${i.writeUp ? `<p>${escape(i.writeUp)}</p>` : ""}</li>`).join("");
  return `<section class="past"><h2>Past problems</h2>${items ? `<ol>${items}</ol>` : `<p class="hint">No problems in the last 90 days.</p>`}</section>`;
}
