// Behind the scenes › On your phone: what buzzes the owner's phone, the quiet hours, the phones, and what is wrong now
// (services/ownerAlerts). Platform admins only.
//
//   GET  /api/control/phone-alerts          the page
//   POST /api/control/phone-alerts/add      { subscription, label, timeZone }: this phone
//   POST /api/control/phone-alerts/remove   { id }
//   POST /api/control/phone-alerts/choose   { kind, on } or { quiet }
//   POST /api/control/phone-alerts/test     buzzes every phone once
import { ControlError, adminOf } from "./controlRoom.js";

export function createPhoneAlerts({ admins, alerts, now = () => new Date() }) {
  const view = async () => {
    const [saved, log, keys] = await Promise.all([alerts.settings(), alerts.log(), alerts.keys()]);
    return {
      publicKey: keys.publicKey, kinds: saved.kinds, quiet: saved.quiet,
      phones: saved.phones.map(({ id, label, addedAt }) => ({ id, label, addedAt })),
      open: Object.values(log.open).map(({ kind, shopId, name, since }) => ({ kind, shopId, name, since })).sort((a, b) => (a.since < b.since ? 1 : -1)),
      past: log.past.slice(0, 5),
    };
  };
  const who = (claims) => adminOf(claims, admins, now().getTime());
  return {
    async view(claims) { who(claims); return view(); },
    async add(claims, body) {
      const { error, id } = await alerts.addPhone({ ...body, email: who(claims) });
      if (error) throw new ControlError(400, error);
      return { ...(await view()), id };
    },
    async remove(claims, { id } = {}) { who(claims); await alerts.removePhone(String(id ?? "")); return view(); },
    async choose(claims, body) { who(claims); await alerts.choose(body); return view(); },
    async test(claims) {
      who(claims);
      if (!(await alerts.test())) throw new ControlError(502, "The test didn’t reach a phone. Remove the phone and add it again.");
      return view();
    },
  };
}

export function phoneAlertRoutes(desk) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/phone-alerts": (claims) => desk.view(claims),
    ...Object.fromEntries(["add", "remove", "choose", "test"].map((step) => [`POST /api/control/phone-alerts/${step}`, (claims, request) => desk[step](claims, body(request))])),
  };
}
