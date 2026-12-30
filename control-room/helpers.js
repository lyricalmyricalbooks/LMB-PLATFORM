// Who may use the control room, and for what (Behind the scenes › Set up › Your team, 24.2). The addresses in the server's
// own setting (PLATFORM_ADMIN_EMAILS) are its owners and are never changed here. Everybody else is added on the page,
// with one of four jobs. A helper is let in at one door, before any desk is reached:
//
//   - Refused unless listed. A helper may use a route only when their job names it below; a new route is the owner's
//     until somebody adds it here. So nothing opens to helpers by accident.
//   - The desk behind still checks the sign-in itself (Google, confirmed, under 12 hours old) and, for the few that ask
//     for a certain job (controlRoom.js requireRole), the job too.
//   - Taking somebody off counts at their next press. The history names them by their address, like everybody.
//
//   GET  /api/control/me             { email, role }
//   GET  /api/control/team           everybody who can come in, their job and when they were last here
//   POST /api/control/team/save      { email, role }      adds somebody or changes their job
//   POST /api/control/team/remove    { email }
//
// Kept as platformState/controlTeam: { people: [{ email, role, at, by }] }
import { ControlError, HELPER, adminRoleOf } from "./controlRoom.js";
import { activityEntry } from "./activity.js";

export const TEAM_RECORD = "controlTeam";
export const MOST_HELPERS = 50;
const KEPT_MS = 10_000;
const EMAIL = /^[^\s@<>"',;/]+@[^\s@<>"',;/]+\.[^\s@<>"',;/]+$/;

const paths = (method, words) => words.trim().split(/\s+/).map((path) => `${method} /api/control/${path}`);
/** Every page's own reading. Nothing here writes, sends, charges or shows a secret. */
const LOOK = [
  ...paths("GET", `ahead approvals/waiting apps-closing at-risk autopilot backups bills bookings/overview closed-shops costs deliverability disputes domains-fleet email-setup emails emails/shops
    emergency errors fair-months features/use flags fleet getting-started google-ready help-pages helper-health ideas incidents income jobs launch leaving letters live-looks marketing marketing-features
    me messages money-month phone-alerts morning neighbours next-update opening-doctor payment-trouble people phone-speed planned-work platform-runs presses pricing-audit product-features products-for-google protection
    referrals reports revenue-intel running saved-replies search-watch shop-sales settings shared-releases shop-types shops signup-funnel site-line slo starter-scores starters staying support/speed take-downs tax-watch team
    test-shop today today-notes waitlist ways/overview`),
  ...paths("POST", `access-requests activity app-use approvals apps bill-care bookings books breaches brought-over chitchats connections-stopped closed-shops/holds emails/preview emails/shop-preview errors/find errors/shops
    find-order letters/open letters/result letters/uses live not-selling notes own-apps people/one take-downs/find quickbooks recovery repairs sales-channels sell-gaps sell-ready
    shop shop-apps shop-bills shop-chitchats shop-emails shop-features shop-look shop-social shop-story sign-in-safety site-past site-pictures social-lost support timeline took-data usage ways week`),
];
/** Both helping jobs keep the to-do list. */
const TODO = paths("POST", "today-note today-snooze reminder");
/** Answering shops: the inbox, the help pages, private notes, and an email sent again. */
const SUPPORT = paths("POST", `support/answer support/assign support/close support/draft support/mail support/note support/retry-reply support/write saved-replies ideas/ask ideas/save ideas/state ideas/unask
  help-pages/save help-pages/skip help-pages/state notes/add tags people/note people/send-again reports/note morning/send-again opening-rescue/resend-welcome drift-snooze helper-miss-done errors/state check domain-diagnostics`);
/** Money: what a shop owes, and Colophon's own books. */
const MONEY = paths("POST", `bill-care/free-months bill-care/keep bill-care/let-go bill-care/money-back bill-care/trial bill-care/try-card payment-reminder payment-review books/save books/remove books/stop notes/add`);

export const JOBS_HERE = Object.freeze({
  owner: { role: "super-admin", routes: null },
  support: { role: "support", routes: new Set([...LOOK, ...TODO, ...SUPPORT]) },
  billing: { role: "billing", routes: new Set([...LOOK, ...TODO, ...MONEY]) },
  viewer: { role: "viewer", routes: new Set(LOOK) },
});
export const NOT_YOURS = "That’s for the owner of Colophon to do. Ask them, or ask them to change what you can do here.";

