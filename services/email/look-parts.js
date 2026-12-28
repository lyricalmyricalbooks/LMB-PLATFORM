// The pieces every Colophon email is drawn with: its colours, lettering, buttons and safe words. Used by the templates'
// own layout (templates.js) and by the letters written in the control room (letterParts.js).
export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** A link a template may put in an email: https only, so a stored value can never become a script or mail link. */
export function safeLink(url) {
  if (typeof url !== "string" || !/^https:\/\/[^\s<>"']+$/.test(url)) throw new Error("an email link must be an https address");
  return url;
}

// The Colophon bento look (shared/admin-look/colophon.css, day): a cream page, the subject on the mint tile, the words on
// a white tile with round corners, ink pill buttons. Tables and bgcolor so Outlook keeps the colours; inline styles only,
// since Gmail drops most <style> rules. Corners round everywhere but Outlook on Windows, which shows them square.
export const BENTO = { page: "#efede8", tile: "#ffffff", ink: "#1f1e1b", muted: "#55524b", faint: "#67635b", line: "#e4e1da" };
export const FONT = "'Archivo','Helvetica Neue',Helvetica,Arial,sans-serif";
/** Where the identity line goes (withIdentity): just before it, at the foot of the email, outside the tiles. */
export const FOOT = "<!--colophon-foot-->";

// The first button is the main step (an ink pill); any after it are outlined, so the eye lands on the main one first.
export const pillButton = ([label, url], i) => {
  const fill = i === 0 ? BENTO.ink : BENTO.tile;
  const color = i === 0 ? "#ffffff" : BENTO.ink;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 8px 6px 0;display:inline-table;border-collapse:separate"><tr><td bgcolor="${fill}" style="background:${fill};border-radius:999px"><a href="${escapeHtml(safeLink(url))}" style="display:inline-block;padding:${i === 0 ? "13px 24px" : "11px 22px"};border-radius:999px;background:${fill};${i === 0 ? "" : `border:2px solid ${BENTO.ink};`}color:${color};font-family:${FONT};font-size:15px;font-weight:600;line-height:1.2;text-decoration:none">${escapeHtml(label)}</a></td></tr></table>`;
};

// A reference such as COL-0042 or T-1042 stays on one line instead of breaking at its dash.
const CODE = String.raw`\b(?=[\w-]*\d)\w+(?:-\w+)+\b`;
const MOMENT = new RegExp(String.raw`\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z`, "g");
const momentWords = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
/** Any computer time in the words ("2026-12-08T15:04:00.000Z") as people write it: "December 8, 2026 at 3:04 PM" (UTC). */
export const moment = (words) => String(words ?? "").replace(MOMENT, (iso) => {
  if (!Number.isFinite(Date.parse(iso))) return iso;
  const part = Object.fromEntries(momentWords.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${part.month} ${part.day}, ${part.year} at ${part.hour}:${part.minute} ${part.dayPeriod}`;
});

const nowrap = (code) => `<span style="white-space:nowrap">${code}</span>`;
export const keepCodes = (words) => escapeHtml(words).replace(new RegExp(CODE, "g"), nowrap);

/**
 * Words in the email body: an https address in them is a link (so "Turn it off here: https://…" can be tapped, and a
 * trailing full stop stays outside it), a reference keeps its dash, and a line break the writer typed (a support
 * answer, a request) stays a break.
 */
export const prose = (words) => escapeHtml(words)
  .replace(new RegExp(String.raw`(https:\/\/[^\s<>"']*[^\s<>"'.,;:!?)])|${CODE}`, "g"), (match, url) => url
    ? `<a href="${url}" style="color:${BENTO.ink};text-decoration:underline;overflow-wrap:anywhere">${url}</a>`
    : nowrap(match))
  .replace(/\r?\n/g, "<br>");
