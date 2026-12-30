// "Your own words" on Colophon's automatic emails (control room › Emails › From Colophon): a line the platform's owner
// adds, and for a few emails their own subject. The email's own facts (dates, amounts, buttons) always stay as written in
// the templates, so nothing a shop must know can be lost. Kept as { subject, line, subjectFr, lineFr } per kind in the
// platform record `emailWords` (control-room/emailsDesk.js), and put in by index.js as each email is written.
//
// Left out: emails that carry a way into an account, anything about safety, notices with a duty behind them (the terms,
// a fee change), an answer or a letter somebody already writes by hand, and Colophon's emails to itself.
import { PLATFORM_EMAILS, previewEmail } from "./catalog.js";
import { FONT, BENTO, escapeHtml, keepCodes } from "./look-parts.js";

/** Their subject may be the owner's own: it says one same thing to everybody. */
export const SUBJECT_KINDS = Object.freeze(new Set(["owner-welcome", "shop-starting", "waitlist-invite", "quiet-shop", "first-sale-tips", "story-ask"]));

const LINE_SECTIONS = new Set(["signing-up", "bills", "address", "closing", "tips"]);
const NEVER = new Set([
  "sign-in-link", "sign-in-code", "invite", "bills-for-bookkeeper", "data-export-ready", "account-deleted",
  "support-reply", "support-note", "report-received", "report-decided", "privacy-answer", "shop-news", "waitlist-news",
]);
export const LINE_KINDS = Object.freeze(new Set(PLATFORM_EMAILS.filter((e) => LINE_SECTIONS.has(e.section) && e.to !== "you" && !NEVER.has(e.kind)).map((e) => e.kind)));

export const LINE_MAX = 280;
export const SUBJECT_MAX = 90;
/** Stands for the shop's name in a subject or a line. */
export const SHOP_NAME = "{shop}";

/** Whether this email knows which shop it is about, so {shop} can be used in it: its usual words name the shop too. */
export const namesShop = (kind) => {
  const { subject, text } = previewEmail(kind, { settings: { platformName: "Colophon", supportEmail: "" } });
  return `${subject} ${text}`.includes("Moth Press");
};

const clean = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max + 1);
// "https:", "www.", "colophon.com" and "colophon.ca/help". Endings in small letters only, so a missed space ("Merci.Me") isn't one.
const HAS_LINK = /https?:|www\.|\b[A-Za-z0-9-]+\.(?:com|ca|net|org|app|shop|store|io|co|info|link|fr|me|ly)\b|\b[A-Za-z0-9-]+\.[a-z]{2,}\//;

/** What was typed for one kind, tidied: { words } to keep (null when every box is empty) or { problem } in plain words. */
export function readOwnWords(kind, asked = {}) {
  if (!LINE_KINDS.has(kind)) return { problem: "This email always goes in its usual words." };
  const mine = SUBJECT_KINDS.has(kind);
  const words = {
    subject: mine ? clean(asked.subject, SUBJECT_MAX) : "", line: clean(asked.line, LINE_MAX),
    subjectFr: mine ? clean(asked.subjectFr, SUBJECT_MAX) : "", lineFr: clean(asked.lineFr, LINE_MAX),
  };
  for (const [key, value] of Object.entries(words)) {
    const max = key.startsWith("subject") ? SUBJECT_MAX : LINE_MAX;
    if (value.length > max) return { problem: `Keep ${key.startsWith("subject") ? "the subject" : "your line"} under ${max} letters.` };
    if (HAS_LINK.test(value)) return { problem: "Leave web addresses out. The email already has the button it needs." };
    if (value.includes(SHOP_NAME) && !namesShop(kind)) return { problem: `This email isn’t about one shop, so ${SHOP_NAME} can’t be used in it.` };
    if (/[{}]/.test(value.replaceAll(SHOP_NAME, ""))) return { problem: `Only ${SHOP_NAME} can be filled in for you. Take the other brackets out.` };
  }
  return { words: Object.values(words).some(Boolean) ? words : null };
}

const filled = (words, pressName) => (words.includes(SHOP_NAME) ? (pressName ? words.replaceAll(SHOP_NAME, () => pressName) : "") : words);

/**
 * One language's email with the owner's own subject and line in it. `words` is what is kept for the kind, or nothing. Words
 * that name the shop are left out of an email with no shop to name, so nobody reads "{shop}".
 */
export function withOwnWords(parts, words, { french = false, pressName = "" } = {}) {
  if (!words) return parts;
  let { subject, text, html } = parts;
  const wanted = filled(String((french ? words.subjectFr : words.subject) ?? ""), pressName);
  if (wanted) {
    html = html.replace(/<!--colophon-tile-->[\s\S]*?<!--\/colophon-tile-->/, (tile) => tile.replace(keepCodes(subject), () => keepCodes(wanted)));
    subject = wanted;
  }
  const line = filled(String((french ? words.lineFr : words.line) ?? ""), pressName);
  if (line) {
    // The layout leaves a place for it after the buttons, and says whether a last small line follows.
    const place = /<!--own-line(:foot)?-->/.exec(html);
    if (place) {
      html = html.replace(place[0], () => `<p style="margin:12px 0 6px;font-family:${FONT};font-size:16px;line-height:1.55;color:${BENTO.ink}">${escapeHtml(line)}</p>`);
      const at = place[1] ? text.lastIndexOf("\n\n") : -1;
      text = at >= 0 ? `${text.slice(0, at)}\n\n${line}${text.slice(at)}` : `${text}\n\n${line}`;
    }
  }
  return { ...parts, subject, text, html };
}
