// Messages › On your website: one line across the top of Colophon's public website (the pages site/pages/layout.js draws), for a price that
// changes, a day off, or something new. Kept as the platform's small record `siteLine`: { on, words, wordsFr, place, tint,
// until, at, by }. The website's own script (waitlist/site.js) reads `GET /api/site-line` and draws it; when nothing is up,
// or the answer can't be read, the page is as built.
//
//   GET  /api/control/site-line        what is kept, and whether it shows now
//   POST /api/control/site-line        { words, wordsFr, place, tint, until }   puts it up, or changes it
//   POST /api/control/site-line/off    takes it down; the words stay for next time
//   GET  /api/site-line                (public) { line: { tint, en, fr } | null }
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { LINE_LETTERS, PLACES, TINTS, lineDay, lineIn, lineShows } from "./siteLineWords.js";

export const LINE_RECORD = "siteLine";
/** How long the website may go on showing the last answer: one read of the record for many visits. */
const KEPT_MS = 20_000;
const tidy = (value) => String(value ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim();

export function createSiteLine({ admins, state, activity = null, now = () => new Date() }) {
  let last = null;
  const shown = (line) => ({ line: line ?? null, shows: lineShows(line, now().getTime()) });
  const keep = async (line, what, by) => {
    await state.set(LINE_RECORD, line);
    last = null;
    if (activity) await activity.record(activityEntry({ at: now().toISOString(), by, what, detail: { words: line.words } }));
    return shown(line);
  };
  return {
    async read(claims) {
      adminOf(claims, admins, now().getTime());
      return shown(await state.get(LINE_RECORD));
    },

    async put(claims, asked = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const words = tidy(asked.words);
      const wordsFr = tidy(asked.wordsFr);
      if (!words) throw new ControlError(400, "Write the line first.");
      if (words.length > LINE_LETTERS || wordsFr.length > LINE_LETTERS) throw new ControlError(400, `Keep it under ${LINE_LETTERS} letters, so it fits on a phone.`);
      const until = asked.until || null;
      if (until && !(/^\d{4}-\d{2}-\d{2}$/.test(until) && new Date(`${until}T00:00:00Z`).toISOString().startsWith(until))) throw new ControlError(400, "Choose the last day again.");
      if (until && until < lineDay(now().getTime())) throw new ControlError(400, "That last day has already passed.");
      const line = {
        on: true, words, wordsFr, until,
        place: PLACES.some((one) => one.id === asked.place) ? asked.place : "none",
        tint: TINTS.some(([id]) => id === asked.tint) ? asked.tint : "mint",
        at: now().toISOString(), by,
      };
      return keep(line, "site-line-on", by);
    },

    async off(claims) {
      const by = adminOf(claims, admins, now().getTime());
      const line = await state.get(LINE_RECORD);
      if (!line?.on) return shown(line);
      return keep({ ...line, on: false, at: now().toISOString(), by }, "site-line-off", by);
    },

    /** What the website draws. Nothing about who wrote it. */
    async onWebsite() {
      const ms = now().getTime();
      if (!last || ms - last.at >= KEPT_MS || ms < last.at) last = { at: ms, line: await state.get(LINE_RECORD) };
      if (!lineShows(last.line, ms)) return { line: null };
      return { line: { tint: last.line.tint, en: lineIn(last.line, false), fr: lineIn(last.line, true) } };
    },
  };
}

export const siteLineRoutes = (siteLine) => ({
  "GET /api/control/site-line": (claims) => siteLine.read(claims),
  "POST /api/control/site-line": (claims, request) => siteLine.put(claims, request.body && typeof request.body === "object" ? request.body : {}),
  "POST /api/control/site-line/off": (claims) => siteLine.off(claims),
});
export const siteLinePublicRoutes = (siteLine) => ({ "GET /api/site-line": () => siteLine.onWebsite() });
