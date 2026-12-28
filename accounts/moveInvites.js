// Invites to a shop's team that were still waiting at an address somebody has lost (moveAccount.js). Whoever holds the
// lost address could have used one, so each is cancelled, and the same place is offered again at the new address, for as
// long as the first one still had to run.
//
//   moveInvites({ invites, memberships, registry, sendInvite })({ from, to, at }) -> { again: [shopId], cancelled: [shopId] }
//
// Only cancelled, never offered again, when the new address needs no invite (it is on that team, owns that shop, or has an
// invite of its own), or when whoever sent it no longer owns the shop, as accounts.js would refuse it too.
// Invites the lost address sent need nothing here: they stop working once it owns nothing (accounts.js senderStillOwner).
//
// Safe to run again: the new invite names the old one in `insteadOf`. If the last try stopped before its email went out,
// that one is cancelled and another made, because the secret in the link was only ever in the email.
import { createHash, randomBytes } from "node:crypto";

const normal = (email) => String(email ?? "").trim().toLowerCase();
const hash = (text) => createHash("sha256").update(String(text)).digest("hex");
const LOST = "address-lost";

export function moveInvites({ invites, memberships, registry, sendInvite = null, token = () => randomBytes(32).toString("base64url"), log = console.error }) {
  const isOpen = (invite, at) => !invite.acceptedAt && !invite.cancelledAt && invite.expiresAt > at;
  const owns = async (row, email) => normal(row.ownerEmail) === email || (await memberships.get(row.shopId, email))?.role === "owner";

  return async function move({ from, to, at }) {
    const done = { again: [], cancelled: [] };
    const waiting = (await invites.listByEmail(from)).filter((invite) => isOpen(invite, at));
    for (const invite of waiting) {
      const { shopId } = invite;
      const row = await registry.getShop(shopId);
      const cancel = (one) => invites.set(one.id, { ...one, cancelledAt: at, cancelledBy: LOST });
      const theirs = (await invites.listByEmail(to)).filter((one) => one.shopId === shopId && isOpen(one, at));
      for (const half of theirs.filter((one) => one.insteadOf === invite.id)) await cancel(half);
      const needed = sendInvite && row && row.status !== "deleted" && await owns(row, normal(invite.invitedBy))
        && normal(row.ownerEmail) !== to && !await memberships.get(shopId, to) && !theirs.some((one) => one.insteadOf !== invite.id);
      let sent = false;
      if (needed) {
        const secret = token();
        const next = { id: hash(secret).slice(0, 40), shopId, email: to, role: invite.role, invitedBy: invite.invitedBy, createdAt: at, expiresAt: invite.expiresAt, tokenHash: hash(secret), insteadOf: invite.id };
        await invites.set(next.id, next);
        // An email that can't go out never holds the move back: the owner sees no open invite and can send one.
        try { await sendInvite({ invite: next, secret, row }); sent = true; } catch (error) {
          log(`The invite to ${shopId} couldn’t be sent again:`, error?.message ?? error);
          await cancel(next);
        }
      }
      // Last, so a try that stopped above finds this one again.
      await cancel(invite);
      done[sent ? "again" : "cancelled"].push(shopId);
    }
    return done;
  };
}
