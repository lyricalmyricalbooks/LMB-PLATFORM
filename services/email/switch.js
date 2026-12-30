// Whether Colophon's emails go out. The control room's switch says (Behind the scenes › Email); it turns on only after
// Google said the mailbox may be used (setupCheck.js). Until somebody has pressed it, the server's own setting decides
// (GMAIL_SENDING=on, which live charging still needs before the server starts). So emails can be stopped here either way.
// Everything that sends or says "email is on" asks here, on every server.
import { hasEmailSending } from "./index.js";

export const SWITCH_RECORD = "emailSending";
const KEPT_MS = 30_000;

/** `state`: the platform's small records (get, set). A record that can't be read keeps the last answer. */
export function createEmailSwitch({ env = {}, state = null, now = () => new Date() } = {}) {
  const bySetting = hasEmailSending(env);
  let held = { on: bySetting, until: 0 };
  const says = (record) => (typeof record?.on === "boolean" ? record.on : bySetting);
  return {
    record: () => (state ? state.get(SWITCH_RECORD) : null),
    /** `fresh`: read now, for whoever is about to change it or to say what it is. */
    async isOn({ fresh = false } = {}) {
      if (!state) return bySetting;
      const ms = now().getTime();
      if (fresh || ms >= held.until) {
        try { held = { on: says(await state.get(SWITCH_RECORD)), until: ms + KEPT_MS }; } catch { held = { ...held, until: ms + 5_000 }; }
      }
      return held.on;
    },
    async set(on, { by, at }) {
      const before = (await state.get(SWITCH_RECORD)) ?? {};
      await state.set(SWITCH_RECORD, { ...before, on: on === true, at, by });
      held = { on: on === true, until: now().getTime() + KEPT_MS };
    },
  };
}
