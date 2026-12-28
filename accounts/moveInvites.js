// Invites to a shop's team that were still waiting at an address somebody has lost (moveAccount.js). Whoever holds the
// lost address could have used one, so each is cancelled, and the same place is offered again at the new address, for as
// long as the first one still had to run.
//
//   const lost = moveInvites({ invites, memberships, registry, sendInvite, log })
//   await lost.stop({ from, at })            first, before the account moves: no invite there works from now on
//   await lost.again({ from, to, at })       last -> { again: [shopId], failed: [shopId], cancelled: [shopId] }
//
// Only cancelled, never offered again, when the new address needs no invite (it is on that team, owns that shop, or has an
// invite of its own), or when whoever sent it no longer owns the shop, as accounts.js would refuse it too.
// Invites the lost address sent need nothing here: they stop working once it owns nothing (accounts.js senderStillOwner).
//
// Safe to run again: `lost` on the old invite says what became of it ("waiting" until it is settled), and the new one names
// the old in `insteadOf`. If the last try stopped before its email went out, that one is cancelled and another made,
// because the secret in the link was only ever in the email.
import { createHash, randomBytes } from "node:crypto";

const normal = (email) => String(email ?? "").trim().toLowerCase();
const hash = (text) => createHash("sha256").update(String(text)).digest("hex");
const LOST = "address-lost";

export function moveInvites({ invites, memberships, registry, sendInvite = null, log = async () => {}, token = () => randomBytes(32).toString("base64url") }) {
  const isOpen = (invite, at) => !invite.acceptedAt && !invite.cancelledAt && invite.expiresAt > at;
  const owns = async (row, email) => normal(row.ownerEmail) === email || (await memberships.get(row.shopId, email))?.role === "owner";
  const cancel = (one, at, more = {}) => invites.set(one.id, { ...one, cancelledAt: at, cancelledBy: LOST, ...more });

  return {
    async stop({ from, at }) {
      for (const { id } of await invites.listByEmail(from)) {
        const invite = await invites.get(id);
        if (!invite || !isOpen(invite, at)) continue;
        await cancel(invite, at, { lost: "waiting" });
        await log(invite.shopId, "invite-cancelled", { email: invite.email, by: LOST });
      }
    },

    async again({ from, to, at }) {
      const done = { again: [], failed: [], cancelled: [] };
      for (const invite of (await invites.listByEmail(from)).filter((one) => one.lost === "waiting")) {
        const { shopId } = invite;
        const row = await registry.getShop(shopId);
        const theirs = (await invites.listByEmail(to)).filter((one) => one.shopId === shopId && isOpen(one, at));
        for (const half of theirs.filter((one) => one.insteadOf === invite.id)) await cancel(half, at);
        const needed = sendInvite && invite.expiresAt > at && row && row.status !== "deleted" && await owns(row, normal(invite.invitedBy))
          && normal(row.ownerEmail) !== to && !await memberships.get(shopId, to) && !theirs.some((one) => one.insteadOf !== invite.id);
        let became = "cancelled";
        if (needed) {
          const secret = token();
          const next = { id: hash(secret).slice(0, 40), shopId, email: to, role: invite.role, invitedBy: invite.invitedBy, createdAt: at, expiresAt: invite.expiresAt, tokenHash: hash(secret), insteadOf: invite.id };
          await invites.set(next.id, next);
          // An email that fails never holds the move back. The invite is left open, since the email may have gone out all
          // the same; the control room says which shop to ask for a new one, and asking replaces this one.
          became = await sendInvite({ invite: next, secret, row }).then(() => "again", () => "failed");
          await log(shopId, "invite-sent", { email: to, role: next.role, by: LOST, insteadOf: from, ...(became === "failed" ? { emailFailed: true } : {}) });
        }
        // Last, so a try that stopped above finds this one again.
        await invites.set(invite.id, { ...invite, lost: became });
        done[became].push(shopId);
      }
      return done;
    },
  };
}
