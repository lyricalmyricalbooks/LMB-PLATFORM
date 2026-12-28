// Waitlist invites (code plan 9.5): a platform admin invites someone from the waitlist in the control room. The invite
// emails them the sign-up link and is recorded as invites/<id> in the platform project, so sign-up's daily cap (6.13)
// lets them straight in. Inviting the same address twice sends nothing new.
//
// Clients passed in (fakes in control-room/fakes.js):
//   invites   get(id) -> { email, by, at, sentAt, usedAt?, shopId? } | null; set(id, row); since(iso, "at" | "sentAt") -> rows
//   email     sendPlatform({ kind, to, data, idempotencyKey }) (services/email)
//   promised  optional: (id) -> { go, days }: the campaign that brought somebody on the list, and the longer free trial it
//             gave the day they joined (server/world.js). Kept on their invite, so the email and sign-up give it to them.
import { createHash } from "node:crypto";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The record's id: the same address always lands on the same record (the waitlist's own id, waitlist/signup.js). */
export const inviteId = (address) => createHash("sha256").update(String(address).trim().toLowerCase()).digest("hex").slice(0, 32);

/** Has this address been invited? Sign-up (6.13) asks before applying the daily cap. */
export async function isInvited({ invites }, address) {
  if (typeof address !== "string" || !EMAIL.test(address.trim())) return false;
  return Boolean(await invites.get(inviteId(address)));
}

export function createInvites({ invites, email, settings, live = null, promised = null, now = () => new Date() }) {
  // Free trial days as the control room last set them (`live`, optional), so the invite promises today's length.
  const trialDays = async () => {
    try {
      const days = live ? (await live())?.trialDays : null;
      return Number.isInteger(days) && days >= 0 ? days : settings.trialDays;
    } catch { return settings.trialDays; }
  };
  return {
    isInvited: (address) => isInvited({ invites }, address),
    /**
     * Everyone whose invite went out since then, whoever invited them (control-room/autopilotJobs.js counts the week's):
     * an email that failed and went out weeks later counts for the week it went. Invites from before `sentAt` was kept
     * go by the day they were made.
     */
    async recent(since) {
      const [sent, made] = await Promise.all([invites.since(since, "sentAt"), invites.since(since, "at")]);
      return [...sent, ...made.filter((row) => row.sentAt === undefined)];
    },
    /** Invited, and the email went out: someone whose email failed is still waiting for it. */
    async wasSent(address) {
      const row = typeof address === "string" ? await invites.get(inviteId(address)) : null;
      return Boolean(row) && row.sentAt !== null;
    },

    /** Invites one address. Returns { email, invited: true, sent } where `sent` is false for a repeat. */
    async invite({ by, to }) {
      const address = typeof to === "string" ? to.trim().toLowerCase() : "";
      if (!EMAIL.test(address) || address.length > 254) throw Object.assign(new Error("That isn't an email address."), { status: 400 });
      const id = inviteId(address);
      const before = await invites.get(id);
      if (before && before.sentAt !== null) return { email: address, invited: true, sent: false, at: before.at };
      const at = before?.at ?? now().toISOString();
      // Written first, so they can sign up the moment the email lands; `sentAt` stays empty until it went out, and then the
      // next invite sends it (the key keeps it to one).
      const usual = await trialDays();
      // Read again on a second try: a list that couldn't be read then must not cost them their days.
      const longer = before?.trialDays ? { go: before.go ?? "", days: before.trialDays } : promised ? await promised(id) : null;
      const more = longer?.days > 0 ? { trialDays: longer.days, go: longer.go } : {};
      if (!before || (more.trialDays && !before.trialDays)) await invites.set(id, { ...(before ?? { email: address, by, at, sentAt: null, usedAt: null, shopId: null }), ...more });
      await email.sendPlatform({ kind: "waitlist-invite", to: address, data: { link: `${settings.platformUrl}/join/${more.go ? `?go=${more.go}` : ""}`, trialDays: Math.max(usual, more.trialDays ?? 0) }, idempotencyKey: `waitlist-invite/${id}` });
      await invites.set(id, { ...((await invites.get(id)) ?? {}), sentAt: now().toISOString() });
      return { email: address, invited: true, sent: true, at };
    },

    /** The longer free trial promised to somebody on the waiting list, or 0 (signup/signup.js). */
    async trialDays(address) {
      const row = typeof address === "string" && EMAIL.test(address.trim()) ? await invites.get(inviteId(address)) : null;
      return row?.trialDays ?? 0;
    },

    /** Sign-up marks the invite used once the shop is queued (6.13). Safe to repeat. */
    async markUsed(address, shopId) {
      const id = inviteId(address);
      const row = await invites.get(id);
      if (!row || row.usedAt) return { used: Boolean(row?.usedAt) };
      await invites.set(id, { ...row, usedAt: now().toISOString(), shopId: shopId ?? null });
      return { used: true };
    },
  };
}
