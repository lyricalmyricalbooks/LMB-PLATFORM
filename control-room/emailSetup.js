// Behind the scenes › Set up › Email: getting Colophon's emails going, one step at a time, and the emails that couldn't
// go out (services/email/waiting.js). The checks ask Google and the internet's address book and send nothing
// (services/email/setupCheck.js). The switch turns on only when Google has just said the mailbox may be used.
//
//   GET  /api/control/email-setup              on or off, the last check, and what waits
//   POST /api/control/email-setup/check        looks at every step again
//   POST /api/control/email-setup/switch       { on }
//   POST /api/control/email-setup/test         one email to the person who pressed, marked [Test]
//   POST /api/control/email-setup/waiting      { ids, what: "send" | "drop" }
//
// Clients passed in:
//   email       the email service: settings, sendPlatform, sendWaitingNow(id)
//   emailSwitch services/email/switch.js
//   waiting     services/email/waiting.js store: list(), get(id), drop(id, ms)
//   check       () => services/email/setupCheck.js checkSending(...)
//   state       the platform's small records
import { ControlError, adminOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";
import { waitingRow } from "../services/email/waiting.js";

export const CHECK_RECORD = "emailSetupCheck";
const AT_ONCE = 20;

export function createEmailSetup({ admins, email, emailSwitch, waiting, check, state, activity = null, now = () => new Date() }) {
  const note = (by, what, detail = {}) => activity?.record(activityEntry({ at: now().toISOString(), by, what, detail }));
  const look = async () => {
    const checked = { ...(await check()), at: now().toISOString() };
    await state.set(CHECK_RECORD, checked);
    return checked;
  };
  const view = async (checked) => {
    const [on, record, items] = await Promise.all([emailSwitch.isOn({ fresh: true }), emailSwitch.record().catch(() => null), waiting.list()]);
    return {
      on, bySetting: emailSwitch.bySetting, since: !emailSwitch.bySetting && record?.on === on ? record?.at ?? null : null,
      mailbox: email.settings.senderEmail, support: email.settings.supportEmail,
      checked: checked ?? (await state.get(CHECK_RECORD)),
      waiting: items.map(waitingRow).sort((a, b) => (a.since < b.since ? 1 : -1)),
    };
  };

  return {
    async read(claims) {
      adminOf(claims, admins, now().getTime());
      return view();
    },

    async check(claims) {
      adminOf(claims, admins, now().getTime());
      return view(await look());
    },

    async turn(claims, { on } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (typeof on !== "boolean") throw new ControlError(400, "Choose on or off.");
      if (emailSwitch.bySetting) throw new ControlError(409, "Email is on in the server's own settings, so it can't be switched here.");
      if (on === (await emailSwitch.isOn({ fresh: true }))) return view();
      let checked;
      if (on) {
        checked = await look();
        if (checked.permission.state !== "good") throw new ControlError(409, "Google doesn't let Colophon use the mailbox yet. Finish the step before this one, then try again.");
      }
      await emailSwitch.set(on, { by, at: now().toISOString() });
      await note(by, on ? "sending-on" : "sending-off");
      return view(checked);
    },

    async test(claims) {
      const by = adminOf(claims, admins, now().getTime());
      if (!(await emailSwitch.isOn({ fresh: true }))) throw new ControlError(409, "Switch email on first. Nothing goes out until then.");
      try {
        await email.sendPlatform({
          kind: "press-message", to: by, test: true, language: "en", idempotencyKey: `test/setup/${by}/${now().toISOString()}`,
          data: { pressName: email.settings.platformName, words: "Colophon’s emails work. You can close this one.", link: null },
        });
      } catch (error) {
        throw new ControlError(502, `It didn't go. Google said: ${String(error?.message ?? error).slice(0, 240)}`);
      }
      return { sentTo: by };
    },

    /** Sends or lets go of emails that wait. One that fails stays in line, with what Google said. */
    async settle(claims, { ids, what } = {}) {
      const by = adminOf(claims, admins, now().getTime());
      if (!["send", "drop"].includes(what)) throw new ControlError(400, "Choose to send them or let them go.");
      if (!Array.isArray(ids) || !ids.length || ids.length > AT_ONCE || ids.some((id) => typeof id !== "string" || !id || id.length > 300)) throw new ControlError(400, `Choose up to ${AT_ONCE} at a time.`);
      if (what === "send" && !(await emailSwitch.isOn({ fresh: true }))) throw new ControlError(409, "Switch email on first. They wait until then.");
      let done = 0;
      const failed = [];
      for (const id of new Set(ids)) {
        const item = await waiting.get(id);
        if (!item) continue;
        if (what === "drop") {
          if (await waiting.drop(id, now().getTime())) done += 1;
          else failed.push({ id, to: item.to, why: "It’s going out right now." });
          continue;
        }
        try {
          if ((await email.sendWaitingNow(id)).sent) done += 1;
        } catch (error) {
          failed.push({ id, to: item.to, why: String(error?.message ?? error).slice(0, 240) });
          // Google is busy or refuses the mailbox: the rest would only hear the same.
          if (error?.stop) break;
        }
      }
      if (done) await note(by, what === "send" ? "waiting-emails-sent" : "waiting-emails-dropped", { count: done });
      return { done, failed, ...(await view()) };
    },
  };
}

export function emailSetupRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/email-setup": (claims) => desk.read(claims),
    "POST /api/control/email-setup/check": (claims) => desk.check(claims),
    "POST /api/control/email-setup/switch": (claims, request) => desk.turn(claims, body(request)),
    "POST /api/control/email-setup/test": (claims) => desk.test(claims),
    "POST /api/control/email-setup/waiting": (claims, request) => desk.settle(claims, body(request)),
  };
}