export function createHelpers({ admins, state, activity = null, backupPerson = null, now = () => new Date() }) {
  let held = { people: [], until: 0 };
  const read = async () => (await state.get(TEAM_RECORD))?.people ?? [];
  const at = () => now().toISOString();
  const address = (claims) => String(claims?.email ?? "").trim().toLowerCase();

  /** A list that can't be read lets no helper in: the owners never depend on it. */
  async function jobOf(email) {
    const ms = now().getTime();
    if (ms >= held.until) held = { people: await read(), until: ms + KEPT_MS };
    const job = held.people.find((one) => one.email === email)?.role ?? null;
    return Object.hasOwn(JOBS_HERE, job ?? "") ? job : null;
  }

  /** The claims a desk sees for this route: an owner's as they are, a helper's with their job, or a refusal. */
  async function letIn(route, claims) {
    if (!claims?.uid || claims.email_verified !== true || admins.includes(address(claims))) return claims;
    // The backup person's sealed way in (backupPerson.js) is never this list's to shut.
    if (address(claims) === backupPerson?.()) return claims;
    const job = await jobOf(address(claims));
    if (!job) return claims;
    const { role, routes } = JOBS_HERE[job];
    const passed = { ...claims, [HELPER]: role };
    // The sign-in is looked at first: an old one is told to sign in again, whatever it asked for.
    adminRoleOf(passed, admins, now().getTime());
    if (routes && !routes.has(route)) throw new ControlError(403, NOT_YOURS);
    return passed;
  }
  /** Changed in one step, so two owners at the same moment never undo each other. */
  const change = async (fn) => {
    const next = await state.change(TEAM_RECORD, (was) => ({ people: fn(was?.people ?? []) }));
    held = { people: next.people, until: now().getTime() + KEPT_MS };
  };
  const mine = (claims) => adminRoleOf(claims, admins, now().getTime());
  const ownerOnly = (claims) => { const { email, role } = mine(claims); if (role !== "super-admin") throw new ControlError(403, NOT_YOURS); return email; };
  const record = (by, what, detail) => activity?.record(activityEntry({ at: at(), by, what, detail }));
  const nameJob = (role) => Object.keys(JOBS_HERE).find((job) => JOBS_HERE[job].role === role) ?? "viewer";

  async function view(claims) {
    const { email, role } = mine(claims);
    const [people, entries] = await Promise.all([read(), activity ? activity.list({ limit: 500 }).catch(() => []) : []]);
    const last = new Map();
    for (const entry of entries) { const who = String(entry.by ?? "").toLowerCase(); if (who && !(last.get(who) >= entry.at)) last.set(who, entry.at); }
    const backup = backupPerson?.() ?? null;
    return {
      you: email, canChange: role === "super-admin",
      members: [
        ...admins.map((one) => ({ email: one, job: "owner", fixed: true, lastDidAt: last.get(one) ?? null })),
        ...people.filter((one) => !admins.includes(one.email)).map((one) => ({ email: one.email, job: one.role, addedAt: one.at, addedBy: one.by, lastDidAt: last.get(one.email) ?? null })),
        ...(backup ? [{ email: backup, job: "backup", fixed: true, lastDidAt: last.get(backup) ?? null }] : []),
      ],
    };
  }

  return {
    /** For the fair-use counter (signup/limits.js): a page here asks for many things at once. */
    async isHelper(route, claims) { return / \/api\/control\//.test(route) && claims?.email_verified === true && Boolean(await jobOf(address(claims)).catch(() => null)); },

    /** The control room's routes, each behind the one door. Routes elsewhere on the platform are left as they are. */
    door: (routes) => Object.fromEntries(Object.entries(routes).map(([route, run]) => [route, /^[A-Z]+ \/api\/control\//.test(route) ? async (claims, request) => run(await letIn(route, claims), request) : run])),

    async me(claims) { const { email, role } = mine(claims); return { email, job: nameJob(role) }; },
    team: (claims) => view(claims),

    async save(claims, { email: typed, role } = {}) {
      const by = ownerOnly(claims);
      const email = String(typed ?? "").trim().toLowerCase();
      if (!EMAIL.test(email) || email.length > 254) throw new ControlError(400, "Type their whole email address.");
      if (!Object.hasOwn(JOBS_HERE, role ?? "")) throw new ControlError(400, "Choose what they can do.");
      if (admins.includes(email)) throw new ControlError(409, "They already own Colophon. That can only be changed in the server’s own settings.");
      if (email === by) throw new ControlError(409, "You can’t change your own job. Ask another owner.");
      if (email === backupPerson?.()) throw new ControlError(409, "They’re your backup person, who opens only the Emergency page. Use another address of theirs for this.");
      const people = await read();
      const before = people.find((one) => one.email === email);
      if (before?.role === role) return view(claims);
      if (!before && people.length >= MOST_HELPERS) throw new ControlError(409, `${MOST_HELPERS} is the most.`);
      const row = { email, role, at: before?.at ?? at(), by: before?.by ?? by };
      await change((list) => (list.some((one) => one.email === email) ? list.map((one) => (one.email === email ? row : one)) : [...list, row]));
      await record(by, before ? "helper-changed" : "helper-added", { email, job: role });
      return view(claims);
    },

    async remove(claims, { email: typed } = {}) {
      const by = ownerOnly(claims);
      const email = String(typed ?? "").trim().toLowerCase();
      if (admins.includes(email)) throw new ControlError(409, "They own Colophon. That can only be changed in the server’s own settings.");
      if (email === by) throw new ControlError(409, "You can’t take yourself off. Ask another owner.");
      const people = await read();
      if (people.some((one) => one.email === email)) { await change((list) => list.filter((one) => one.email !== email)); await record(by, "helper-removed", { email }); }
      return view(claims);
    },
  };
}

export function helperRoutes(helpers) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/me": (claims) => helpers.me(claims),
    "GET /api/control/team": (claims) => helpers.team(claims),
    "POST /api/control/team/save": (claims, request) => helpers.save(claims, body(request)),
    "POST /api/control/team/remove": (claims, request) => helpers.remove(claims, body(request)),
  };
}
