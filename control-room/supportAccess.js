// The real "act as this shop" sign-in (controlRoom.js `shopAccess`). The platform makes a custom sign-in token for one
// support account in the shop's own project, carrying `support: { by, reason, until, mode }`, and opens the shop's admin
// at `#support=<token>`. The shop copy signs in with it, takes it out of the address, shows a banner, and until `until`
// treats a "view" visit (the default, plan 9.8) as read only and an "edit" visit as staff (apps/shop:
// functions/roles.js supportOf, isSupport() and isSupportViewer() in the rules, admin/supportSession.ts).
//
// The token is signed by the platform's service account through IAM (clients/identity.js); it works for one hour at
// most and `until` is never later than that. It is made only after the control room has logged the visit.
import { projectSigner, testOwnerToken } from "../clients/identity.js";

export const SUPPORT_UID = "colophon-support";
export const MAX_MINUTES = 60;

export function supportAccess({ identity, registry, serviceAccount, shopData = null, now = () => new Date() }) {
  return {
    async supportSignIn(shopId, { by, reason, minutes = 30, mode = "view" }) {
      if (!serviceAccount) throw new Error("the support sign-in needs the platform's service account");
      const profile = await registry.getProfile(shopId);
      if (!profile?.siteUrl || !profile.apps?.shop) throw new Error(`${shopId} has no shop admin to open`);
      const until = Math.floor(now().getTime() / 1000) + Math.min(MAX_MINUTES, Math.max(1, minutes)) * 60;
      // Kept short: a sign-in token's own claims must stay under 1,000 characters.
      const support = { by: String(by).slice(0, 120), reason: String(reason).slice(0, 200), until, mode: mode === "edit" ? "edit" : "view" };
      // On the shop's own sign-in list (the shared system), so the visit counts in that shop only.
      const token = await identity.customToken(serviceAccount, SUPPORT_UID, { support }, { tenantId: profile.tenant ?? null });
      return { url: `${profile.siteUrl}/admin/#support=${token}`, until };
    },

    /** Two-step sign-in off for one person on the shop's own project (plan 22.11): { found, removed }. */
    async removeTwoStep(shopId, email) {
      const profile = await registry.getProfile(shopId);
      const projectId = profile?.firebase?.projectId;
      if (!projectId) throw new Error(`${shopId} has no sign-in project yet`);
      return identity.removeSecondSteps(projectId, email, { tenantId: profile.tenant ?? null });
    },

    /**
     * Each person's sign-in safety on the shop (read only): whether two-step is on, and how many backup codes are left
     * (the shop's server-only `twoStepBackup/<uid>`, which holds only hashes; only their count is read here).
     * [{ email, found, twoStep, codesLeft, codesMadeAt, lastSignInAt }]
     */
    async signInSafety(shopId, emails) {
      const profile = await registry.getProfile(shopId);
      const projectId = profile?.firebase?.projectId;
      if (!projectId) throw new Error(`${shopId} has no sign-in project yet`);
      return readSafety({ identity, shopData, shopId, projectId, emails, tenantId: profile.tenant ?? null });
    },
  };
}

/**
 * "Open admin" on the platform's own test shops (control room Today and Launch): the owner of a test shop is the
 * platform's admin, so the control room signs them straight in as that owner, with no Google pop-up and no visit to
 * approve. The token is made for the owner's own account on the shop's sign-in list (made, email verified, if it isn't
 * there yet) and handed over as `#support=<token>`, which the shop's admin already signs in with (supportSession.ts); a
 * token without a support visit in it is an ordinary owner sign-in. Never for a press's shop.
 *
 * The platform's server needs, on the test project, Service Account Token Creator on its Firebase admin account and
 * Firebase Authentication Admin: "Make the test shop" gives both (setup/make-test-shop.js allowPlatformSignIn).
 */
export function testShopOwnerAccess({ identity, registry }) {
  return {
    async testOwnerSignIn(shopId) {
      const shop = await registry.getShop(shopId);
      const profile = await registry.getProfile(shopId);
      if (!profile?.siteUrl || !profile.firebase?.projectId) throw new Error(`${shopId} has no shop admin to open`);
      const { customToken } = await testOwnerToken({ identity, shop, profile, serviceAccount: projectSigner(profile.firebase.projectId) });
      return { url: `${profile.siteUrl}/admin/#support=${customToken}` };
    },
  };
}


// Hosted shops use a tenant in the shared project. Never fall back to its root sign-in list.
export function sharedSignInSafety({ identity, registry, recordsFor, shopData }) {
  return async (shopId, emails) => {
    const row = await registry.getShop(shopId);
    const records = row?.shared === true && row.status === "live" && row.projectId && row.tenant
      ? await recordsFor(shopId) : null;
    const record = records && await records.get(shopId);
    if (!record || record.tenant !== row.tenant) {
      throw Object.assign(new Error("Sign-in details are unavailable until the shop’s sign-in list is verified."), { status: 503 });
    }
    return readSafety({ identity, shopData, shopId, emails, projectId: row.projectId, tenantId: row.tenant });
  };
}

async function readSafety({ identity, shopData, shopId, emails, projectId, tenantId }) {
  const out = [];
  for (let start = 0; start < emails.length; start += 50) {
    const batch = emails.slice(start, start + 50);
    const people = await identity.secondStepsOf(projectId, batch, { tenantId });
    for (const person of people) {
      if (!batch.includes(person.email)) continue;
      let codesLeft = null;
      let codesMadeAt = null;
      if (person.found && shopData && typeof person.uid === "string" && /^[a-zA-Z0-9_-]+$/.test(person.uid)) {
        try {
          const backup = await shopData.get(shopId, "twoStepBackup/" + person.uid);
          if (!backup) codesLeft = 0;
          else if (Array.isArray(backup.hashes) && (!backup.email || String(backup.email).toLowerCase() === person.email.toLowerCase())) {
            codesLeft = backup.hashes.length;
            codesMadeAt = backup.madeAt ?? null;
          }
        } catch { /* A failed read is unknown, never zero codes. */ }
      }
      out.push({ email: person.email, found: person.found, twoStep: person.steps > 0,
        codesLeft, codesMadeAt, lastSignInAt: person.lastSignInAt ?? null });
    }
  }
  return out;
}
