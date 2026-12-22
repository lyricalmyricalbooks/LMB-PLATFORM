// "Remind me on…" (control room, December 2026): pick a day and the shop comes back to Today's to-do list then, with the
// words you left. One reminder a shop, kept on its registry row; setting another replaces it, an empty day takes it off.
//
//   POST /api/control/reminder { shopId, on: "2027-01-08" | "", words? } -> { shopId, reminder }
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";

const MAX_DAYS = 366;
const DAY = 86_400_000;

/** A reminder is due from the start of its day where Julian is (four or five hours behind UTC). */
export const reminderDue = (row, nowMs) => Date.parse(`${row?.reminder?.on ?? ""}T04:00:00Z`) <= nowMs;

export function createReminders({ admins, registry, auditLog, activity = null, now = () => new Date() }) {
  return {
    async set(claims, { shopId, on = "", words = "" } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      const row = typeof shopId === "string" && shopId ? await registry.getShop(shopId) : null;
      if (!row) throw new ControlError(404, "There's no shop with that id.");
      const at = now().toISOString();
      let reminder = null;
      if (on) {
        const day = /^\d{4}-\d{2}-\d{2}$/.test(on) ? Date.parse(`${on}T12:00:00Z`) : NaN;
        if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== on) throw new ControlError(400, "Pick a day.");
        if (day < now().getTime() - DAY || day > now().getTime() + MAX_DAYS * DAY) throw new ControlError(400, "Pick a day from tomorrow to a year from now.");
        const note = typeof words === "string" ? words.replace(/\s+/g, " ").trim() : "";
        if (note.length > 200) throw new ControlError(400, "Keep the note under 200 characters.");
        reminder = { on, words: note, by, setAt: at };
      }
      if (!reminder && !row.reminder) return { shopId, reminder: null };
      await registry.updateShop(shopId, { reminder });
      const what = reminder ? "reminder-set" : "reminder-cleared";
      const detail = { by, on: reminder?.on ?? row.reminder?.on ?? null };
      const entry = { id: `control-room-${at}-${what}`, source: "control-room", at, what, ...detail };
      await registry.recordEvent(shopId, entry);
      if (await auditLog.ready(shopId)) await auditLog.write(shopId, entry.id, entry);
      if (activity) await activity.record(activityEntry({ at, by, what, shopId, detail }));
      return { shopId, reminder };
    },
  };
}

export function reminderRoutes(desk) {
  return { "POST /api/control/reminder": (claims, request) => desk.set(claims, request.body && typeof request.body === "object" ? request.body : {}) };
}
